import { describe, it, expect } from 'vitest'
import { computeSplit, isValidRate, formatRupiah, DEFAULT_HAIRCUT_RATE } from '../src/lib/money'

describe('rate & split logic', () => {
  it('default haircut rate is 13000 = 7500 + 5500', () => {
    expect(isValidRate(DEFAULT_HAIRCUT_RATE)).toBe(true)
    expect(DEFAULT_HAIRCUT_RATE.unit_price_idr).toBe(13000)
    expect(DEFAULT_HAIRCUT_RATE.capster_share_idr).toBe(7500)
    expect(DEFAULT_HAIRCUT_RATE.shop_share_idr).toBe(5500)
  })

  it('one haircut totals', () => {
    const s = computeSplit(DEFAULT_HAIRCUT_RATE, 1)
    expect(s).toEqual({ quantity: 1, gross_idr: 13000, capster_idr: 7500, shop_idr: 5500 })
  })

  it('ten haircuts totals', () => {
    const s = computeSplit(DEFAULT_HAIRCUT_RATE, 10)
    expect(s).toEqual({ quantity: 10, gross_idr: 130000, capster_idr: 75000, shop_idr: 55000 })
  })

  it('invariant holds: gross == capster + shop', () => {
    for (const q of [1, 2, 3, 7, 10, 20]) {
      const s = computeSplit(DEFAULT_HAIRCUT_RATE, q)
      expect(s.gross_idr).toBe(s.capster_idr + s.shop_idr)
      expect(s.gross_idr).toBe(13000 * q)
    }
  })

  it('rejects invalid rates (price != sum)', () => {
    expect(isValidRate({ unit_price_idr: 13000, capster_share_idr: 7500, shop_share_idr: 5000 })).toBe(false)
    expect(() => computeSplit({ unit_price_idr: 13000, capster_share_idr: 7500, shop_share_idr: 5000 }, 1)).toThrow('INVALID_RATE')
  })

  it('rejects non-positive / non-integer quantity', () => {
    expect(() => computeSplit(DEFAULT_HAIRCUT_RATE, 0)).toThrow('INVALID_QUANTITY')
    expect(() => computeSplit(DEFAULT_HAIRCUT_RATE, -1)).toThrow('INVALID_QUANTITY')
    expect(() => computeSplit(DEFAULT_HAIRCUT_RATE, 1.5)).toThrow('INVALID_QUANTITY')
  })

  it('formats rupiah', () => {
    expect(formatRupiah(13000)).toBe('Rp13.000')
    expect(formatRupiah(130000)).toBe('Rp130.000')
    expect(formatRupiah(0)).toBe('Rp0')
  })
})
