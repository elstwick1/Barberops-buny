import { describe, it, expect } from 'vitest'
import { jakartaDateKey, jakartaDayRange, jakartaWeekRange, jakartaWeekStart } from '../src/lib/time'

describe('Asia/Jakarta time boundaries', () => {
  it('jakartaDateKey shifts UTC+7', () => {
    // 2026-12-22T18:00Z = 2026-12-23 01:00 Jakarta
    expect(jakartaDateKey('2026-12-22T18:00:00.000Z')).toBe('2026-12-23')
    // 2026-12-23T16:59Z = 2026-12-23 23:59 Jakarta
    expect(jakartaDateKey('2026-12-23T16:59:00.000Z')).toBe('2026-12-23')
    // 2026-12-23T17:00Z = 2026-12-24 00:00 Jakarta
    expect(jakartaDateKey('2026-12-23T17:00:00.000Z')).toBe('2026-12-24')
  })

  it('daily range is 24h and aligns to 00:00 Jakarta (17:00 UTC previous day)', () => {
    const r = jakartaDayRange('2026-12-23')
    expect(r.start).toBe('2026-12-22T17:00:00.000Z')
    expect(r.end).toBe('2026-12-23T17:00:00.000Z')
    expect(new Date(r.end).getTime() - new Date(r.start).getTime()).toBe(24 * 3600 * 1000)
  })

  it('week starts on Monday', () => {
    // 2026-12-23 is a Wednesday
    expect(jakartaWeekStart('2026-12-23')).toBe('2026-12-21')
    // Sunday 2026-12-27 belongs to the week starting Monday 2026-12-21
    expect(jakartaWeekStart('2026-12-27')).toBe('2026-12-21')
    // Monday 2026-12-28 starts a new week
    expect(jakartaWeekStart('2026-12-28')).toBe('2026-12-28')
  })

  it('weekly range covers Monday 00:00 → next Monday 00:00 Jakarta', () => {
    const r = jakartaWeekRange('2026-12-23')
    expect(r.startDate).toBe('2026-12-21')
    expect(r.endDate).toBe('2026-12-27')
    expect(r.start).toBe('2026-12-20T17:00:00.000Z')
    expect(r.end).toBe('2026-12-27T17:00:00.000Z')
  })
})
