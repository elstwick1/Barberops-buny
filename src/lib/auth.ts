import type { AuthContext, Env, MembershipRow, RoleGrant, UserRow } from './types'
import { HttpError } from './types'

/**
 * Load the authoritative identity + role + shop scope for a Clerk user.
 * D1 is the single source of truth for roles; Clerk metadata is never trusted.
 */
export async function resolveAuthContext(env: Env, clerkUserId: string): Promise<AuthContext> {
  const user = await env.DB.prepare(`SELECT * FROM users WHERE clerk_user_id = ?`).bind(clerkUserId).first<UserRow>()
  if (!user) {
    throw new HttpError(403, 'ACCESS_PENDING', 'Akun Anda belum diundang atau belum disetujui.')
  }
  if (user.status === 'deactivated') {
    throw new HttpError(403, 'ACCOUNT_DEACTIVATED', 'Akun Anda sudah dinonaktifkan.')
  }
  if (user.status !== 'active') {
    throw new HttpError(403, 'ACCESS_PENDING', 'Akun Anda belum diundang atau belum disetujui.')
  }

  const rolesRes = await env.DB.prepare(
    `SELECT * FROM user_roles WHERE user_id = ? AND revoked_at IS NULL`
  )
    .bind(user.id)
    .all<RoleGrant>()
  const roles = rolesRes.results || []

  const membershipsRes = await env.DB.prepare(
    `SELECT * FROM shop_memberships WHERE user_id = ? AND status = 'active'`
  )
    .bind(user.id)
    .all<MembershipRow>()
  const memberships = membershipsRes.results || []

  const isFounder = roles.some((r) => r.role === 'founder')
  const ownedShopIds = Array.from(new Set(roles.filter((r) => r.role === 'owner' && r.shop_id).map((r) => r.shop_id as string)))
  const capsterShopIds = Array.from(
    new Set(roles.filter((r) => r.role === 'capster' && r.shop_id).map((r) => r.shop_id as string))
  )
  const memberShopIds = Array.from(new Set(memberships.map((m) => m.shop_id)))
  const visibleShopIds = Array.from(new Set([...ownedShopIds, ...capsterShopIds, ...memberShopIds]))

  // A user must have at least one effective role/ membership to use the app.
  if (!isFounder && ownedShopIds.length === 0 && capsterShopIds.length === 0 && memberShopIds.length === 0) {
    throw new HttpError(403, 'ACCESS_PENDING', 'Akun Anda belum memiliki akses ke toko mana pun.')
  }

  return { user, roles, isFounder, ownedShopIds, capsterShopIds, memberShopIds, visibleShopIds }
}

export function isOwnerOf(auth: AuthContext, shopId: string): boolean {
  return auth.isFounder || auth.ownedShopIds.includes(shopId)
}

export function isCapsterOf(auth: AuthContext, shopId: string): boolean {
  return auth.capsterShopIds.includes(shopId)
}

export function belongsToShop(auth: AuthContext, shopId: string): boolean {
  return auth.isFounder || auth.visibleShopIds.includes(shopId)
}

export function requireFounder(auth: AuthContext) {
  if (!auth.isFounder) throw new HttpError(403, 'FORBIDDEN', 'Hanya Founder yang dapat melakukan aksi ini.')
}

export function requireOwnerOrFounder(auth: AuthContext, shopId: string) {
  if (!isOwnerOf(auth, shopId)) throw new HttpError(403, 'FORBIDDEN', 'Anda tidak memiliki akses ke toko ini.')
}

export function requireCapsterOrOwner(auth: AuthContext, shopId: string) {
  if (!isOwnerOf(auth, shopId) && !isCapsterOf(auth, shopId)) {
    throw new HttpError(403, 'FORBIDDEN', 'Anda tidak memiliki akses ke toko ini.')
  }
}
