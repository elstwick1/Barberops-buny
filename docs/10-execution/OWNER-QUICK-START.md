# Panduan Cepat Owner — Buny Barber Shop

## 1. Masuk
- Buka alamat BarberOps di Chrome ponsel (HTTPS).
- Tekan **Masuk dengan Google** → pilih akun Google milik Owner.
- **Periksa email di pojok kanan atas** — pastikan itu akun Anda, bukan akun lain.

## 2. Hari kerja normal
1. **Dashboard** — lihat omzet hari ini, jumlah potong, bagian capster, bagian toko, dan jumlah absensi yang perlu review.
2. **Kehadiran** — tinjau absensi capster. Inilah satu-satunya tempat melihat selfie (tercatat di audit). Tombol *Terima* / *Tandai review* butuh alasan.
3. **Transaksi** — pilih capster, isi jumlah potong, simpan. Sistem menghitung sendiri:
   - 1 potong: Rp13.000 → capster Rp7.500 / toko Rp5.500
   - 10 potong: Rp130.000 → capster Rp75.000 / toko Rp55.000
   - Salah input? Tekan **Void** dan tulis alasan (histori tetap tersimpan).
4. **Laporan** — harian (per tanggal) dan mingguan (Senin–Minggu), zona Asia/Jakarta. Pastikan badge **Rekonsiliasi cocok** muncul.
5. **Toko** — aktifkan *Izinkan capster mencatat* bila Anda ingin capster mencatat potongannya sendiri. Atur retensi bukti foto.

## 3. Menambah capster
- Buka **Pengaturan toko → Roster** (atau minta Founder meng-grant role).
- Masukkan email Google capster, peran `capster`, lalu simpan. Akun capster baru aktif setelah login dengan akun Google tersebut.
- Founder yang membagikan role Owner/Founder; Owner tidak dapat memberi role Founder.

## 4. Aturan penting
- Jangan menghapus transaksi — gunakan **Void** dengan alasan.
- Geofence **belum aktif** sampai koordinat & radius toko diverifikasi di lapangan.
- Selfie + GPS adalah bukti pendukung, bukan verifikasi biometrik.
- Jangan bagikan screenshot berisi email/selfie/koordinat/komisi.
- Jika ponsel hilang: minta Founder mencabut sesi/role di Clerk.

## 5. Jika ada masalah
- **"Akses menunggu persetujuan"** → email Anda belum diundang. Hubungi Founder.
- **Kamera/lokasi ditolak** → izinkan di pengaturan situs Chrome, lalu ulangi. Absensi tanpa GPS masuk *needs review*.
- **Tidak ada internet** → data tidak terkirim; jangan ulangi berkali-kali, coba lagi setelah sinyal ada (idempotency mencegah duplikat).
