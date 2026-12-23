import { HttpError } from './types'

export function jsonOk(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })
}

export interface RequestLike {
  header(name: string): string | undefined
  text(): Promise<string>
}

export async function readJson<T = any>(req: RequestLike): Promise<T> {
  const ct = req.header('content-type') || ''
  if (!ct.includes('application/json')) {
    throw new HttpError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Body harus JSON.')
  }
  const text = await req.text()
  if (text.length > 1_000_000) throw new HttpError(413, 'PAYLOAD_TOO_LARGE', 'Body terlalu besar.')
  try {
    return JSON.parse(text) as T
  } catch {
    throw new HttpError(400, 'INVALID_JSON', 'JSON tidak valid.')
  }
}

export function str(v: unknown, max = 200): string | null {
  if (typeof v !== 'string') return null
  const t = v.trim()
  if (!t) return null
  return t.slice(0, max)
}

export function normalizeEmail(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const t = v.trim().toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t) || t.length > 254) return null
  return t
}

export function isIsoDate(v: unknown): v is string {
  return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))
}

/** Base64 data URL → bytes + detected mime. Validates type + size and magic bytes. */
export function decodeImageDataUrl(
  dataUrl: unknown,
  opts: { maxBytes?: number } = {}
): { bytes: Uint8Array; contentType: string } {
  const maxBytes = opts.maxBytes ?? 5 * 1024 * 1024
  if (typeof dataUrl !== 'string') throw new HttpError(400, 'INVALID_IMAGE', 'Foto tidak ditemukan.')
  const m = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl)
  if (!m) throw new HttpError(400, 'INVALID_IMAGE', 'Format foto harus JPEG, PNG, atau WebP.')
  const contentType = m[1] === 'image/jpg' ? 'image/jpeg' : m[1]
  const b64 = m[2]
  if (b64.length > Math.ceil(maxBytes / 3) * 4 + 4) {
    throw new HttpError(413, 'IMAGE_TOO_LARGE', 'Ukuran foto terlalu besar (maks 5 MB).')
  }
  const bin = atob(b64)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  if (bytes.length === 0) throw new HttpError(400, 'INVALID_IMAGE', 'Foto kosong.')
  // Magic bytes check
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  const isPng = bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
  const isWebp =
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  const ok =
    (contentType === 'image/jpeg' && isJpeg) ||
    (contentType === 'image/png' && isPng) ||
    (contentType === 'image/webp' && isWebp)
  if (!ok) throw new HttpError(400, 'INVALID_IMAGE', 'Isi file tidak sesuai dengan tipe gambar.')
  return { bytes, contentType }
}
