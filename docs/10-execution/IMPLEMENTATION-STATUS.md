# Implementation Status — BarberOps

Last updated: 2026-12-23
Legend: **Proposed** (rancangan), **Implemented** (ada di kode, belum diuji menyeluruh), **Verified** (diuji dengan bukti).

## Ringkasan stack
- Hono + Vite (`@hono/vite-build/cloudflare-pages`) → Cloudflare Pages (`dist/_worker.js`).
- D1 (binding `DB`), R2 privat (binding `EVIDENCE`).
- Clerk Google OAuth (verifikasi JWT RS256 via JWKS, server-side).
- Frontend: PWA vanilla JS (hash routing), CSS mobile-first, bahasa Indonesia.

## Status per modul

| Modul | Status | Bukti |
|---|---|---|
| Skema D1 (shops, users, shop_memberships, user_roles, invitations, attendance, rate_cards, service_transactions, audit_logs) | Verified | `migrations/0001_initial_schema.sql`, migrasi lokal sukses (24 perintah) |
| Seed dev (identitas palsu) | Verified | `seed.sql` (shop-buny-001, 6 user dev, rate haircut 13000/7500/5500) |
| Auth middleware Clerk JWT (signature, exp, iss, azp) | Verified | `tests/clerk.test.ts` (8 test lulus) + kode `src/lib/clerk.ts` |
| Dev auth (`ALLOW_DEV_AUTH=true` + `X-Dev-Clerk-User`) | Verified | smoke test lokal, hanya aktif jika Clerk tidak dikonfigurasi |
| Resolusi user/role/shop dari D1 | Verified | `src/lib/auth.ts`, `tests/authz.test.ts` (5 test) |
| Access pending / deactivated ditolak | Verified | smoke test: `user_dev_pending` → 403 `ACCESS_PENDING` |
| Attendance check-in (selfie data-URL, GPS, idempotency, R2 privat) | Verified | smoke test lokal: 201 accepted, replay idempotent, duplicate → 409 |
| Attendance check-out state machine | Verified | smoke test: check-out OK, kedua kali → 409 `NO_ACTIVE_SHIFT` |
| Attendance review + audit + evidence access ber-audit | Verified | smoke test: `attendance.review`, `attendance.evidence.view` tercatat; capster ditolak 403 |
| Service ledger + split server-side + snapshot tarif | Verified | 10 potong → 130000 = 75000 + 55000; `tests/money.test.ts` (7 test) |
| Idempotency layanan | Verified | `UNIQUE(shop_id, idempotency_key)` + replay |
| Void dengan alasan + audit, dikecualikan dari laporan | Verified | smoke test: laporan kembali 0 setelah void |
| Laporan harian/mingguan (Asia/Jakarta, Senin–Minggu, rekonsiliasi) | Verified | `tests/time.test.ts` (4 test) + smoke test `reconciled:true` |
| Roster / members, undangan, status member, role grant/revoke (Founder) | Implemented | `src/routes/admin.ts`; UI founder belum diuji end-to-end dengan Clerk |
| Pengaturan toko (allow_capster_record, retensi, geofence tetap OFF) | Implemented | `PATCH /shops/:shopId/settings` |
| Frontend role-aware (Capster/Owner/Founder) + kamera + GPS | Implemented | `public/static/app.js`, `style.css`; build sukses; butuh QA perangkat nyata |
| Privacy notice di layar Profil | Implemented | `profileScreen()` |
| Geofence | Proposed (nonaktif) | koordinat & radius belum diverifikasi |
| Retensi/penghapusan bukti otomatis | Proposed | kolom `evidence_retention_days` ada; job belum ada |
| QR, Turnstile, monitoring | Not needed now | — |

## Yang belum ada / belum terverifikasi
- Login Google melalui Clerk: butuh `CLERK_PUBLISHABLE_KEY`, `CLERK_ISSUER`, `CLERK_AUTHORIZED_PARTY` (secret) dan instance Clerk milik pengguna. Belum diuji nyata.
- Deployment produksi ke `barberops.pages.dev`: belum dilakukan (tidak ada Cloudflare API token, tidak ada database_id D1 produksi, belum ada bucket R2).
- QA manual Android Chrome 360px, uji kamera/GPS nyata di toko.
- MFA/passkey: fitur akun Clerk, bukan kode aplikasi.
- Job retensi bukti & pembersihan R2 otomatis.
