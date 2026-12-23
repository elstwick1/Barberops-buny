import { describe, it, expect, beforeAll, vi } from 'vitest'
import { verifyClerkJwt, ClerkVerifyError, resolveClerkConfig } from '../src/lib/clerk'

/**
 * Clerk JWT verification tests using a locally generated RSA keypair.
 * We sign real RS256 tokens with Web Crypto and mock the JWKS fetch.
 */

let keyPair: CryptoKeyPair
let jwkPub: any

function b64url(bytes: Uint8Array | ArrayBuffer): string {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  let s = ''
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i])
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function b64urlJson(obj: unknown): string {
  return b64url(new TextEncoder().encode(JSON.stringify(obj)))
}

async function signToken(claims: Record<string, unknown>, kid = 'k1'): Promise<string> {
  const header = b64urlJson({ alg: 'RS256', typ: 'JWT', kid })
  const payload = b64urlJson(claims)
  const data = new TextEncoder().encode(`${header}.${payload}`)
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', keyPair.privateKey, data)
  return `${header}.${payload}.${b64url(sig)}`
}

const cfg = { jwksUrl: 'https://clerk.test/.well-known/jwks.json', issuer: 'https://clerk.test', authorizedParties: ['https://barberops.pages.dev'] }

beforeAll(async () => {
  keyPair = (await crypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true,
    ['sign', 'verify']
  )) as CryptoKeyPair
  jwkPub = await crypto.subtle.exportKey('jwk', keyPair.publicKey)
  jwkPub.kid = 'k1'
  jwkPub.alg = 'RS256'
  jwkPub.use = 'sig'

  vi.stubGlobal('fetch', async (url: string) => {
    if (String(url).includes('jwks.json')) {
      return new Response(JSON.stringify({ keys: [jwkPub] }), { status: 200, headers: { 'content-type': 'application/json' } })
    }
    return new Response('not found', { status: 404 })
  })
})

describe('Clerk JWT verification', () => {
  const now = Date.now()
  const baseClaims = () => ({
    sub: 'user_2abc',
    iss: 'https://clerk.test',
    azp: 'https://barberops.pages.dev',
    iat: Math.floor(now / 1000) - 10,
    exp: Math.floor(now / 1000) + 3600,
  })

  it('accepts a valid RS256 token', async () => {
    const token = await signToken(baseClaims())
    const claims = await verifyClerkJwt(token, cfg, now)
    expect(claims.sub).toBe('user_2abc')
  })

  it('rejects an expired token', async () => {
    const token = await signToken({ ...baseClaims(), exp: Math.floor(now / 1000) - 1 })
    await expect(verifyClerkJwt(token, cfg, now)).rejects.toMatchObject({ code: 'TOKEN_EXPIRED' })
  })

  it('rejects a token with a tampered payload (bad signature)', async () => {
    const token = await signToken(baseClaims())
    const [h, , s] = token.split('.')
    const forgedPayload = b64urlJson({ ...baseClaims(), sub: 'user_attacker' })
    await expect(verifyClerkJwt(`${h}.${forgedPayload}.${s}`, cfg, now)).rejects.toThrow(ClerkVerifyError)
  })

  it('rejects a token from the wrong issuer', async () => {
    const token = await signToken({ ...baseClaims(), iss: 'https://evil.test' })
    await expect(verifyClerkJwt(token, cfg, now)).rejects.toMatchObject({ code: 'BAD_ISSUER' })
  })

  it('rejects a token from an unauthorized party (azp)', async () => {
    const token = await signToken({ ...baseClaims(), azp: 'https://evil.test' })
    await expect(verifyClerkJwt(token, cfg, now)).rejects.toMatchObject({ code: 'BAD_AZP' })
  })

  it('rejects malformed tokens', async () => {
    await expect(verifyClerkJwt('not-a-jwt', cfg, now)).rejects.toMatchObject({ code: 'MALFORMED_TOKEN' })
  })
})

describe('resolveClerkConfig', () => {
  it('returns null when no Clerk config is provided', () => {
    expect(resolveClerkConfig({})).toBeNull()
  })
  it('derives issuer + jwks from explicit issuer', () => {
    const c = resolveClerkConfig({ CLERK_ISSUER: 'https://x.clerk.accounts.dev' })
    expect(c?.jwksUrl).toBe('https://x.clerk.accounts.dev/.well-known/jwks.json')
  })
})
