import { Hono } from 'hono'
import type { AppVariables, Env, RoleGrant, ShopRow, UserRow } from '../lib/types'
import { HttpError } from '../lib/types'
import { requireFounder, requireOwnerOrFounder } from '../lib/auth'
import { writeAudit } from '../lib/audit'
import { normalizeEmail, readJson, str } from '../lib/validate'
import { nowIso } from '../lib/time'

export const adminRoutes = new Hono<{ Bindings: Env; Variables: AppVariables }>()

// ---------- Shops (Founder) ----------
adminRoutes.get('/shops', async (c) => {
  const auth = c.get('auth')
  const res = await c.env.DB.prepare(`SELECT * FROM shops ORDER BY created_at ASC`).all<ShopRow>()
  let shops = res.results || []
  if (!auth.isFounder) {
    shops = shops.filter((s) => auth.visibleShopIds.includes(s.id))
  }
  return c.json({
    shops: shops.map((s) => ({
      id: s.id,
      name: s.name,
      timezone: s.timezone,
      addressLabel: s.address_label,
      geofenceEnabled: !!s.geofence_enabled,
      allowCapsterRecord: !!s.allow_capster_record,
      evidenceRetentionDays: s.evidence_retention_days,
      status: s.status,
    })),
  })
})

// ---------- Shop settings (Owner / Founder) ----------
adminRoutes.patch('/shops/:shopId/settings', async (c) => {
  const auth = c.get('auth')
  const shopId = c.req.param('shopId')
  requireOwnerOrFounder(auth, shopId)
  const shop = await c.env.DB.prepare(`SELECT * FROM shops WHERE id = ?`).bind(shopId).first<ShopRow>()
  if (!shop) throw new HttpError(404, 'SHOP_NOT_FOUND')

  const body = await readJson<any>(c.req)
  const updates: string[] = []
  const binds: any[] = []
  const before: any = {}
  const after: any = {}

  if (typeof body.allowCapsterRecord === 'boolean') {
    before.allow_capster_record = shop.allow_capster_record
    after.allow_capster_record = body.allowCapsterRecord ? 1 : 0
    updates.push('allow_capster_record = ?')
    binds.push(after.allow_capster_record)
  }
  if (typeof body.evidenceRetentionDays === 'number' && Number.isInteger(body.evidenceRetentionDays) && body.evidenceRetentionDays >= 1 && body.evidenceRetentionDays <= 3650) {
    before.evidence_retention_days = shop.evidence_retention_days
    after.evidence_retention_days = body.evidenceRetentionDays
    updates.push('evidence_retention_days = ?')
    binds.push(body.evidenceRetentionDays)
  }
  if (typeof body.name === 'string' && body.name.trim()) {
    before.name = shop.name
    after.name = str(body.name, 120)
    updates.push('name = ?')
    binds.push(after.name)
  }
  // Geofence can only be enabled by Founder, and only with valid numeric coordinates + radius.
  if (typeof body.geofenceEnabled === 'boolean') {
    if (!auth.isFounder) throw new HttpError(403, 'FORBIDDEN', 'Hanya Founder yang dapat mengubah geofence.')
    if (body.geofenceEnabled) {
      const lat = typeof body.latitude === 'number' ? body.latitude : shop.latitude
      const lng = typeof body.longitude === 'number' ? body.longitude : shop.longitude
      const rad = typeof body.geofenceRadiusM === 'number' ? body.geofenceRadiusM : shop.geofence_radius_m
      if (lat == null || lng == null || rad == null || rad <= 0) {
        throw new HttpError(400, 'INVALID_GEOFENCE', 'Koordinat dan radius toko harus diverifikasi sebelum geofence diaktifkan.')
      }
    }
    before.geofence_enabled = shop.geofence_enabled
    after.geofence_enabled = body.geofenceEnabled ? 1 : 0
    updates.push('geofence_enabled = ?')
    binds.push(after.geofence_enabled)
  }
  if (typeof body.latitude === 'number' && typeof body.longitude === 'number' && Number.isFinite(body.latitude) && Number.isFinite(body.longitude)) {
    if (!auth.isFounder) throw new HttpError(403, 'FORBIDDEN', 'Hanya Founder yang dapat mengubah koordinat toko.')
    before.latitude = shop.latitude
    before.longitude = shop.longitude
    after.latitude = body.latitude
    after.longitude = body.longitude
    updates.push('latitude = ?', 'longitude = ?')
    binds.push(body.latitude, body.longitude)
  }
  if (typeof body.geofenceRadiusM === 'number' && Number.isFinite(body.geofenceRadiusM)) {
    if (!auth.isFounder) throw new HttpError(403, 'FORBIDDEN', 'Hanya Founder yang dapat mengubah radius geofence.')
    before.geofence_radius_m = shop.geofence_radius_m
    after.geofence_radius_m = body.geofenceRadiusM
    updates.push('geofence_radius_m = ?')
    binds.push(body.geofenceRadiusM)
  }

  if (updates.length === 0) throw new HttpError(400, 'NO_CHANGES', 'Tidak ada perubahan.')

  updates.push('updated_at = ?')
  binds.push(nowIso(), shopId)
  await c.env.DB.prepare(`UPDATE shops SET ${updates.join(', ')} WHERE id = ?`).bind(...binds).run()

  await writeAudit(c.env, {
    shopId,
    actorUserId: auth.user.id,
    action: 'shop.settings.update',
    entityType: 'shop',
    entityId: shopId,
    before,
    after,
    requestId: c.get('requestId'),
  })
  return c.json({ ok: true })
})

// ---------- Members / roster (Owner / Founder) ----------
adminRoutes.get('/shops/:shopId/members', async (c) => {
  const auth = c.get('auth')
  const shopId = c.req.param('shopId')
  requireOwnerOrFounder(auth, shopId)
  const res = await c.env.DB.prepare(
    `SELECT u.id, u.display_name, u.email_normalized, u.status AS user_status, m.status AS membership_status, m.id AS membership_id
     FROM shop_memberships m JOIN users u ON u.id = m.user_id
     WHERE m.shop_id = ? ORDER BY u.display_name ASC`
  )
    .bind(shopId)
    .all<any>()
  const members = res.results || []
  const rolesRes = await c.env.DB.prepare(
    `SELECT r.* FROM user_roles r JOIN shop_memberships m ON m.user_id = r.user_id AND m.shop_id = r.shop_id WHERE m.shop_id = ? AND r.revoked_at IS NULL`
  )
    .bind(shopId)
    .all<RoleGrant>()
  const roles = rolesRes.results || []
  return c.json({
    members: members.map((m) => ({
      id: m.id,
      name: m.display_name,
      email: m.email_normalized,
      userStatus: m.user_status,
      membershipStatus: m.membership_status,
      roles: roles.filter((r) => r.user_id === m.id).map((r) => r.role),
    })),
  })
})

// ---------- Invitations (Owner: owner/capster only, cannot grant Founder) ----------
adminRoutes.post('/shops/:shopId/invitations', async (c) => {
  const auth = c.get('auth')
  const shopId = c.req.param('shopId')
  requireOwnerOrFounder(auth, shopId)
  const body = await readJson<any>(c.req)
  const email = normalizeEmail(body.email)
  const intendedRole = str(body.intendedRole, 20)
  if (!email) throw new HttpError(400, 'INVALID_EMAIL', 'Email tidak valid.')
  if (!intendedRole || !['owner', 'capster'].includes(intendedRole)) {
    throw new HttpError(400, 'INVALID_ROLE', 'Peran undangan harus owner atau capster.')
  }
  if (intendedRole === 'owner' && !auth.isFounder && auth.ownedShopIds.length > 0 && !auth.ownedShopIds.includes(shopId)) {
    throw new HttpError(403, 'FORBIDDEN')
  }

  // Create pending user if not exists.
  let user = await c.env.DB.prepare(`SELECT * FROM users WHERE email_normalized = ?`).bind(email).first<UserRow>()
  const now = nowIso()
  if (!user) {
    const uid = crypto.randomUUID()
    await c.env.DB.prepare(
      `INSERT INTO users (id, clerk_user_id, email_normalized, display_name, status, created_at, updated_at) VALUES (?, NULL, ?, NULL, 'pending', ?, ?)`
    )
      .bind(uid, email, now, now)
      .run()
    user = await c.env.DB.prepare(`SELECT * FROM users WHERE id = ?`).bind(uid).first<UserRow>()
  }

  const token = crypto.randomUUID() + '.' + crypto.randomUUID()
  const tokenHash = await sha256Hex(token)
  const id = crypto.randomUUID()
  try {
    await c.env.DB.prepare(
      `INSERT INTO invitations (id, shop_id, email_normalized, intended_role, token_hash, expires_at, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(id, shopId, email, intendedRole, tokenHash, new Date(Date.now() + 7 * 86400000).toISOString(), auth.user.id, now)
      .run()
  } catch (e: any) {
    if (/UNIQUE constraint failed/i.test(String(e?.message || ''))) {
      throw new HttpError(409, 'INVITATION_EXISTS', 'Sudah ada undangan aktif untuk email ini di toko ini.')
    }
    throw e
  }

  await writeAudit(c.env, {
    shopId,
    actorUserId: auth.user.id,
    action: 'invitation.create',
    entityType: 'invitation',
    entityId: id,
    after: { email, intendedRole },
    requestId: c.get('requestId'),
  })

  return c.json({ invitation: { id, email, intendedRole, expiresInDays: 7 } }, 201)
})

// ---------- Member status (Owner / Founder) ----------
adminRoutes.patch('/members/:membershipId/status', async (c) => {
  const auth = c.get('auth')
  const membershipId = c.req.param('membershipId')
  const body = await readJson<any>(c.req)
  const status = str(body.status, 20)
  const reason = str(body.reason, 500)
  if (!status || !['active', 'inactive'].includes(status)) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'status harus active atau inactive.')
  }
  const membership = await c.env.DB.prepare(`SELECT * FROM shop_memberships WHERE id = ?`).bind(membershipId).first<any>()
  if (!membership) throw new HttpError(404, 'NOT_FOUND')
  requireOwnerOrFounder(auth, membership.shop_id)
  if (membership.user_id === auth.user.id) throw new HttpError(400, 'CANNOT_MODIFY_SELF', 'Tidak dapat mengubah keanggotaan sendiri.')

  const now = nowIso()
  await c.env.DB.prepare(`UPDATE shop_memberships SET status = ? WHERE id = ?`).bind(status, membershipId).run()
  // When deactivating, revoke shop roles for that user in that shop.
  if (status === 'inactive') {
    await c.env.DB.prepare(
      `UPDATE user_roles SET revoked_at = ?, revoked_by = ? WHERE user_id = ? AND shop_id = ? AND revoked_at IS NULL`
    )
      .bind(now, auth.user.id, membership.user_id, membership.shop_id)
      .run()
  }

  await writeAudit(c.env, {
    shopId: membership.shop_id,
    actorUserId: auth.user.id,
    action: 'membership.status.update',
    entityType: 'shop_membership',
    entityId: membershipId,
    before: { status: membership.status },
    after: { status },
    reason,
    requestId: c.get('requestId'),
  })
  return c.json({ ok: true })
})

// ---------- Role management (Founder only, audited) ----------
adminRoutes.post('/admin/roles', async (c) => {
  const auth = c.get('auth')
  requireFounder(auth)
  const body = await readJson<any>(c.req)
  const email = normalizeEmail(body.email)
  const role = str(body.role, 20)
  const shopId = str(body.shopId, 64)
  const action = str(body.action, 20) || 'grant'
  const reason = str(body.reason, 500)
  if (!email) throw new HttpError(400, 'INVALID_EMAIL')
  if (!role || !['founder', 'owner', 'capster'].includes(role)) throw new HttpError(400, 'INVALID_ROLE')
  if (!reason) throw new HttpError(400, 'REASON_REQUIRED', 'Alasan wajib diisi untuk perubahan role.')
  if (role === 'founder' && shopId) throw new HttpError(400, 'INVALID_SCOPE', 'Founder bersifat global (tanpa shopId).')
  if (role !== 'founder' && !shopId) throw new HttpError(400, 'INVALID_SCOPE', 'Owner/capster harus terikat ke toko.')

  let user = await c.env.DB.prepare(`SELECT * FROM users WHERE email_normalized = ?`).bind(email).first<UserRow>()
  const now = nowIso()
  if (!user) {
    const uid = crypto.randomUUID()
    await c.env.DB.prepare(
      `INSERT INTO users (id, clerk_user_id, email_normalized, display_name, status, created_at, updated_at) VALUES (?, NULL, ?, NULL, 'pending', ?, ?)`
    )
      .bind(uid, email, now, now)
      .run()
    user = await c.env.DB.prepare(`SELECT * FROM users WHERE id = ?`).bind(uid).first<UserRow>()
  }
  const u = user as UserRow

  if (action === 'revoke') {
    await c.env.DB.prepare(
      `UPDATE user_roles SET revoked_at = ?, revoked_by = ? WHERE user_id = ? AND role = ? AND IFNULL(shop_id,'') = ? AND revoked_at IS NULL`
    )
      .bind(now, auth.user.id, u.id, role, shopId || '')
      .run()
    await writeAudit(c.env, {
      shopId: shopId || null,
      actorUserId: auth.user.id,
      action: 'role.revoke',
      entityType: 'user_role',
      entityId: u.id,
      before: { role, shopId: shopId || null },
      reason,
      requestId: c.get('requestId'),
    })
    return c.json({ ok: true, action: 'revoke', email: u.email_normalized, role })
  }

  // grant
  const id = crypto.randomUUID()
  try {
    await c.env.DB.prepare(
      `INSERT INTO user_roles (id, user_id, role, shop_id, granted_by, granted_at) VALUES (?, ?, ?, ?, ?, ?)`
    )
      .bind(id, u.id, role, role === 'founder' ? null : shopId, auth.user.id, now)
      .run()
  } catch (e: any) {
    if (/UNIQUE constraint failed/i.test(String(e?.message || ''))) {
      throw new HttpError(409, 'ROLE_EXISTS', 'Peran ini sudah aktif untuk pengguna tersebut.')
    }
    throw e
  }
  // Ensure membership exists for shop-scoped roles.
  if (role !== 'founder' && shopId) {
    await c.env.DB.prepare(
      `INSERT OR IGNORE INTO shop_memberships (id, shop_id, user_id, status, joined_at, created_at) VALUES (?, ?, ?, 'active', ?, ?)`
    )
      .bind(crypto.randomUUID(), shopId, u.id, now, now)
      .run()
    // Activate a pending invited user when a role is granted.
    if (u.status === 'pending') {
      await c.env.DB.prepare(`UPDATE users SET status = 'active', updated_at = ? WHERE id = ?`).bind(now, u.id).run()
    }
  } else if (role === 'founder' && u.status === 'pending') {
    await c.env.DB.prepare(`UPDATE users SET status = 'active', updated_at = ? WHERE id = ?`).bind(now, u.id).run()
  }

  await writeAudit(c.env, {
    shopId: role === 'founder' ? null : shopId,
    actorUserId: auth.user.id,
    action: 'role.grant',
    entityType: 'user_role',
    entityId: u.id,
    after: { role, shopId: role === 'founder' ? null : shopId, email: u.email_normalized },
    reason,
    requestId: c.get('requestId'),
  })
  return c.json({ ok: true, action: 'grant', email: u.email_normalized, role }, 201)
})

// ---------- Users list (Founder) ----------
adminRoutes.get('/admin/users', async (c) => {
  const auth = c.get('auth')
  requireFounder(auth)
  const res = await c.env.DB.prepare(`SELECT id, email_normalized, display_name, status, clerk_user_id IS NOT NULL AS linked, created_at FROM users ORDER BY created_at ASC`).all<any>()
  const rolesRes = await c.env.DB.prepare(`SELECT user_id, role, shop_id FROM user_roles WHERE revoked_at IS NULL`).all<any>()
  const roles = rolesRes.results || []
  return c.json({
    users: (res.results || []).map((u) => ({
      id: u.id,
      email: u.email_normalized,
      name: u.display_name,
      status: u.status,
      linked: !!u.linked,
      roles: roles.filter((r) => r.user_id === u.id).map((r) => ({ role: r.role, shopId: r.shop_id })),
    })),
  })
})

// ---------- Audit log (Founder global; Owner shop-scoped) ----------
adminRoutes.get('/admin/audit', async (c) => {
  const auth = c.get('auth')
  const shopId = c.req.query('shopId')
  const limit = Math.min(Number(c.req.query('limit') || 200), 500)
  let sql = `SELECT * FROM audit_logs`
  const binds: any[] = []
  if (auth.isFounder) {
    if (shopId) {
      sql += ` WHERE shop_id = ?`
      binds.push(shopId)
    }
  } else if (auth.ownedShopIds.length > 0) {
    const ph = auth.ownedShopIds.map(() => '?').join(',')
    sql += ` WHERE shop_id IN (${ph})`
    binds.push(...auth.ownedShopIds)
  } else {
    throw new HttpError(403, 'FORBIDDEN')
  }
  sql += ` ORDER BY created_at DESC LIMIT ?`
  binds.push(limit)
  const res = await c.env.DB.prepare(sql).bind(...binds).all<any>()
  return c.json({
    logs: (res.results || []).map((l: any) => ({
      id: l.id,
      shopId: l.shop_id,
      actorUserId: l.actor_user_id,
      action: l.action,
      entityType: l.entity_type,
      entityId: l.entity_id,
      reason: l.reason,
      requestId: l.request_id,
      createdAt: l.created_at,
    })),
  })
})

async function sha256Hex(input: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}
