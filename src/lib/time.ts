/**
 * Date/time helpers. All stored timestamps are UTC ISO-8601.
 * Reporting periods are computed in Asia/Jakarta (fixed UTC+7, no DST).
 */

export const JAKARTA_OFFSET_MS = 7 * 60 * 60 * 1000

/** Returns 'YYYY-MM-DD' of the instant in Asia/Jakarta. */
export function jakartaDateKey(instant: string | Date): string {
  const d = typeof instant === 'string' ? new Date(instant) : instant
  const shifted = new Date(d.getTime() + JAKARTA_OFFSET_MS)
  return shifted.toISOString().slice(0, 10)
}

function parseDateKey(dateKey: string): { y: number; m: number; d: number } {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey)
  if (!m) throw new Error('INVALID_DATE_KEY')
  const y = Number(m[1])
  const mo = Number(m[2])
  const da = Number(m[3])
  if (mo < 1 || mo > 12 || da < 1 || da > 31) throw new Error('INVALID_DATE_KEY')
  return { y, m: mo, d: da }
}

/** UTC instant (ISO) of 00:00 Asia/Jakarta on the given local date. */
export function jakartaDayStartUtc(dateKey: string): string {
  const { y, m, d } = parseDateKey(dateKey)
  return new Date(Date.UTC(y, m - 1, d, 0, 0, 0) - JAKARTA_OFFSET_MS).toISOString()
}

/** Half-open [start, end) UTC range for one Asia/Jakarta calendar day. */
export function jakartaDayRange(dateKey: string): { start: string; end: string } {
  const start = new Date(jakartaDayStartUtc(dateKey))
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000)
  return { start: start.toISOString(), end: end.toISOString() }
}

/** Returns the Monday (YYYY-MM-DD) of the Asia/Jakarta week containing dateKey. */
export function jakartaWeekStart(dateKey: string): string {
  const { y, m, d } = parseDateKey(dateKey)
  const utc = new Date(Date.UTC(y, m - 1, d))
  const dow = utc.getUTCDay() // 0=Sunday ... 6=Saturday
  const diff = dow === 0 ? -6 : 1 - dow // move back to Monday
  const monday = new Date(utc.getTime() + diff * 24 * 60 * 60 * 1000)
  return monday.toISOString().slice(0, 10)
}

/** Half-open [start, end) UTC range for the Monday–Sunday week containing dateKey. */
export function jakartaWeekRange(dateKey: string): { start: string; end: string; startDate: string; endDate: string } {
  const startDate = jakartaWeekStart(dateKey)
  const { y, m, d } = parseDateKey(startDate)
  const sunday = new Date(Date.UTC(y, m - 1, d) + 6 * 24 * 60 * 60 * 1000)
  const endDate = sunday.toISOString().slice(0, 10)
  const start = jakartaDayStartUtc(startDate)
  const end = new Date(new Date(jakartaDayStartUtc(endDate)).getTime() + 24 * 60 * 60 * 1000).toISOString()
  return { start, end, startDate, endDate }
}

/** Human readable Asia/Jakarta date+time, e.g. "23 Des 2026 14:05". */
export function formatJakartaDateTime(iso: string | null | undefined): string {
  if (!iso) return '-'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '-'
  const shifted = new Date(d.getTime() + JAKARTA_OFFSET_MS)
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
  const dd = String(shifted.getUTCDate()).padStart(2, '0')
  const mm = months[shifted.getUTCMonth()]
  const yyyy = shifted.getUTCFullYear()
  const hh = String(shifted.getUTCHours()).padStart(2, '0')
  const mi = String(shifted.getUTCMinutes()).padStart(2, '0')
  return `${dd} ${mm} ${yyyy} ${hh}:${mi}`
}

export function nowIso(): string {
  return new Date().toISOString()
}
