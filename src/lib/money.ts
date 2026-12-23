/**
 * Money helpers — Indonesian Rupiah, integer only (no decimals, no floats for money).
 * Default business rule for Buny Barber Shop:
 *   price = 13_000, capster = 7_500, shop = 5_500  (invariant: price = capster + shop)
 */

export interface RateSnapshot {
  unit_price_idr: number
  capster_share_idr: number
  shop_share_idr: number
}

export const DEFAULT_HAIRCUT_RATE: RateSnapshot = {
  unit_price_idr: 13000,
  capster_share_idr: 7500,
  shop_share_idr: 5500,
}

export function isNonNegativeInt(n: unknown): n is number {
  return typeof n === 'number' && Number.isInteger(n) && n >= 0
}

export function isPositiveInt(n: unknown): n is number {
  return typeof n === 'number' && Number.isInteger(n) && n > 0
}

/** Validates a rate card: positive price, non-negative shares, price = capster + shop. */
export function isValidRate(rate: Partial<RateSnapshot>): rate is RateSnapshot {
  if (!isPositiveInt(rate.unit_price_idr)) return false
  if (!isNonNegativeInt(rate.capster_share_idr)) return false
  if (!isNonNegativeInt(rate.shop_share_idr)) return false
  return rate.unit_price_idr === rate.capster_share_idr + rate.shop_share_idr
}

export interface SplitTotals {
  quantity: number
  gross_idr: number
  capster_idr: number
  shop_idr: number
}

/**
 * Server-side split calculation. Never trust a client-submitted split.
 * Total = quantity * unit price, and capster + shop must equal gross.
 */
export function computeSplit(rate: RateSnapshot, quantity: number): SplitTotals {
  if (!isValidRate(rate)) throw new Error('INVALID_RATE')
  if (!isPositiveInt(quantity)) throw new Error('INVALID_QUANTITY')
  const gross = rate.unit_price_idr * quantity
  const capster = rate.capster_share_idr * quantity
  const shop = rate.shop_share_idr * quantity
  if (gross !== capster + shop) throw new Error('SPLIT_MISMATCH')
  return { quantity, gross_idr: gross, capster_idr: capster, shop_idr: shop }
}

/** Formats integer rupiah as e.g. "Rp13.000". */
export function formatRupiah(amount: number): string {
  const sign = amount < 0 ? '-' : ''
  const abs = Math.abs(Math.trunc(amount))
  const s = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `${sign}Rp${s}`
}
