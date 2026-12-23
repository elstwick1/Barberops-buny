# BarberOps

**Barbershop Operations System** — sistem operasional internal untuk absensi capster, pencatatan layanan, pembagian hasil, dan laporan toko.

> Project foundation. Dokumen ini menetapkan kebutuhan dan rancangan; bukan klaim bahwa fitur aplikasi sudah diimplementasikan atau provider sudah terhubung.

## Tujuan
Operasional harian melalui ponsel: check-in/out, bukti kehadiran, pencatatan potongan, komisi, dan laporan yang dapat diaudit.

## Aturan bisnis awal
- Harga potong: **Rp13.000**.
- Bagian capster: **Rp7.500** per potong.
- Bagian toko/pemilik: **Rp5.500** per potong.
- Capster awal: Iqbal dan Sofian.
- Role: Founder, Owner, Capster. Satu orang boleh memiliki lebih dari satu role.
- Akun Founder dan akun Capster milik pendiri dipisah menjadi dua akun Google.
- Owner dan setiap capster memakai akun Google masing-masing.
- Tanpa printer; alur dirancang untuk ponsel.
- Lokasi toko: [Google Maps reference](https://maps.app.goo.gl/JPRiN5kXs9KsNTLB6). Koordinat harus diverifikasi sebelum geofence diaktifkan.

## Dokumen proyek
Lihat [docs/README.md](docs/README.md) untuk indeks dokumentasi dan urutan membaca.

## Prinsip teknologi
- Cloudflare Workers + D1 + R2 sebagai fondasi backend/data.
- Clerk untuk autentikasi Google dan sesi.
- Browser/device APIs untuk GPS, kamera, dan Web Crypto.
- QR lokal hanya bila alur operasional membutuhkannya.
- Rp0-first; tidak ada langganan, API berbayar, domain, atau kredit berbayar tanpa persetujuan eksplisit.

## Status
- [x] Repository dibuat dan baseline dokumentasi disiapkan.
- [ ] Validasi nama toko dan koordinat geofence.
- [ ] Konfirmasi email untuk Founder, Capster pendiri, Owner, dan capster.
- [ ] Implementasi MVP.
- [ ] Uji operasional di toko.

## Batasan penting
Selfie + GPS + waktu adalah bukti pendukung, bukan verifikasi biometrik atau jaminan identitas mutlak. Data foto dan lokasi harus dilindungi, akses dibatasi, dan masa retensi ditetapkan. Jangan menyimpan secret/API key di frontend atau repository.

## Mulai membaca
1. [PRD](docs/01-product/PRD.md)
2. [System Architecture](docs/02-architecture/SYSTEM-ARCHITECTURE.md)
3. [Data Model](docs/03-data/DATA-MODEL.md)
4. [Security & Privacy](docs/08-security/SECURITY-PRIVACY.md)
5. [Roadmap](docs/09-delivery/ROADMAP.md)
