# Deployment Runbook — BarberOps (Cloudflare Pages)

> Deployment produksi TIDAK dilakukan sebelum owner menyetujui dan kredensial tersedia.
> Semua perintah dijalankan dari `/home/user/webapp`.

## 0. Prasyarat (butuh aksi pengguna)
1. **Cloudflare API token** (izinkan *Cloudflare Pages: Edit*, *D1: Edit*, *R2: Edit*) dimasukkan lewat tab **Deploy** di UI proyek, lalu jalankan `setup_cloudflare_api_key`.
2. **Akun Clerk** (free tier) dengan Google OAuth aktif. Dari dashboard Clerk ambil:
   - `CLERK_PUBLISHABLE_KEY` (`pk_test_…` / `pk_live_…`) — bukan rahasia, boleh ada di env Pages.
   - `CLERK_SECRET_KEY` — rahasia (`wrangler pages secret put`).
   - `CLERK_ISSUER` (mis. `https://xxx.clerk.accounts.dev`) atau biarkan dideteksi dari publishable key.
   - `CLERK_AUTHORIZED_PARTY` = origin situs, mis. `https://barberops.pages.dev`.
3. **Email Google asli** tiap orang (Founder A, Capster pendiri B, Owner, Iqbal, Sofian) — jangan di-commit; dimasukkan via flow admin setelah login pertama.

## 1. Verifikasi auth yang tersambung
```bash
npx wrangler whoami
```

## 2. Buat resource Cloudflare (sekali saja)
```bash
npx wrangler pages project create barberops --production-branch main --compatibility-date 2026-12-23
npx wrangler d1 create barberops-production        # salin database_id ke wrangler.jsonc
npx wrangler r2 bucket create barberops-evidence   # privat, jangan aktifkan public access
```
Ganti `database_id` placeholder di `wrangler.jsonc` dengan nilai dari `d1 create`.

## 3. Migrasi + data awal produksi
```bash
# Backup D1 dulu bila sudah ada data!
npx wrangler d1 migrations apply barberops-production --remote
```
**Jangan jalankan `seed.sql` di produksi** (berisi identitas palsu). Untuk produksi, buat toko + rate card + role Founder secara manual:
```bash
npx wrangler d1 execute barberops-production --remote --command="
INSERT INTO shops (id,name,timezone,geofence_enabled,allow_capster_record,evidence_retention_days,status,created_at,updated_at)
VALUES ('shop-buny-001','Buny Barber Shop','Asia/Jakarta',0,0,30,'active',datetime('now'),datetime('now'));
INSERT INTO rate_cards (id,shop_id,service_type,unit_price_idr,capster_share_idr,shop_share_idr,effective_from,created_at)
VALUES ('rate-haircut-001','shop-buny-001','haircut',13000,7500,5500,'2026-01-01T00:00:00.000Z',datetime('now'));
"
```
Lalu setelah Founder login pertama kali (butuh insert user dengan email asli), grant role Founder via `POST /api/v1/admin/roles` (atau insert manual `user_roles` role founder). Lihat `OWNER-QUICK-START.md`.

## 4. Secrets produksi
```bash
echo "pk_live_xxx" | npx wrangler pages secret put CLERK_PUBLISHABLE_KEY --project-name barberops
echo "sk_live_xxx" | npx wrangler pages secret put CLERK_SECRET_KEY --project-name barberops
echo "https://xxx.clerk.accounts.dev" | npx wrangler pages secret put CLERK_ISSUER --project-name barberops
echo "https://barberops.pages.dev" | npx wrangler pages secret put CLERK_AUTHORIZED_PARTY --project-name barberops
```
**Jangan** set `ALLOW_DEV_AUTH` di produksi.

## 5. Build & deploy
```bash
npm run build
npx wrangler pages deploy dist --project-name barberops --branch main
```
Target URL: `https://barberops.pages.dev`. (Nama proyek sudah dipilih oleh pengguna; jika sudah dipakai akun lain, suffix `-2`, dst.)

## 6. Verifikasi pasca-deploy
```bash
curl https://barberops.pages.dev/api/v1/health
curl https://barberops.pages.dev/api/v1/public-config
```
`public-config` harus menampilkan `clerkPublishableKey` terisi dan `devAuth:false`.

## 7. Rollback
```bash
npx wrangler pages deployment list --project-name barberops
npx wrangler pages deployment rollback <deployment-id> --project-name barberops
```
Backup D1 sebelum migrasi: `npx wrangler d1 export barberops-production --remote --output backup.sql`.
