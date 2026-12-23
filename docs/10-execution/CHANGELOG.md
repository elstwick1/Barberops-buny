# Changelog — BarberOps

## [0.1.0] — 2026-12-23
### Ditambahkan
- Fondasi aplikasi Hono + Cloudflare Pages (Vite build → `dist/_worker.js`).
- Skema D1 `migrations/0001_initial_schema.sql`: shops, users, shop_memberships, user_roles, invitations, attendance, rate_cards, service_transactions, audit_logs (FK, index, unique idempotency, constraint split).
- Seed dev `seed.sql` (identitas palsu, toko Buny Barber Shop, tarif 13000/7500/5500).
- Library: split Rupiah (`money.ts`), waktu Asia/Jakarta (`time.ts`), Haversine/geofence (`geo.ts`), verifikasi Clerk JWT RS256 via JWKS (`clerk.ts`), otorisasi D1 (`auth.ts`), audit (`audit.ts`), validasi input + gambar (`validate.ts`), rate card (`rates.ts`).
- Middleware auth dengan mode dev (`ALLOW_DEV_AUTH`, `X-Dev-Clerk-User`) — hanya bila Clerk tidak dikonfigurasi.
- API v1: `/me`, `/me/permissions`, `/attendance/*` (check-in, check-out, mine, shop overview, review, evidence), `/services` (+ mine, shop ledger, void), `/reports/daily|weekly`, `/shops`, `/shops/:id/settings`, `/shops/:id/members`, `/shops/:id/invitations`, `/members/:id/status`, `/admin/roles`, `/admin/users`, `/admin/audit`, `/health`, `/public-config`.
- Frontend PWA vanilla JS (bahasa Indonesia, mobile-first): sign-in/Clerk, access pending, home capster, check-in kamera+GPS, catat layanan, komisi, dashboard owner, review kehadiran + bukti, transaksi + void, laporan, pengaturan/roster, konsol Founder (overview, users/roles, shops, audit), profil + privacy notice, logout.
- Automated tests (vitest, 30 test): split/invariant, batas waktu Asia/Jakarta, geofence, otorisasi peran, verifikasi JWT Clerk (valid/expired/tampered/issuer/azp/malformed).
- Dokumen eksekusi: IMPLEMENTATION-STATUS.md, DEPLOYMENT-RUNBOOK.md, OWNER-QUICK-START.md, CHANGELOG.md.
### Belum
- Deploy produksi, integrasi Clerk nyata, QA perangkat Android, job retensi bukti, geofence (koordinat belum diverifikasi).
