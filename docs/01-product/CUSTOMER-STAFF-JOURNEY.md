# Customer & Staff Journey

MVP berfokus pada operasional internal. Booking publik, loyalty, dan marketing bukan bagian MVP.

## Capster journey
1. Menerima undangan Owner/Founder.
2. Login Google dan memeriksa email serta role aktif.
3. Menekan Check-in.
4. Membaca tujuan permintaan kamera/lokasi dan memberi izin.
5. Mengambil selfie langsung dari kamera; aplikasi mengirim koordinat, akurasi, dan waktu.
6. Menerima status accepted / needs review / failed.
7. Mencatat layanan setelah selesai jika role diizinkan.
8. Melihat jumlah potongan, komisi, histori sendiri.
9. Check-out dan melihat ringkasan shift.

## Owner journey
1. Login dengan akun Google Owner.
2. Memeriksa roster dan kehadiran hari ini.
3. Memantau transaksi dan pembagian.
4. Meninjau bukti absensi yang perlu review.
5. Melakukan koreksi dengan alasan tertulis.
6. Menutup rekap harian dan memeriksa selisih.
7. Melihat ringkasan mingguan.

## Founder journey
1. Login dengan akun Founder khusus (Gmail A).
2. Mengelola konfigurasi, role, dan integrasi.
3. Memantau audit/security events.
4. Tidak memakai akun Founder untuk aktivitas Capster harian; akun Capster pendiri terpisah (Gmail B).

## Customer journey — in-store
1. Pelanggan datang dan memilih layanan/capster secara langsung.
2. Capster menyelesaikan potongan.
3. Transaksi internal dicatat satu kali.
4. Pembayaran berlangsung manual/cash di luar cakupan pemrosesan aplikasi.
5. Owner merekonsiliasi jumlah layanan dengan uang kas.

## Failure journeys
- Kamera ditolak: tampilkan instruksi izin; jangan klaim selfie terverifikasi.
- GPS ditolak/akurasi buruk: needs review atau coba ulang.
- Internet putus: tampilkan belum terkirim; jangan mengarang timestamp. Offline queue ditunda sampai conflict policy siap.
- Double tap/retry: idempotency key mencegah transaksi ganda.
- Akun salah: tampilkan email aktif dengan jelas dan sediakan logout.
