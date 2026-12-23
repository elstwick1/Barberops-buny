import type { Context, Next } from 'hono'
import { resolveClerkConfig, verifyClerkJwt, ClerkVerifyError } from '../lib/clerk'
import { resolveAuthContext } from '../lib/auth'
import { HttpError, type AppVariables, type Env } from '../lib/types'

/**
 * Auth middleware.
 *  - Production: verifies a Clerk session JWT (Authorization: Bearer) and resolves the
 *    internal user + roles + shop scope from D1.
 *  - Development only: if ALLOW_DEV_AUTH === 'true' AND Clerk is not configured, a
 *    `X-Dev-Clerk-User` header (or ?devUser= for quick local testing) stands in for a
 *    verified Clerk user id. This path MUST be disabled in production.
 */
export async function authMiddleware(c: Context<{ Bindings: Env; Variables: AppVariables }>, next: Next) {
  const env = c.env
  const cfg = resolveClerkConfig(env)
  const allowDev = env.ALLOW_DEV_AUTH === 'true' && !cfg

  let clerkUserId: string | null = null

  if (cfg) {
    const authz = c.req.header('authorization') || ''
    const m = /^Bearer\s+(.+)$/i.exec(authz)
    if (!m) throw new HttpError(401, 'AUTH_REQUIRED', 'Silakan masuk terlebih dahulu.')
    try {
      const claims = await verifyClerkJwt(m[1].trim(), cfg)
      clerkUserId = claims.sub
    } catch (e) {
      if (e instanceof ClerkVerifyError) {
        if (e.code === 'TOKEN_EXPIRED') throw new HttpError(401, 'SESSION_EXPIRED', 'Sesi berakhir. Silakan masuk lagi.')
        throw new HttpError(401, 'INVALID_SESSION', 'Sesi tidak valid. Silakan masuk lagi.')
      }
      throw e
    }
  } else if (allowDev) {
    clerkUserId = c.req.header('x-dev-clerk-user') || c.req.query('devUser') || null
    if (!clerkUserId) throw new HttpError(401, 'AUTH_REQUIRED', 'Dev auth: set X-Dev-Clerk-User header.')
  } else {
    throw new HttpError(503, 'AUTH_NOT_CONFIGURED', 'Autentikasi belum dikonfigurasi.')
  }

  const auth = await resolveAuthContext(env, clerkUserId)
  c.set('auth', auth)
  await next()
}
