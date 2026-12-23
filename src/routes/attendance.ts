import { Hono } from 'hono'
import type { AppVariables, Env, ShopRow } from '../lib/types'
import { HttpError } from '../lib/types'
import { requireOwnerOrFounder } from '../lib/auth'
import { writeAudit } from '../lib/audit'
import { decodeImageDataUrl, readJson, str } from '../lib/validate'
import { evaluateGeofence } from '../lib/geo'
import { nowIso } from '../lib/time'

export const attendanceRoutes = new Hono<{ Bindings: Env; Variables: AppVariables }>()

interface AttendanceRow {
  id: string
  shop_id: string
  user_id: string
  check_in_at: string
  check_out_at: string | null
  status: string
  gps_lat: number | null
  gps_lng: number | null
  gps_accuracy_m: number | null
  distance_from_shop_m: number | null
  geofence_result: string | null
  client_captured_at: string | null
  evidence_object_key: string | null
  evidence_status: string
  review_reason: string | null
  reviewed_by: string | null
  reviewed_at: string | null
  idempotency_key: string
  created_at: string
  updated_at: string
}

function publicAttendance(row: AttendanceRow) {
  return {
    id: row.id,
    shopId: row.shop_id,
    userId: row.user_id,
    checkInAt: row.check_in_at,
    checkOutAt: row.check_out_at,
    status: row.status,
    gpsLat: row.gps_lat,
    gpsLng: row.gps_lng,
    gpsAccuracyM: row.gps_accuracy_m,
    distanceFromShopM: row.distance_from_shop_m,
    geofenceResult: row.geofence_result,
    clientCapturedAt: row.client_captured_at,
    hasEvidence: !!row.evidence_object_key && row.evidence_status === 'stored',
    evidenceStatus: row.evidence_status,
    reviewReason: row.review_reason,
    reviewedBy: row.reviewed_by,
    reviewedAt: row.reviewed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

/** POST /attendance/check-in — Capster only (must have capster role in the shop). */
attendanceRoutes.post('/attendance/check-in', async (c) => {
  const auth = c.get('auth')
  const body = await readJson<any>(c.req)
  const shopId = str(body.shopId, 64)
  const idempotencyKey = str(body.idempotencyKey, 128)
  if (!shopId || !idempotencyKey) throw new HttpError(400, 'VALIDATION_ERROR', 'shopId dan idempotencyKey wajib diisi.')

  if (!auth.capsterShopIds.includes(shopId)) {
    throw new HttpError(403, 'FORBIDDEN', 'Hanya capster di toko ini yang dapat check-in.')
  }

  // Idempotent replay → return existing record.
  const existing = await c.env.DB.prepare(
    `SELECT * FROM attendance WHERE user_id = ? AND idempotency_key = ?`
  )
    .bind(auth.user.id, idempotencyKey)
    .first<AttendanceRow>()
  if (existing) return c.json({ attendance: publicAttendance(existing), replayed: true })

  // Reject if there is already an open attendance slip.
  const open = await c.env.DB.prepare(
    `SELECT id FROM attendance WHERE user_id = ? AND check_out_at IS NULL AND status <> 'failed'`
  )
    .bind(auth.user.id)
    .first<{ id: string }>()
  if (open) throw new HttpError(409, 'ALREADY_CHECKED_IN', 'Anda masih dalam shift aktif. Check-out dulu.')

  const shop = await c.env.DB.prepare(`SELECT * FROM shops WHERE id = ?`).bind(shopId).first<ShopRow>()
  if (!shop) throw new HttpError(404, 'SHOP_NOT_FOUND')

  // Validate image (type + size + magic bytes) — required for check-in.
  let image: { bytes: Uint8Array; contentType: string }
  try {
    image = decodeImageDataUrl(body.imageDataUrl, { maxBytes: 5 * 1024 * 1024 })
  } catch (e) {
    if (e instanceof HttpError) throw e
    throw new HttpError(400, 'INVALID_IMAGE')
  }

  const gpsLat = typeof body.gpsLat === 'number' && Number.isFinite(body.gpsLat) ? body.gpsLat : null
  const gpsLng = typeof body.gpsLng === 'number' && Number.isFinite(body.gpsLng) ? body.gpsLng : null
  const gpsAccuracy = typeof body.gpsAccuracyM === 'number' && Number.isFinite(body.gpsAccuracyM) ? body.gpsAccuracyM : null
  const clientCapturedAt = str(body.clientCapturedAt, 40)
  const id = crypto.randomUUID()
  const now = nowIso()

  // Evaluate geofence (disabled unless verified coordinates/radius configured).
  const geo = evaluateGeofence(shop, gpsLat, gpsLng)

  // Decide status. Authoritative timestamp is server-side `now`.
  let status: 'accepted' | 'needs_review' = 'accepted'
  let reviewReason: string | null = null
  let evidenceStatus: 'stored' | 'failed' = 'stored'
  let evidenceKey: string | null = null

  if (gpsLat == null || gpsLng == null) {
    status = 'needs_review'
    reviewReason = 'GPS tidak tersedia / izin lokasi ditolak.'
  } else if (gpsAccuracy != null && gpsAccuracy > 100) {
    status = 'needs_review'
    reviewReason = `Akurasi GPS rendah (±${Math.round(gpsAccuracy)} m).`
  }
  if (geo.result === 'outside') {
    status = 'needs_review'
    reviewReason = 'Diluar radius toko.'
  }

  // Upload private evidence to R2 (random key, never public).
  if (c.env.EVIDENCE) {
    try {
      evidenceKey = `attendance/${shopId}/${auth.user.id}/${id}-${Date.now()}.bin`
      await c.env.EVIDENCE.put(evidenceKey, image.bytes, {
        httpMetadata: { contentType: image.contentType },
        customMetadata: { shopId, userId: auth.user.id, attendanceId: id },
      })
    } catch {
      evidenceStatus = 'failed'
      status = 'needs_review'
      reviewReason = reviewReason || 'Gagal menyimpan bukti foto.'
      evidenceKey = null
    }
  } else {
    evidenceStatus = 'failed'
    status = 'needs_review'
    reviewReason = reviewReason || 'Penyimpanan bukti (R2) belum dikonfigurasi.'
  }

  try {
    await c.env.DB.prepare(
      `INSERT INTO attendance (id, shop_id, user_id, check_in_at, status, gps_lat, gps_lng, gps_accuracy_m, distance_from_shop_m, geofence_result, client_captured_at, evidence_object_key, evidence_status, review_reason, idempotency_key, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        id, shopId, auth.user.id, now, status,
        gpsLat, gpsLng, gpsAccuracy, geo.distance, geo.result,
        clientCapturedAt, evidenceKey, evidenceStatus, reviewReason,
        idempotencyKey, now, now
      )
      .run()
  } catch (e: any) {
    // Unique open-shift race → treat as already checked in.
    const msg = String(e?.message || '')
    if (msg.includes('idx_attendance_one_open_per_user') || /UNIQUE constraint failed/i.test(msg)) {
      throw new HttpError(409, 'ALREADY_CHECKED_IN', 'Anda masih dalam shift aktif. Check-out dulu.')
    }
    throw e
  }

  const row = await c.env.DB.prepare(`SELECT * FROM attendance WHERE id = ?`).bind(id).first<AttendanceRow>()
  return c.json({ attendance: publicAttendance(row as AttendanceRow), replayed: false }, 201)
})

/** POST /attendance/check-out — closes the caller's own open shift. */
attendanceRoutes.post('/attendance/check-out', async (c) => {
  const auth = c.get('auth')
  const open = await c.env.DB.prepare(
    `SELECT * FROM attendance WHERE user_id = ? AND check_out_at IS NULL AND status <> 'failed' ORDER BY check_in_at DESC LIMIT 1`
  )
    .bind(auth.user.id)
    .first<AttendanceRow>()
  if (!open) throw new HttpError(409, 'NO_ACTIVE_SHIFT', 'Tidak ada shift aktif untuk check-out.')

  const now = nowIso()
  await c.env.DB.prepare(`UPDATE attendance SET check_out_at = ?, updated_at = ? WHERE id = ?`).bind(now, now, open.id).run()
  const updated = await c.env.DB.prepare(`SELECT * FROM attendance WHERE id = ?`).bind(open.id).first<AttendanceRow>()
  return c.json({ attendance: publicAttendance(updated as AttendanceRow) })
})

/** GET /attendance/mine — own attendance history. */
attendanceRoutes.get('/attendance/mine', async (c) => {
  const auth = c.get('auth')
  const res = await c.env.DB.prepare(
    `SELECT * FROM attendance WHERE user_id = ? ORDER BY check_in_at DESC LIMIT 60`
  )
    .bind(auth.user.id)
    .all<AttendanceRow>()
  return c.json({ attendance: (res.results || []).map(publicAttendance) })
})

/** GET /shops/:shopId/attendance — Owner/Founder overview. */
attendanceRoutes.get('/shops/:shopId/attendance', async (c) => {
  const auth = c.get('auth')
  const shopId = c.req.param('shopId')
  requireOwnerOrFounder(auth, shopId)
  const limit = Math.min(Number(c.req.query('limit') || 100), 200)
  const res = await c.env.DB.prepare(
    `SELECT a.*, u.display_name, u.email_normalized
     FROM attendance a JOIN users u ON u.id = a.user_id
     WHERE a.shop_id = ? ORDER BY a.check_in_at DESC LIMIT ?`
  )
    .bind(shopId, limit)
    .all<AttendanceRow & { display_name: string | null; email_normalized: string }>()
  return c.json({
    attendance: (res.results || []).map((r) => ({
      ...publicAttendance(r),
      userName: r.display_name,
      userEmail: r.email_normalized,
    })),
  })
})

/** POST /attendance/:id/review — Owner/Founder accept/flag with reason (audited). */
attendanceRoutes.post('/attendance/:id/review', async (c) => {
  const auth = c.get('auth')
  const id = c.req.param('id')
  const body = await readJson<any>(c.req)
  const decision = str(body.decision, 20) // 'accepted' | 'needs_review' | 'failed'
  const reason = str(body.reason, 500)
  if (!decision || !['accepted', 'needs_review', 'failed'].includes(decision)) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'decision harus accepted / needs_review / failed.')
  }
  if (!reason) throw new HttpError(400, 'REASON_REQUIRED', 'Alasan wajib diisi untuk review absensi.')

  const row = await c.env.DB.prepare(`SELECT * FROM attendance WHERE id = ?`).bind(id).first<AttendanceRow>()
  if (!row) throw new HttpError(404, 'NOT_FOUND')
  requireOwnerOrFounder(auth, row.shop_id)

  const now = nowIso()
  await c.env.DB.prepare(
    `UPDATE attendance SET status = ?, review_reason = ?, reviewed_by = ?, reviewed_at = ?, updated_at = ? WHERE id = ?`
  )
    .bind(decision, reason, auth.user.id, now, now, id)
    .run()

  await writeAudit(c.env, {
    shopId: row.shop_id,
    actorUserId: auth.user.id,
    action: 'attendance.review',
    entityType: 'attendance',
    entityId: id,
    before: { status: row.status, review_reason: row.review_reason },
    after: { status: decision, review_reason: reason },
    reason,
    requestId: c.get('requestId'),
  })

  const updated = await c.env.DB.prepare(`SELECT * FROM attendance WHERE id = ?`).bind(id).first<AttendanceRow>()
  return c.json({ attendance: publicAttendance(updated as AttendanceRow) })
})

/** GET /attendance/:id/evidence — Owner/Founder only; logged; private R2 stream. */
attendanceRoutes.get('/attendance/:id/evidence', async (c) => {
  const auth = c.get('auth')
  const id = c.req.param('id')
  const row = await c.env.DB.prepare(`SELECT * FROM attendance WHERE id = ?`).bind(id).first<AttendanceRow>()
  if (!row) throw new HttpError(404, 'NOT_FOUND')
  requireOwnerOrFounder(auth, row.shop_id)

  if (!c.env.EVIDENCE) throw new HttpError(503, 'EVIDENCE_NOT_CONFIGURED', 'Penyimpanan bukti belum dikonfigurasi.')
  if (!row.evidence_object_key) throw new HttpError(404, 'EVIDENCE_MISSING', 'Bukti foto tidak tersedia.')

  const obj = await c.env.EVIDENCE.get(row.evidence_object_key)
  if (!obj) throw new HttpError(404, 'EVIDENCE_MISSING', 'Bukti foto tidak ditemukan.')

  await writeAudit(c.env, {
    shopId: row.shop_id,
    actorUserId: auth.user.id,
    action: 'attendance.evidence.view',
    entityType: 'attendance',
    entityId: id,
    reason: 'Privileged evidence access',
    requestId: c.get('requestId'),
  })

  return new Response(obj.body as ReadableStream, {
    headers: {
      'content-type': obj.httpMetadata?.contentType || 'application/octet-stream',
      'cache-control': 'no-store',
      'content-disposition': 'inline',
    },
  })
})
