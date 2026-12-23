import { Hono } from 'hono'
import type { AppVariables, Env } from '../lib/types'
import { HttpError } from '../lib/types'
import { requireOwnerOrFounder } from '../lib/auth'
import { isIsoDate } from '../lib/validate'
import { jakartaDateKey, jakartaDayRange, jakartaWeekRange } from '../lib/time'
import { formatRupiah } from '../lib/money'

export const reportsRoutes = new Hono<{ Bindings: Env; Variables: AppVariables }>()

interface ReportRow {
  capster_user_id: string
  display_name: string | null
  count: number
  gross: number
  capster_total: number
  shop_total: number
}

async function aggregate(env: Env, shopId: string, start: string, end: string): Promise<{
  rows: ReportRow[]
  totals: { count: number; gross: number; capsterTotal: number; shopTotal: number }
}> {
  const res = await env.DB.prepare(
    `SELECT s.capster_user_id,
            u.display_name,
            COALESCE(SUM(s.quantity), 0) AS count,
            COALESCE(SUM(s.unit_price_idr * s.quantity), 0) AS gross,
            COALESCE(SUM(s.capster_share_idr * s.quantity), 0) AS capster_total,
            COALESCE(SUM(s.shop_share_idr * s.quantity), 0) AS shop_total
     FROM service_transactions s
     JOIN users u ON u.id = s.capster_user_id
     WHERE s.shop_id = ? AND s.status = 'completed'
       AND s.occurred_at >= ? AND s.occurred_at < ?
     GROUP BY s.capster_user_id, u.display_name
     ORDER BY count DESC, u.display_name ASC`
  )
    .bind(shopId, start, end)
    .all<ReportRow>()

  const rows = res.results || []
  const totals = rows.reduce(
    (acc, r) => {
      acc.count += r.count
      acc.gross += r.gross
      acc.capsterTotal += r.capster_total
      acc.shopTotal += r.shop_total
      return acc
    },
    { count: 0, gross: 0, capsterTotal: 0, shopTotal: 0 }
  )
  return { rows, totals }
}

function shapeReport(rows: ReportRow[], totals: any) {
  const reconciled = totals.gross === totals.capsterTotal + totals.shopTotal
  return {
    perCapster: rows.map((r) => ({
      capsterUserId: r.capster_user_id,
      name: r.display_name || '(tanpa nama)',
      count: r.count,
      grossIdr: r.gross,
      capsterShareIdr: r.capster_total,
      shopShareIdr: r.shop_total,
      grossFormatted: formatRupiah(r.gross),
      capsterFormatted: formatRupiah(r.capster_total),
      shopFormatted: formatRupiah(r.shop_total),
    })),
    totals: {
      count: totals.count,
      grossIdr: totals.gross,
      capsterShareIdr: totals.capsterTotal,
      shopShareIdr: totals.shopTotal,
      grossFormatted: formatRupiah(totals.gross),
      capsterFormatted: formatRupiah(totals.capsterTotal),
      shopFormatted: formatRupiah(totals.shopTotal),
    },
    reconciled,
  }
}

/** GET /shops/:shopId/reports/daily?date=YYYY-MM-DD (Asia/Jakarta) */
reportsRoutes.get('/shops/:shopId/reports/daily', async (c) => {
  const auth = c.get('auth')
  const shopId = c.req.param('shopId')
  requireOwnerOrFounder(auth, shopId)
  const dateParam = c.req.query('date')
  const dateKey = dateParam && isIsoDate(dateParam) ? dateParam : jakartaDateKey(new Date())
  const { start, end } = jakartaDayRange(dateKey)
  const { rows, totals } = await aggregate(c.env, shopId, start, end)
  return c.json({ period: { type: 'daily', date: dateKey, timezone: 'Asia/Jakarta', startUtc: start, endUtc: end }, ...shapeReport(rows, totals) })
})

/** GET /shops/:shopId/reports/weekly?date=YYYY-MM-DD (Monday–Sunday, Asia/Jakarta) */
reportsRoutes.get('/shops/:shopId/reports/weekly', async (c) => {
  const auth = c.get('auth')
  const shopId = c.req.param('shopId')
  requireOwnerOrFounder(auth, shopId)
  const dateParam = c.req.query('date')
  const dateKey = dateParam && isIsoDate(dateParam) ? dateParam : jakartaDateKey(new Date())
  const range = jakartaWeekRange(dateKey)
  const { rows, totals } = await aggregate(c.env, shopId, range.start, range.end)
  return c.json({
    period: { type: 'weekly', startDate: range.startDate, endDate: range.endDate, timezone: 'Asia/Jakarta', startUtc: range.start, endUtc: range.end },
    ...shapeReport(rows, totals),
  })
})
