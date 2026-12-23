import { Hono } from 'hono'
import type { AppVariables, Env, RoleGrant, ShopRow } from '../lib/types'

export const meRoutes = new Hono<{ Bindings: Env; Variables: AppVariables }>()

meRoutes.get('/me', async (c) => {
  const auth = c.get('auth')
  const shopIds = auth.visibleShopIds
  let shops: ShopRow[] = []
  if (shopIds.length > 0) {
    const placeholders = shopIds.map(() => '?').join(',')
    const res = await c.env.DB.prepare(
      `SELECT id, name, timezone, address_label, latitude, longitude, geofence_radius_m, geofence_enabled, allow_capster_record, evidence_retention_days, status FROM shops WHERE id IN (${placeholders})`
    )
      .bind(...shopIds)
      .all<ShopRow>()
    shops = res.results || []
  }

  const roleSummary = (shopId: string | null) =>
    auth.roles.filter((r: RoleGrant) => r.shop_id === shopId).map((r) => r.role)

  return c.json({
    user: {
      id: auth.user.id,
      email: auth.user.email_normalized,
      displayName: auth.user.display_name,
      status: auth.user.status,
    },
    isFounder: auth.isFounder,
    roles: auth.roles.map((r) => ({ role: r.role, shopId: r.shop_id })),
    shops: shops.map((s) => ({
      id: s.id,
      name: s.name,
      timezone: s.timezone,
      allowCapsterRecord: !!s.allow_capster_record,
      geofenceEnabled: !!s.geofence_enabled,
      roles: roleSummary(s.id),
    })),
    ownedShopIds: auth.ownedShopIds,
    capsterShopIds: auth.capsterShopIds,
  })
})

meRoutes.get('/me/permissions', async (c) => {
  const auth = c.get('auth')
  return c.json({
    isFounder: auth.isFounder,
    ownerShops: auth.ownedShopIds,
    capsterShops: auth.capsterShopIds,
  })
})
