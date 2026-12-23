import type { Env } from './types'
import type { RateSnapshot } from './money'

interface RateRow {
  id: string
  shop_id: string
  service_type: string
  unit_price_idr: number
  capster_share_idr: number
  shop_share_idr: number
  effective_from: string
  effective_to: string | null
}

/** Returns the effective rate card for a shop/service at a given instant (UTC ISO). */
export async function rateFor(
  env: Env,
  shopId: string,
  serviceType: string,
  atIso: string
): Promise<RateSnapshot | null> {
  const row = await env.DB.prepare(
    `SELECT * FROM rate_cards
     WHERE shop_id = ? AND service_type = ?
       AND effective_from <= ?
       AND (effective_to IS NULL OR effective_to > ?)
     ORDER BY effective_from DESC LIMIT 1`
  )
    .bind(shopId, serviceType, atIso, atIso)
    .first<RateRow>()
  if (!row) return null
  return {
    unit_price_idr: row.unit_price_idr,
    capster_share_idr: row.capster_share_idr,
    shop_share_idr: row.shop_share_idr,
  }
}
