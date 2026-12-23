import { Hono } from 'hono'
import type { AppVariables, Env, ShopRow } from '../lib/types'
import { HttpError } from '../lib/types'
import { requireOwnerOrFounder } from '../lib/auth'
import { writeAudit } from '../lib/audit'
import { readJson, str } from '../lib/validate'
import { computeSplit, isValidRate } from '../lib/money'
import { nowIso } from '../lib/time'
import { rateFor } from '../lib/rates'

export const servicesRoutes = new Hono<{ Bindings: Env; Variables: AppVariables }>()

interface ServiceRow {
  id: string
  shop_id: string
  capster_user_id: string
  recorded_by_user_id: string
  service_type: string
  quantity: number
  unit_price_idr: number
  capster_share_idr: number
  shop_share_idr: number
  status: string
  occurred_at: string
  idempotency_key: string
  void_reason: string | null
  voided_by: string | null
  voided_at: string | null
  created_at: string
}

function publicService(r: ServiceRow) {
  return {
    id: r.id,
    shopId: r.shop_id,
    capsterUserId: r.capster_user_id,
    recordedByUserId: r.recorded_by_user_id,
    serviceType: r.service_type,
    quantity: r.quantity,
    unitPriceIdr: r.unit_price_idr,
    capsterShareIdr: r.capster_share_idr,
    shopShareIdr: r.shop_share_idr,
    grossIdr: r.unit_price_idr * r.quantity,
    capsterTotalIdr: r.capster_share_idr * r.quantity,
    shopTotalIdr: r.shop_share_idr * r.quantity,
    status: r.status,
    occurredAt: r.occurred_at,
    voidReason: r.void_reason,
    voidedAt: r.voided_at,
    createdAt: r.created_at,
  }
}

/** POST /services — record a completed haircut. Owner/Founder always; Capster only if shop allows. */
servicesRoutes.post('/services', async (c) => {
  const auth = c.get('auth')
  const body = await readJson<any>(c.req)
  const shopId = str(body.shopId, 64)
  const idempotencyKey = str(body.idempotencyKey, 128)
  const quantityRaw = body.quantity ?? 1
  const quantity = Number(quantityRaw)
  if (!shopId || !idempotencyKey) throw new HttpError(400, 'VALIDATION_ERROR', 'shopId dan idempotencyKey wajib diisi.')
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
    throw new HttpError(400, 'INVALID_QUANTITY', 'Jumlah harus bilangan bulat 1–20.')
  }
  const serviceType = str(body.serviceType, 40) || 'haircut'

  const shop = await c.env.DB.prepare(`SELECT * FROM shops WHERE id = ?`).bind(shopId).first<ShopRow>()
  if (!shop) throw new HttpError(404, 'SHOP_NOT_FOUND')

  const isOwner = auth.isFounder || auth.ownedShopIds.includes(shopId)
  const isCapster = auth.capsterShopIds.includes(shopId)
  if (!isOwner && !isCapster) throw new HttpError(403, 'FORBIDDEN', 'Anda tidak memiliki akses ke toko ini.')
  if (!isOwner && isCapster && !shop.allow_capster_record) {
    throw new HttpError(403, 'CAPSTER_RECORD_DISABLED', 'Pencatatan layanan oleh capster belum diizinkan Owner.')
  }

  // Determine capster. Capster can only record for themselves. Owner records for a chosen capster.
  let capsterUserId: string
  if (isOwner) {
    capsterUserId = str(body.capsterUserId, 64) || auth.user.id
  } else {
    // Capster: ignore any client-supplied capsterUserId; must be self.
    capsterUserId = auth.user.id
  }

  // Validate the target capster is an active member with capster role in this shop.
  const capsterRole = await c.env.DB.prepare(
    `SELECT r.id FROM user_roles r
     JOIN users u ON u.id = r.user_id
     JOIN shop_memberships m ON m.user_id = r.user_id AND m.shop_id = r.shop_id AND m.status = 'active'
     WHERE r.user_id = ? AND r.role = 'capster' AND r.shop_id = ? AND r.revoked_at IS NULL AND u.status = 'active'`
  )
    .bind(capsterUserId, shopId)
    .first<{ id: string }>()
  if (!capsterRole) throw new HttpError(400, 'INVALID_CAPSTER', 'Capster tidak valid atau tidak aktif di toko ini.')

  // Idempotency: same shop + key returns existing.
  const existing = await c.env.DB.prepare(
    `SELECT * FROM service_transactions WHERE shop_id = ? AND idempotency_key = ?`
  )
    .bind(shopId, idempotencyKey)
    .first<ServiceRow>()
  if (existing) return c.json({ service: publicService(existing), replayed: true })

  // Load active rate card and compute split server-side (never trust client).
  const rate = await rateFor(c.env, shopId, serviceType, nowIso())
  if (!rate || !isValidRate(rate)) throw new HttpError(500, 'RATE_NOT_CONFIGURED', 'Tarif layanan belum dikonfigurasi.')
  const split = computeSplit(rate, quantity)

  const id = crypto.randomUUID()
  const now = nowIso()
  const occurredAt = str(body.occurredAt, 40) || now // server rejects invalid via fallback
  const safeOccurredAt = Number.isNaN(Date.parse(occurredAt)) ? now : new Date(occurredAt).toISOString()

  try {
    await c.env.DB.prepare(
      `INSERT INTO service_transactions (id, shop_id, capster_user_id, recorded_by_user_id, service_type, quantity, unit_price_idr, capster_share_idr, shop_share_idr, status, occurred_at, idempotency_key, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'completed', ?, ?, ?)`
    )
      .bind(
        id, shopId, capsterUserId, auth.user.id, serviceType, split.quantity,
        rate.unit_price_idr, rate.capster_share_idr, rate.shop_share_idr,
        safeOccurredAt, idempotencyKey, now
      )
      .run()
  } catch (e: any) {
    if (/UNIQUE constraint failed/i.test(String(e?.message || ''))) {
      const row = await c.env.DB.prepare(
        `SELECT * FROM service_transactions WHERE shop_id = ? AND idempotency_key = ?`
      )
        .bind(shopId, idempotencyKey)
        .first<ServiceRow>()
      if (row) return c.json({ service: publicService(row), replayed: true })
    }
    throw e
  }

  const row = await c.env.DB.prepare(`SELECT * FROM service_transactions WHERE id = ?`).bind(id).first<ServiceRow>()
  return c.json({ service: publicService(row as ServiceRow), replayed: false }, 201)
})

/** GET /services/mine — own service history & commission. */
servicesRoutes.get('/services/mine', async (c) => {
  const auth = c.get('auth')
  const res = await c.env.DB.prepare(
    `SELECT * FROM service_transactions WHERE capster_user_id = ? AND status = 'completed' ORDER BY occurred_at DESC LIMIT 100`
  )
    .bind(auth.user.id)
    .all<ServiceRow>()
  const rows = res.results || []
  const total = rows.reduce(
    (acc, r) => {
      acc.count += r.quantity
      acc.gross += r.unit_price_idr * r.quantity
      acc.capster += r.capster_share_idr * r.quantity
      return acc
    },
    { count: 0, gross: 0, capster: 0 }
  )
  return c.json({ services: rows.map(publicService), summary: total })
})

/** GET /shops/:shopId/services — shop ledger. Owner/Founder. */
servicesRoutes.get('/shops/:shopId/services', async (c) => {
  const auth = c.get('auth')
  const shopId = c.req.param('shopId')
  requireOwnerOrFounder(auth, shopId)
  const limit = Math.min(Number(c.req.query('limit') || 100), 300)
  const res = await c.env.DB.prepare(
    `SELECT s.*, u.display_name AS capster_name
     FROM service_transactions s JOIN users u ON u.id = s.capster_user_id
     WHERE s.shop_id = ? ORDER BY s.occurred_at DESC LIMIT ?`
  )
    .bind(shopId, limit)
    .all<ServiceRow & { capster_name: string | null }>()
  return c.json({
    services: (res.results || []).map((r) => ({ ...publicService(r), capsterName: r.capster_name })),
  })
})

/** POST /services/:id/void — reverse with reason (audited). Owner/Founder. */
servicesRoutes.post('/services/:id/void', async (c) => {
  const auth = c.get('auth')
  const id = c.req.param('id')
  const body = await readJson<any>(c.req)
  const reason = str(body.reason, 500)
  if (!reason) throw new HttpError(400, 'REASON_REQUIRED', 'Alasan wajib diisi untuk void.')

  const row = await c.env.DB.prepare(`SELECT * FROM service_transactions WHERE id = ?`).bind(id).first<ServiceRow>()
  if (!row) throw new HttpError(404, 'NOT_FOUND')
  requireOwnerOrFounder(auth, row.shop_id)
  if (row.status === 'voided') throw new HttpError(409, 'ALREADY_VOIDED', 'Transaksi sudah di-void.')

  const now = nowIso()
  await c.env.DB.prepare(
    `UPDATE service_transactions SET status = 'voided', void_reason = ?, voided_by = ?, voided_at = ? WHERE id = ?`
  )
    .bind(reason, auth.user.id, now, id)
    .run()

  await writeAudit(c.env, {
    shopId: row.shop_id,
    actorUserId: auth.user.id,
    action: 'service.void',
    entityType: 'service_transaction',
    entityId: id,
    before: { status: row.status },
    after: { status: 'voided', reason },
    reason,
    requestId: c.get('requestId'),
  })

  const updated = await c.env.DB.prepare(`SELECT * FROM service_transactions WHERE id = ?`).bind(id).first<ServiceRow>()
  return c.json({ service: publicService(updated as ServiceRow) })
})
