# BarberOps

**Barbershop Operations System** — sistem operasional internal untuk absensi capster, pencatatan layanan, pembagian hasil, dan laporan toko. Dipakai oleh **Buny Barber Shop**.

## Ringkasan produk
- **Absensi** capster: check-in/out dengan selfie kamera (live) + metadata GPS, bukti disimpan privat di Cloudflare R2, status `accepted` / `needs_review` / `failed`, antrean review Owner.
- **Ledger layanan**: catat potongan selesai, hitung split di server (Rp13.000 = Rp7.500 capster + Rp5.500 toko), snapshot tarif per transaksi, idempotency, void dengan alasan + audit.
- **Laporan** harian & mingguan (Senin–Minggu), zona Asia/Jakarta, rekonsiliasi `omzet = capster + toko`.
- **Peran**: Founder (global, audited), Owner (scoped ke toko), Capster (data sendiri). Role berasal dari **D1**, bukan dari Clerk metadata.
- **Audit**: grant/revoke role, review absensi, void, perubahan pengaturan, akses bukti foto.
- Bahasa Indonesia, mobile-first (360px), PWA installable.

## Stack
- Hono + Vite (`@hono/vite-build/cloudflare-pages`) → Cloudflare Pages Worker (`dist/_worker.js`)
- Cloudflare D1 (`DB`), R2 privat (`EVIDENCE`)
- Clerk Google OAuth — verifikasi JWT RS256 (JWKS) di server
- Browser APIs: `getUserMedia` (kamera), Geolocation, Web Crypto; Haversine lokal untuk geofence (nonaktif sampai koordinat diverifikasi)
- Frontend: `public/static/app.js` (vanilla JS, hash routing) + `style.css`

## Struktur proyek
```
src/
  index.tsx                 entry Hono (routing, error envelope, security headers)
  lib/                      money, time, geo, clerk, auth, audit, validate, rates, types
  middleware/auth.ts        verifikasi Clerk + resolusi role D1 (dev mode opsional)
  routes/                   me, attendance, services, reports, admin
  pages/landing.ts          shell HTML PWA
public/static/              app.js, style.css, manifest, icon
migrations/0001_initial_schema.sql
seed.sql                    data DEV (identitas palsu)
tests/                      vitest (money, time, geo, authz, clerk)
docs/                       PRD, arsitektur, data model, security, dll + 10-execution/
```

## Menjalankan lokal
```bash
npm install
npx wrangler d1 migrations apply barberops-production --local
npx wrangler d1 execute barberops-production --local --file=./seed.sql
npm run build
# .dev.vars berisi: ALLOW_DEV_AUTH=true  (hanya dev; tanpa Clerk)
npx wrangler pages dev dist --d1=barberops-production --local --ip 0.0.0.0 --port 3000
```
Buka `http://localhost:3000` → pilih pengguna dev (founder@example.com, owner@example.com, iqbal@example.com, sofian@example.com, founder.capster@example.com, uninvited@example.com).

Test & typecheck:
```bash
npm test        # 30 test (vitest)
npm run typecheck
```

## API v1 (ringkas)
Semua butuh sesi Clerk (atau `X-Dev-Clerk-User` saat `ALLOW_DEV_AUTH=true`). Error: `{ error: { code, message, requestId } }`.

| Method | Route | Akses |
|---|---|---|
| GET | `/api/v1/health`, `/api/v1/public-config` | publik |
| GET | `/api/v1/me`, `/api/v1/me/permissions` | login |
| POST | `/api/v1/attendance/check-in` | Capster (toko sendiri) |
| POST | `/api/v1/attendance/check-out` | Capster |
| GET | `/api/v1/attendance/mine` | login (data sendiri) |
| GET | `/api/v1/shops/:shopId/attendance` | Owner/Founder |
| POST | `/api/v1/attendance/:id/review` | Owner/Founder (`decision`, `reason`) |
| GET | `/api/v1/attendance/:id/evidence` | Owner/Founder (diaudit) |
| POST | `/api/v1/services` | Owner/Founder; Capster bila `allow_capster_record` |
| GET | `/api/v1/services/mine` | login (data sendiri) |
| GET | `/api/v1/shops/:shopId/services` | Owner/Founder |
| POST | `/api/v1/services/:id/void` | Owner/Founder (`reason`) |
| GET | `/api/v1/shops/:shopId/reports/daily?date=YYYY-MM-DD` | Owner/Founder |
| GET | `/api/v1/shops/:shopId/reports/weekly?date=YYYY-MM-DD` | Owner/Founder |
| GET | `/api/v1/shops` | login (terfilter) |
| PATCH | `/api/v1/shops/:shopId/settings` | Owner (allow_capster_record, retensi) / Founder (geofence, koordinat) |
| GET/POST | `/api/v1/shops/:shopId/members`, `/invitations` | Owner/Founder |
| PATCH | `/api/v1/members/:membershipId/status` | Owner/Founder |
| POST/GET | `/api/v1/admin/roles`, `/admin/users` | Founder |
| GET | `/api/v1/admin/audit` | Founder (global) / Owner (toko sendiri) |

## Data
D1: `shops`, `users`, `shop_memberships`, `user_roles`, `invitations`, `attendance`, `rate_cards`, `service_transactions`, `audit_logs`. Uang integer IDR; waktu UTC ISO, tampil Asia/Jakarta. Bukti selfie privat di R2 (key acak), akses hanya lewat API terotorisasi dan tercatat audit.

## Status & deployment
- **Deployed production**: belum. Target `https://barberops.pages.dev` — lihat `docs/10-execution/DEPLOYMENT-RUNBOOK.md`.
- Blocker: Cloudflare API token (Deploy panel), instance Clerk + secret, `database_id` D1 produksi, bucket R2, email Google asli.
- Status modul: `docs/10-execution/IMPLEMENTATION-STATUS.md`.

## Aturan bisnis & keputusan terbuka
- Tarif awal potong Rp13.000, capster Rp7.500, toko Rp5.500 (invariant `price = capster + shop`).
- Capster awal: Iqbal, Sofian. Founder (Gmail A) dan Capster pendiri (Gmail B) akun terpisah.
- Geofence **nonaktif** hingga koordinat/radius diverifikasi.
- Open decisions (lihat `docs/09-delivery/RISKS-OPEN-DECISIONS.md`): siapa boleh mencatat transaksi, retensi bukti, koordinat toko, ejaan nama toko.

## Batasan penting
Selfie + GPS adalah bukti pendukung, bukan verifikasi biometrik. Jangan simpan secret di repo/frontend. Rp0-first: tidak ada layanan berbayar tanpa persetujuan eksplisit.
