export interface Env {
  DB: D1Database
  EVIDENCE?: R2Bucket

  // Clerk (worker secrets via `wrangler pages secret put`)
  CLERK_PUBLISHABLE_KEY?: string
  CLERK_SECRET_KEY?: string
  CLERK_JWKS_URL?: string // optional explicit JWKS URL
  CLERK_ISSUER?: string // e.g. https://your-clerk-instance.clerk.accounts.dev
  CLERK_AUTHORIZED_PARTY?: string // comma-separated allowed azp origins

  // Deployment mode
  ENVIRONMENT?: string // 'development' | 'production'
  ALLOW_DEV_AUTH?: string // 'true' only in dev/staging with no Clerk configured

  // Retention default (days) when shop value missing
  EVIDENCE_RETENTION_DAYS?: string
}

export type Role = 'founder' | 'owner' | 'capster'

export interface UserRow {
  id: string
  clerk_user_id: string | null
  email_normalized: string
  display_name: string | null
  status: 'pending' | 'active' | 'deactivated'
  created_at: string
  updated_at: string
}

export interface RoleGrant {
  id: string
  user_id: string
  role: Role
  shop_id: string | null
  granted_by: string | null
  granted_at: string
  revoked_at: string | null
  revoked_by: string | null
}

export interface ShopRow {
  id: string
  name: string
  timezone: string
  address_label: string | null
  latitude: number | null
  longitude: number | null
  geofence_radius_m: number | null
  geofence_enabled: number
  allow_capster_record: number
  evidence_retention_days: number
  status: string
  created_at: string
  updated_at: string
}

export interface MembershipRow {
  id: string
  shop_id: string
  user_id: string
  status: 'active' | 'inactive'
  joined_at: string | null
  created_at: string
}

/** Resolved, server-verified identity for a single request. */
export interface AuthContext {
  user: UserRow
  roles: RoleGrant[]
  isFounder: boolean
  /** Shop IDs where this user is an active owner. */
  ownedShopIds: string[]
  /** Shop IDs where this user is an active capster member. */
  capsterShopIds: string[]
  /** Shop IDs the user actively belongs to (any role). */
  memberShopIds: string[]
  /** Shop IDs visible to this actor (owner shops + member shops for capster). */
  visibleShopIds: string[]
}

export interface AppVariables {
  auth: AuthContext
  requestId: string
}

export class HttpError extends Error {
  status: number
  code: string
  constructor(status: number, code: string, message?: string) {
    super(message || code)
    this.status = status
    this.code = code
  }
}
