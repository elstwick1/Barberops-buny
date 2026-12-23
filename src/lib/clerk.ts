/**
 * Clerk session JWT verification using Web Crypto (RS256) + JWKS.
 * Verifies: signature, exp, nbf(if present), issuer, and authorized party (azp) when configured.
 *
 * Reference: https://clerk.com/docs/backend-requests/manually-verifying-tokens
 * The JWT is a Clerk *session token* carried as `Authorization: Bearer <token>`.
 * We DO NOT trust any role/scope claim from the token — roles live in D1.
 */

export interface ClerkClaims {
  sub: string // clerk user id, e.g. "user_2abc..."
  iss?: string
  exp?: number
  iat?: number
  nbf?: number
  azp?: string
  sid?: string
  email?: string
  [k: string]: unknown
}

interface Jwk {
  kid?: string
  kty: string
  n?: string
  e?: string
  alg?: string
  use?: string
  x5c?: string[]
}

export class ClerkVerifyError extends Error {
  code: string
  constructor(code: string, message?: string) {
    super(message || code)
    this.code = code
  }
}

function b64UrlToUint8Array(input: string): Uint8Array {
  const pad = input.length % 4 === 0 ? '' : '='.repeat(4 - (input.length % 4))
  const b64 = (input + pad).replace(/-/g, '+').replace(/_/g, '/')
  const bin = atob(b64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

function decodeJsonPart(part: string): any {
  const bytes = b64UrlToUint8Array(part)
  return JSON.parse(new TextDecoder().decode(bytes))
}

export interface ClerkConfig {
  jwksUrl: string
  issuer?: string
  authorizedParties: string[]
}

/** Derives the Clerk JWKS URL + issuer from the publishable key when not set explicitly. */
export function resolveClerkConfig(env: {
  CLERK_PUBLISHABLE_KEY?: string
  CLERK_JWKS_URL?: string
  CLERK_ISSUER?: string
  CLERK_AUTHORIZED_PARTY?: string
}): ClerkConfig | null {
  const pk = env.CLERK_PUBLISHABLE_KEY
  let issuerFromPk: string | undefined
  if (pk) {
    // Publishable key formats: pk_test_<base64(frontend-api)> or pk_live_...
    // Modern format: pk_test_xxx where the tail base64-encodes "frontend-api.clerk.accounts.dev$"
    const parts = pk.split('_')
    const tail = parts.slice(2).join('_')
    if (tail) {
      try {
        const decoded = atob(tail.replace(/-/g, '+').replace(/_/g, '/'))
        const host = decoded.split('$')[0]
        if (host && host.includes('.')) issuerFromPk = `https://${host}`
      } catch {
        /* ignore */
      }
    }
  }
  const issuer = env.CLERK_ISSUER || issuerFromPk
  const jwksUrl = env.CLERK_JWKS_URL || (issuer ? `${issuer}/.well-known/jwks.json` : '')
  if (!jwksUrl) return null
  const authorizedParties = (env.CLERK_AUTHORIZED_PARTY || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  return { jwksUrl, issuer, authorizedParties }
}

async function getJwks(jwksUrl: string, kid: string): Promise<Jwk> {
  const res = await fetch(jwksUrl, { headers: { accept: 'application/json' } })
  if (!res.ok) throw new ClerkVerifyError('JWKS_FETCH_FAILED', `JWKS fetch ${res.status}`)
  const data = (await res.json()) as { keys: Jwk[] }
  const keys = Array.isArray(data.keys) ? data.keys : []
  const match = keys.find((k) => k.kid === kid) || keys.find((k) => k.kty === 'RSA' && !k.kid)
  if (!match) throw new ClerkVerifyError('JWK_NOT_FOUND', 'No matching signing key')
  return match
}

async function importRsaKey(jwk: Jwk): Promise<CryptoKey> {
  if (jwk.kty !== 'RSA' || !jwk.n || !jwk.e) {
    throw new ClerkVerifyError('UNSUPPORTED_KEY', 'Only RSA JWKs are supported')
  }
  return crypto.subtle.importKey(
    'jwk',
    { kty: 'RSA', n: jwk.n, e: jwk.e, alg: 'RS256', ext: true },
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify']
  )
}

export async function verifyClerkJwt(token: string, cfg: ClerkConfig, nowMs: number = Date.now()): Promise<ClerkClaims> {
  const parts = token.split('.')
  if (parts.length !== 3) throw new ClerkVerifyError('MALFORMED_TOKEN')
  const [headerB64, payloadB64, sigB64] = parts

  let header: any
  let claims: ClerkClaims
  try {
    header = decodeJsonPart(headerB64)
    claims = decodeJsonPart(payloadB64)
  } catch {
    throw new ClerkVerifyError('MALFORMED_TOKEN')
  }
  if (header.alg !== 'RS256') throw new ClerkVerifyError('UNSUPPORTED_ALG')
  if (!header.kid) throw new ClerkVerifyError('MISSING_KID')

  const jwk = await getJwks(cfg.jwksUrl, header.kid)
  const key = await importRsaKey(jwk)
  const signedData = new TextEncoder().encode(`${headerB64}.${payloadB64}`)
  const sigBytes = b64UrlToUint8Array(sigB64)
  const signature = sigBytes.slice().buffer as ArrayBuffer
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, signature, signedData as BufferSource)
  if (!ok) throw new ClerkVerifyError('BAD_SIGNATURE')

  const nowSec = Math.floor(nowMs / 1000)
  if (typeof claims.exp !== 'number' || claims.exp <= nowSec) throw new ClerkVerifyError('TOKEN_EXPIRED')
  if (typeof claims.nbf === 'number' && claims.nbf > nowSec + 5) throw new ClerkVerifyError('TOKEN_NOT_YET_VALID')

  if (cfg.issuer && claims.iss && claims.iss !== cfg.issuer) {
    // Clerk issuer can end with a trailing slash variance.
    const norm = (s: string) => s.replace(/\/+$/, '')
    if (norm(claims.iss) !== norm(cfg.issuer)) throw new ClerkVerifyError('BAD_ISSUER')
  }
  if (cfg.authorizedParties.length > 0) {
    if (!claims.azp || !cfg.authorizedParties.includes(claims.azp)) {
      throw new ClerkVerifyError('BAD_AZP')
    }
  }
  if (!claims.sub || typeof claims.sub !== 'string') throw new ClerkVerifyError('MISSING_SUB')

  return claims
}
