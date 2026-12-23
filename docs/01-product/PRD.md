# Product Requirements Document — BarberOps

Status: Proposed baseline. Platform: mobile-first web app / installable PWA.

## 1. Problem & goals
Operasional toko perlu pencatatan kehadiran, jumlah potongan, pembagian pendapatan, dan laporan yang konsisten. Sistem harus berjalan melalui ponsel tanpa printer dan tanpa layanan berbayar sebagai prasyarat.

Goals:
1. Mencatat check-in/out capster beserta bukti pendukung.
2. Mencatat setiap layanan/potongan dan capster pelaksana.
3. Menghitung pembagian Rp7.500 untuk capster dan Rp5.500 untuk toko dari harga Rp13.000.
4. Menampilkan rekap harian dan mingguan.
5. Memisahkan akses Founder, Owner, dan Capster.
6. Menyimpan jejak audit untuk perubahan sensitif.

## 2. Non-goals MVP
Payroll bank transfer otomatis, POS/inventory lengkap, booking publik, CRM, loyalty, multi-cabang, payment gateway, pengenalan wajah biometrik, liveness vendor, dan AI/analytics eksternal.

## 3. Users & roles
- **Founder**: pengelolaan sistem global, konfigurasi, akses, audit. Akun Google A pendiri.
- **Owner**: operasional toko, capster, transaksi, koreksi yang diizinkan, laporan. Akun Google Bapak.
- **Capster**: absensi sendiri, riwayat dan komisi sendiri, mencatat layanan sesuai kebijakan.
- **Founder + Capster pendiri**: dua akun Google terpisah, Gmail A untuk Founder dan Gmail B untuk Capster.
- Capster awal: Iqbal dan Sofian.

Role tidak dipilih sendiri saat sign-up. Akun harus diundang/didaftarkan dan dipetakan secara administratif.

## 4. Business rules
| Rule | Value |
|---|---:|
| Harga per potong | Rp13.000 |
| Bagian capster | Rp7.500 |
| Bagian toko | Rp5.500 |
| Total alokasi | Rp13.000 |

- Setiap transaksi menyimpan snapshot harga dan pembagian saat transaksi dibuat.
- Satu transaksi layanan dihitung satu kali; cegah double-submit dengan idempotency key.
- Void/koreksi tidak menghapus histori. Simpan alasan, aktor, waktu, nilai sebelum/sesudah.
- Periode harian memakai zona waktu Asia/Jakarta.
- Rekap mingguan Senin–Minggu sebagai default sementara.
- Selfie/GPS adalah sinyal pendukung, bukan bukti identitas mutlak.

## 5. Functional requirements
### Authentication & access
- FR-01: Sign in melalui Clerk dengan Google OAuth.
- FR-02: Akun hanya aktif setelah undangan/approval.
- FR-03: Backend memverifikasi token/sesi dan role pada setiap endpoint.
- FR-04: Satu identitas boleh punya beberapa role; akun Founder/Capster pendiri dapat terpisah.
- FR-05: Owner dibatasi pada toko yang ditugaskan; Founder memiliki cakupan global.

### Attendance
- FR-10: Capster dapat check-in dan check-out.
- FR-11: Aplikasi meminta izin kamera dan lokasi secara transparan.
- FR-12: Foto diambil dari kamera saat absensi, bukan upload galeri pada alur standar.
- FR-13: Catat timestamp server, koordinat, akurasi GPS, dan status validasi.
- FR-14: Jika izin/akurasi GPS gagal, tampilkan alasan dan alur review Owner.
- FR-15: Owner dapat meninjau/mengoreksi status dengan alasan dan audit trail.

### Services & revenue
- FR-20: Pengguna berwenang mencatat layanan selesai.
- FR-21: Simpan capster, waktu, harga, bagian capster, bagian toko, status, pencatat.
- FR-22: Cegah transaksi ganda dengan idempotency key.
- FR-23: Owner melihat rekap harian/mingguan per capster dan toko.
- FR-24: Capster hanya melihat transaksi/komisi miliknya.

### Administration
- FR-30: Owner mengelola roster capster dan status aktif.
- FR-31: Founder mengelola role dan konfigurasi global.
- FR-32: Perubahan tarif, role, transaksi, dan absensi tercatat di audit log.

## 6. Non-functional requirements
Mobile-first; low-bandwidth tolerant; HTTPS; backend authorization; data minimization; private photo storage; access logging; retention policy; versioned migrations; no secrets in source/client; cost-aware.

## 7. MVP acceptance criteria
- Undangan Google login dapat diberikan per role.
- Permission tests untuk Founder, Owner, Capster lulus.
- Check-in/out menyimpan timestamp server dan status bukti.
- Selfie tersimpan privat dan hanya diakses pihak berwenang.
- Transaksi Rp13.000 membukukan Rp7.500 + Rp5.500.
- Daily/weekly totals cocok dengan transaksi sumber.
- Koreksi menyimpan alasan dan audit event.
- Capster tidak dapat membaca data capster lain.
- Tidak ada provider berbayar sebagai prasyarat alur inti.

## 8. Success metrics
100% transaksi tercatat memiliki capster dan alokasi seimbang; rekonsiliasi total = bagian capster + toko; absensi punya status jelas; tidak ada akses lintas-role tak sah; Owner dapat menutup rekap harian dari ponsel.

## 9. Open decisions
Ejaan resmi toko (Bini/Buni/Buny), koordinat/radius geofence, perangkat capster pribadi atau bersama, jam operasional/toleransi, siapa yang boleh membuat transaksi, masa simpan selfie/GPS.
