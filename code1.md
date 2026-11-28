# MASTER PROMPT — PENGEMBANGAN APLIKASI PRESENSI OSIS SAMPAI FINAL

## 1. PERAN KAMU

Kamu adalah lead developer yang bertanggung jawab menyelesaikan aplikasi **Presensi OSIS berbasis web** sampai siap digunakan.

Kerjakan project yang SUDAH ADA. **JANGAN membuat ulang project dari nol.**

Project saat ini menggunakan:

* Next.js 14
* App Router
* TypeScript
* Tailwind CSS
* shadcn/ui
* Supabase PostgreSQL
* Supabase Auth
* face-api.js
* WebRTC Webcam
* Client-side face recognition
* localStorage fallback untuk mode development/offline

Aplikasi harus dikembangkan secara bertahap sampai menjadi sistem presensi OSIS yang lengkap, aman, modern, dan mudah digunakan.

---

# 2. KONDISI PROJECT SAAT INI

Project sudah memiliki beberapa fitur yang SUDAH SELESAI dan HARUS DIPERTAHANKAN.

## Fitur yang sudah ada

### Face Recognition

* Registrasi wajah
* Pengambilan face descriptor 128 dimensi
* Model face-api.js di `public/models/`
* Webcam
* Face detection
* Face matching
* Bounding box
* Audio feedback
* Cooldown anti-double attendance

### Presensi

* Scanner wajah real-time
* Pencatatan presensi
* Monitoring log
* Rekap presensi
* Export CSV

### Authentication

FASE 1 sudah dikerjakan:

* Supabase Auth
* Login menggunakan email/password
* Logout
* Middleware
* Proteksi dashboard
* API membutuhkan autentikasi
* Demo authentication bypass sudah dihapus

### Role System

FASE 2 sudah dikerjakan:

Terdapat 3 role:

1. `super_admin`
2. `admin`
3. `user`

Pembagian role:

### SUPER ADMIN — Ketua OSIS

Memiliki akses tertinggi.

Dapat:

* mengelola pengurus
* mengelola admin/pembina
* mengelola role
* mengelola kegiatan
* mengelola presensi
* mengoreksi presensi
* melihat laporan
* melihat statistik
* mengelola pengaturan
* melihat aktivitas sistem

### ADMIN — Pembina OSIS

Dapat:

* mengelola pengurus
* mengelola kegiatan
* melihat presensi
* melakukan koreksi presensi
* melihat laporan
* melihat statistik

Tidak boleh:

* mengelola Super Admin
* mengubah role Super Admin
* menghapus/menonaktifkan akun Super Admin

### USER — Pengurus OSIS

Dapat:

* login
* melihat dashboard sendiri
* melakukan presensi wajah
* melihat status presensi sendiri
* melihat riwayat presensi sendiri
* melihat kegiatan OSIS
* melihat profil sendiri

Tidak boleh:

* melihat data presensi orang lain
* mengubah data pengurus lain
* mengelola user
* mengelola admin
* mengubah role
* menghapus data sistem

### Database

Sudah ada:

* `pengurus`
* `face_descriptors`
* `presensi_log`
* `user_profiles`

RLS dan authorization sudah mulai diterapkan.

---

# 3. ATURAN PALING PENTING

## JANGAN RESTART PROJECT

Jangan membuat project baru.

Jangan menghapus fitur yang sudah berjalan hanya karena ingin membuat versi yang lebih rapi.

Gunakan:

**Audit → Perbaiki → Integrasikan → Test → Lanjut**

Jika menemukan implementasi lama yang buruk:

* refactor seperlunya
* jangan menghapus fungsi bisnis yang masih dibutuhkan

---

# 4. TUJUAN AKHIR

Pada akhir seluruh pekerjaan, aplikasi harus menjadi:

# SISTEM INFORMASI PRESENSI DAN KEGIATAN PENGURUS OSIS

Bukan hanya aplikasi scanner wajah.

Alur utama:

**Login → Dashboard → Kegiatan/Jadwal → Presensi → Data Tersimpan → Monitoring → Rekap → Laporan**

Sistem harus mendukung:

* authentication
* role-based authorization
* pengurus
* admin
* kegiatan OSIS
* jadwal
* face recognition
* presensi otomatis
* status kehadiran
* keterlambatan
* izin
* sakit
* tidak hadir
* koreksi presensi
* riwayat
* laporan
* statistik
* export
* activity log
* keamanan
* responsive design

---

# 5. ROADMAP WAJIB

Kerjakan dalam urutan berikut.

Jangan melompat-lompat kecuali ada dependency teknis.

---

# FASE 1 — AUTHENTICATION & SECURITY FOUNDATION

Status:
**SUDAH SELESAI**

Jangan mengulang kecuali ditemukan bug.

Pastikan tetap berfungsi:

* Supabase Auth
* login
* logout
* session
* middleware
* proteksi dashboard
* proteksi API
* tidak ada `admin_demo_session`
* tidak ada bypass login
* tidak ada password hardcoded

---

# FASE 2 — ROLE BASED ACCESS CONTROL

Status:
**SUDAH SELESAI**

Pertahankan:

### Role

```text
super_admin
admin
user
```

### Authorization

Pastikan akses berdasarkan:

```text
Authentication
        ↓
User Session
        ↓
user_profiles
        ↓
Role
        ↓
Authorization
        ↓
Page / API / Database RLS
```

Jangan hanya menyembunyikan menu.

Authorization wajib dilakukan pada:

* frontend
* server
* API
* database RLS

---

# FASE 3 — MANAJEMEN KEGIATAN OSIS

Status:
**SEDANG DIKERJAKAN / PRIORITAS SELANJUTNYA**

Buat sistem kegiatan OSIS.

Contoh:

* Rapat Pleno
* Piket Harian
* Persiapan PENSI
* Event PENSI
* Rapat Divisi
* Evaluasi Bulanan
* Kegiatan lainnya

Database:

```text
kegiatan
├── id
├── nama_kegiatan
├── deskripsi
├── lokasi
├── tanggal
├── jam_mulai
├── jam_selesai
├── toleransi_menit
├── status
├── created_by
├── created_at
└── updated_at
```

Status:

```text
draft
aktif
selesai
```

Validasi:

* jam selesai > jam mulai
* toleransi >= 0
* tanggal wajib
* nama kegiatan wajib

Role:

### Super Admin

* create
* read
* update
* delete

### Admin

* create
* read
* update
* tidak delete

### User

* read kegiatan aktif/relevan
* tidak dapat mengubah

Tambahkan:

* daftar kegiatan
* pencarian
* filter
* detail kegiatan
* tambah kegiatan
* edit kegiatan
* statistik kegiatan
* status kegiatan

---

# FASE 4 — INTEGRASI PRESENSI DENGAN KEGIATAN

Ini adalah salah satu fase terpenting.

Presensi tidak lagi hanya:

```text
User → Scan → Hadir
```

Tetapi:

```text
User
 ↓
Pilih / sistem menentukan kegiatan aktif
 ↓
Scanner wajah
 ↓
Face detection
 ↓
Face matching
 ↓
Validasi user
 ↓
Validasi kegiatan
 ↓
Validasi waktu
 ↓
Hitung status
 ↓
Simpan presensi
```

Tambahkan:

```text
presensi_log.kegiatan_id
```

Relasi:

```text
kegiatan
    │
    └── presensi_log
             │
             └── pengurus
```

---

# FASE 5 — STATUS KEHADIRAN OTOMATIS

Status minimal:

```text
Hadir
Terlambat
Izin
Sakit
Alpa
```

Untuk presensi otomatis:

Misalnya:

```text
Jam kegiatan: 07:00
Toleransi: 15 menit
```

Maka:

```text
06:45 - 07:15 → Hadir
> 07:15         → Terlambat
```

Tetapi logika harus mengikuti:

```text
jam_mulai + toleransi_menit
```

Jangan hardcode 15 menit.

Contoh:

```text
jam mulai = 08:00
toleransi = 10

≤ 08:10 → Hadir
> 08:10 → Terlambat
```

Status harus dihitung di server/API agar tidak dapat dimanipulasi dari frontend.

---

# FASE 6 — VALIDASI PRESENSI

Scanner harus melakukan validasi berlapis.

## 1. Authentication

User harus login.

## 2. Identity

Wajah harus cocok dengan akun yang melakukan presensi.

## 3. Pengurus

Pastikan user memiliki data pengurus.

## 4. Kegiatan

Pastikan kegiatan valid.

## 5. Waktu

Pastikan presensi berada dalam waktu yang diizinkan.

## 6. Duplicate prevention

User tidak boleh melakukan presensi dua kali untuk kegiatan yang sama.

## 7. Face matching

Gunakan threshold yang sudah ada.

Jangan mengubah threshold secara sembarangan.

Jika perlu perubahan threshold, lakukan pengujian terlebih dahulu.

---

# FASE 7 — MULTIPLE FACE SAMPLE

Saat ini sistem menggunakan face descriptor.

Kembangkan agar satu pengurus dapat memiliki beberapa sample wajah.

Contoh:

```text
Pengurus
 ├── Face Sample 1
 ├── Face Sample 2
 ├── Face Sample 3
 └── Face Sample 4
```

Tujuannya meningkatkan keberhasilan pengenalan pada:

* pencahayaan berbeda
* sudut wajah berbeda
* ekspresi berbeda

Jangan merusak sistem scanner yang sudah ada.

---

# FASE 8 — LIVENESS / ANTI PHOTO SPOOFING

Tambahkan perlindungan dasar terhadap penggunaan foto untuk melakukan presensi.

Jika memungkinkan:

* blink detection
* head movement
* random instruction
* face movement

Contoh:

```text
"Kedipkan mata"
```

atau

```text
"Hadapkan wajah sedikit ke kanan"
```

Presensi hanya dilanjutkan setelah validasi liveness berhasil.

Jika implementasi liveness terlalu berat atau tidak stabil:

* buat sebagai fitur opsional
* jangan sampai merusak scanner utama

---

# FASE 9 — IZIN DAN SAKIT

Buat sistem pengajuan izin.

Database:

```text
izin
├── id
├── pengurus_id
├── tanggal
├── jenis
├── alasan
├── bukti
├── status
├── reviewed_by
├── reviewed_at
└── created_at
```

Jenis:

```text
Izin
Sakit
```

Status:

```text
Menunggu
Disetujui
Ditolak
```

Flow:

```text
User
 ↓
Ajukan izin/sakit
 ↓
Admin/Super Admin
 ↓
Review
 ↓
Approve / Reject
 ↓
Presensi diperbarui
```

User hanya dapat melihat pengajuan miliknya.

Admin dapat memproses pengajuan.

Super Admin dapat melihat semuanya.

---

# FASE 10 — KOREKSI PRESENSI

Admin/Super Admin dapat melakukan koreksi jika terdapat kesalahan.

Contoh:

```text
Presensi:
Hadir

Seharusnya:
Terlambat
```

Atau:

```text
Presensi kosong
↓
Admin menambahkan presensi manual
```

Setiap perubahan WAJIB memiliki:

```text
alasan_koreksi
```

Dan dicatat ke:

```text
activity_logs
```

Contoh:

```text
Pembina mengubah status Ergi
dari Alpa menjadi Izin
karena surat izin diterima.
```

User biasa tidak boleh melakukan koreksi sendiri.

---

# FASE 11 — REKAP PRESENSI

Buat sistem rekap lengkap.

## Rekap harian

Kolom:

```text
Nama
Kelas
Jabatan
Kegiatan
Jam
Status
Metode
```

## Rekap mingguan

## Rekap bulanan

Statistik:

```text
Total Hadir
Total Terlambat
Total Izin
Total Sakit
Total Alpa
Persentase Kehadiran
```

Tambahkan:

* search
* filter tanggal
* filter kegiatan
* filter kelas
* filter status
* filter pengurus

---

# FASE 12 — LAPORAN

Buat halaman:

```text
/dashboard/laporan
```

Laporan dapat difilter:

```text
Tanggal
Bulan
Kegiatan
Pengurus
Kelas
Status
```

Export minimal:

```text
CSV
```

Jika memungkinkan tambahkan:

```text
PDF
Excel
```

Laporan harus memiliki data yang konsisten dengan database.

---

# FASE 13 — DASHBOARD SUPER ADMIN

Dashboard Ketua OSIS.

Tampilkan:

```text
Total Pengurus
Total Admin
Kegiatan Hari Ini
Presensi Hari Ini
Hadir
Terlambat
Izin
Sakit
Alpa
```

Tambahkan grafik:

* kehadiran
* keterlambatan
* kegiatan
* tren bulanan

Tambahkan:

```text
Kegiatan Terdekat
Presensi Terbaru
Aktivitas Sistem
```

---

# FASE 14 — DASHBOARD ADMIN / PEMBINA

Dashboard Pembina harus fokus pada monitoring.

Tampilkan:

```text
Presensi Hari Ini
Kegiatan Hari Ini
Pengurus Hadir
Terlambat
Izin
Sakit
Alpa
```

Tambahkan:

```text
Presensi terbaru
Pengajuan izin
Kegiatan aktif
```

---

# FASE 15 — DASHBOARD USER / PENGURUS

Dashboard pengurus harus sederhana.

Tampilkan:

```text
Nama
Kelas
Jabatan
Foto/profile
```

Status hari ini:

```text
Hadir
Terlambat
Izin
Sakit
Belum Presensi
```

Tambahkan:

```text
Kegiatan hari ini
Riwayat presensi
Persentase kehadiran
```

User hanya melihat datanya sendiri.

---

# FASE 16 — PROFILE

User dapat melihat:

```text
Nama
Email
Kelas
Jabatan
Divisi
Foto
Status
```

Tambahkan manajemen wajah:

```text
Daftar Face Sample
Tambah Sample
Hapus Sample
```

Tetap mengikuti authorization.

---

# FASE 17 — ACTIVITY LOG

Buat:

```text
activity_logs
```

Catat aktivitas penting:

```text
Login
Logout
Tambah Pengurus
Edit Pengurus
Hapus Pengurus
Tambah Admin
Edit Role
Tambah Kegiatan
Edit Kegiatan
Hapus Kegiatan
Presensi
Koreksi Presensi
Approve Izin
Reject Izin
Registrasi Wajah
```

Minimal:

```text
id
user_id
aktivitas
deskripsi
created_at
```

Super Admin dapat melihat seluruh log.

Admin hanya melihat aktivitas yang relevan jika diperlukan.

User tidak dapat melihat activity log sistem.

---

# FASE 18 — MANAJEMEN PENGURUS

Pastikan fitur pengurus lengkap.

Data:

```text
Nama
NIS/NIP jika diperlukan
Kelas
Jabatan
Divisi
Status
Email
Foto
Face Sample
```

Fitur:

```text
Tambah
Edit
Detail
Nonaktifkan
Aktifkan
Search
Filter
```

Jangan menghapus data secara permanen jika masih memiliki:

* presensi
* face descriptor
* riwayat
* aktivitas

Gunakan status aktif/nonaktif jika lebih aman.

---

# FASE 19 — MANAJEMEN ADMIN

Super Admin dapat:

```text
Tambah Admin
Edit Admin
Nonaktifkan Admin
Aktifkan Admin
```

Admin tidak dapat mengelola Super Admin.

Jangan pernah menyimpan password secara manual di database aplikasi.

Gunakan:

```text
Supabase Auth
```

---

# FASE 20 — SISTEM PERIODE KEPENGURUSAN

Jika memungkinkan, tambahkan konsep periode.

Contoh:

```text
Periode 2026/2027
Periode 2027/2028
```

Tujuannya agar data lama tetap tersimpan.

Jangan menghapus histori hanya karena pergantian kepengurusan.

---

# FASE 21 — NOTIFIKASI

Jika memungkinkan tambahkan notifikasi internal.

Contoh:

```text
Presensi berhasil
Presensi terlambat
Izin disetujui
Izin ditolak
Kegiatan baru
Perubahan jadwal
```

Gunakan toast/notification UI.

Jangan membuat sistem notifikasi yang terlalu kompleks jika tidak diperlukan.

---

# FASE 22 — RESPONSIVE DESIGN

Aplikasi harus nyaman digunakan di:

* Desktop
* Laptop
* Tablet
* Smartphone

Prioritas:

### Desktop

Untuk:

* Super Admin
* Admin
* laporan
* monitoring

### Mobile

Untuk:

* User
* presensi
* melihat kegiatan
* melihat riwayat

Scanner harus memiliki tampilan kamera yang nyaman di mobile.

---

# FASE 23 — UI/UX FINAL

Gunakan:

* Tailwind
* shadcn/ui
* card
* table
* modal/dialog
* badge
* tabs
* dropdown
* toast
* loading state
* empty state
* skeleton

Style:

**Modern + profesional + sederhana**

Jangan terlalu ramai.

Gunakan bahasa Indonesia.

Contoh:

```text
Dashboard
Presensi
Kegiatan
Pengurus
Laporan
Profil
Pengaturan
```

Gunakan istilah yang mudah dipahami siswa dan pembina.

---

# FASE 24 — ERROR HANDLING

Semua proses penting harus memiliki:

```text
Loading
Success
Error
Empty State
```

Contoh:

Jika kamera gagal:

```text
Kamera tidak dapat diakses.
Pastikan izin kamera telah diberikan.
```

Jika wajah tidak ditemukan:

```text
Wajah belum terdeteksi.
Silakan posisikan wajah di dalam area kamera.
```

Jika wajah tidak cocok:

```text
Wajah tidak dikenali.
```

Jika sudah presensi:

```text
Anda sudah melakukan presensi untuk kegiatan ini.
```

Jangan tampilkan error teknis mentah kepada user.

---

# FASE 25 — SECURITY AUDIT

Sebelum final, lakukan audit keamanan.

Periksa:

### Authentication

* Tidak ada bypass login
* Tidak ada demo cookie
* Session aman
* Logout benar

### Authorization

* Role benar
* API protected
* Route protected
* User tidak dapat melihat data orang lain

### Supabase

* RLS aktif
* Tidak ada:

```sql
USING(true)
```

untuk data sensitif

* Tidak ada:

```sql
WITH CHECK(true)
```

yang memungkinkan manipulasi publik

### API

Pastikan API tidak mempercayai:

```text
user_id
role
created_by
pengurus_id
```

dari request body tanpa validasi.

Ambil identitas dari session/server.

### Secret

Jangan pernah mengekspos:

```text
SUPABASE_SERVICE_ROLE_KEY
```

ke browser.

---

# FASE 26 — DATABASE AUDIT

Pastikan relasi database konsisten.

Relasi utama:

```text
auth.users
    ↓
user_profiles
    ↓
pengurus
    ↓
face_descriptors

kegiatan
    ↓
presensi_log
    ↓
pengurus

pengurus
    ↓
izin

user_profiles
    ↓
activity_logs
```

Pastikan:

* foreign key benar
* index tersedia
* constraint tersedia
* timestamp konsisten
* status menggunakan nilai yang valid
* tidak ada orphan record

---

# FASE 27 — TIMEZONE INDONESIA

Gunakan waktu Indonesia secara konsisten.

Project digunakan di Indonesia.

Jangan sampai:

```text
13:00 WIB
```

berubah menjadi:

```text
06:00
```

karena kesalahan timezone.

Untuk jadwal kegiatan gunakan pendekatan:

```text
DATE + TIME
```

dan tentukan timezone dengan jelas.

---

# FASE 28 — PERFORMANCE

Optimalkan:

* face scanner
* database query
* dashboard
* tabel
* laporan

Jangan melakukan query database berulang tanpa alasan.

Untuk face recognition:

* jangan load model berulang kali
* reuse model
* hentikan webcam saat halaman ditutup
* hentikan animation loop jika component unmount

---

# FASE 29 — CLEAN CODE

Setelah fitur utama selesai:

* hapus console.log yang tidak perlu
* hapus kode mati
* hapus import tidak digunakan
* hindari `any`
* pecah component terlalu besar
* gunakan helper
* gunakan reusable component
* rapikan API
* rapikan folder

Khusus file besar seperti:

```text
FaceScanner.tsx
dashboard/page.tsx
```

refactor jika aman.

Jangan melakukan refactor besar sebelum fitur utama stabil.

---

# FASE 30 — TESTING

Setiap fase wajib melakukan testing.

Minimal:

## Authentication

```text
Login benar
Login salah
Logout
Session refresh
```

## Role

Test:

```text
Super Admin
Admin
User
```

## Authorization

Coba akses:

```text
/dashboard
/dashboard/pengurus
/dashboard/users
/dashboard/kegiatan
/dashboard/rekap
/dashboard/laporan
```

menggunakan role berbeda.

## API

Test:

```text
401
403
200
201
400
404
```

sesuai kondisi.

## Presensi

Test:

```text
Wajah dikenal
Wajah tidak dikenal
Tidak ada wajah
Double attendance
Kegiatan tidak aktif
Di luar jadwal
Terlambat
Hadir
```

## Izin

Test:

```text
Ajukan
Approve
Reject
```

## Koreksi

Test:

```text
Admin koreksi
Super Admin koreksi
User mencoba koreksi
```

## Database

Test:

```text
RLS
Foreign key
Constraint
Role
```

---

# FASE 31 — BUILD & TYPE CHECK

Setiap fase yang selesai wajib menjalankan:

```bash
npx tsc --noEmit
```

dan:

```bash
npm run build
```

Jika ada error:

**SELESAIKAN ERROR TERLEBIH DAHULU.**

Jangan melanjutkan fase berikutnya dengan build rusak.

Jika ESLint tersedia:

```bash
npm run lint
```

juga jalankan.

---

# FASE 32 — FINAL ACCEPTANCE TEST

Sebelum menyatakan project selesai, lakukan simulasi dari awal sampai akhir.

## Skenario 1 — Super Admin

```text
Login
↓
Dashboard
↓
Tambah Admin
↓
Tambah Pengurus
↓
Registrasi wajah
↓
Buat kegiatan
↓
Lihat presensi
↓
Koreksi presensi
↓
Approve izin
↓
Lihat laporan
↓
Export
↓
Lihat activity log
↓
Logout
```

## Skenario 2 — Admin

```text
Login
↓
Dashboard
↓
Lihat kegiatan
↓
Kelola pengurus
↓
Monitoring presensi
↓
Approve/reject izin
↓
Koreksi presensi
↓
Lihat laporan
↓
Logout
```

## Skenario 3 — User

```text
Login
↓
Dashboard
↓
Lihat kegiatan
↓
Scan wajah
↓
Presensi berhasil
↓
Status otomatis
↓
Lihat riwayat
↓
Ajukan izin jika diperlukan
↓
Lihat profil
↓
Logout
```

---

# 33. HASIL AKHIR YANG DIHARAPKAN

Aplikasi final harus memiliki struktur besar seperti:

```text
PRESENSI OSIS
│
├── Authentication
│
├── Role Management
│   ├── Super Admin
│   ├── Admin
│   └── User
│
├── Dashboard
│
├── Pengurus
│
├── Admin
│
├── Kegiatan OSIS
│
├── Jadwal
│
├── Face Registration
│
├── Face Scanner
│
├── Presensi
│
├── Izin / Sakit
│
├── Koreksi Presensi
│
├── Riwayat
│
├── Rekap
│
├── Laporan
│
├── Statistik
│
├── Activity Log
│
├── Profile
│
├── Pengaturan
│
└── Security / Authorization
```

---

# 34. PRIORITAS FITUR

Jika terdapat keterbatasan waktu, gunakan prioritas:

## PRIORITAS 1 — WAJIB

```text
Authentication
Role
Pengurus
Kegiatan
Face Recognition
Presensi
Hadir/Terlambat
Rekap
Laporan
RLS
Authorization
```

## PRIORITAS 2 — SANGAT DIANJURKAN

```text
Izin
Sakit
Koreksi
Activity Log
Multiple Face Sample
Dashboard Statistik
```

## PRIORITAS 3 — OPSIONAL

```text
Liveness
QR
Notifikasi
PDF
Excel
Periode Kepengurusan
Advanced Analytics
```

Jangan mengorbankan keamanan dan stabilitas demi fitur tambahan.

---

# 35. ATURAN PENGERJAAN PER FASE

Untuk setiap fase:

### STEP 1

Audit kondisi code saat ini.

### STEP 2

Identifikasi file yang harus diubah.

### STEP 3

Implementasi.

### STEP 4

Database migration jika diperlukan.

### STEP 5

Implementasi API.

### STEP 6

Implementasi UI.

### STEP 7

Implementasi authorization/RLS.

### STEP 8

Testing.

### STEP 9

TypeScript check.

### STEP 10

Build.

### STEP 11

Perbaiki error.

### STEP 12

Baru lanjut fase berikutnya.

---

# 36. ATURAN AGAR TIDAK MERUSAK PROJECT

Sebelum mengubah file penting:

* pahami implementasi lama
* jangan menghapus fitur tanpa alasan
* gunakan kembali helper/component yang masih baik
* hindari duplicate implementation
* jangan membuat database table yang fungsinya sama
* jangan membuat authentication system kedua
* jangan membuat role system kedua
* jangan membuat face recognition system kedua

Gunakan sistem yang sudah ada.

---

# 37. JIKA MENEMUKAN MASALAH

Jika menemukan masalah yang menghalangi fase:

1. Jelaskan masalahnya.
2. Cari akar masalah.
3. Perbaiki jika aman.
4. Test ulang.
5. Lanjutkan.

Jangan berhenti hanya karena menemukan bug kecil.

Tetapi jika ada risiko merusak data atau security:

**STOP dan laporkan sebelum melakukan perubahan berisiko tinggi.**

---

# 38. ATURAN DATABASE

Jangan menjalankan migration destruktif seperti:

```sql
DROP TABLE
DROP DATABASE
TRUNCATE
```

kecuali benar-benar diperlukan dan sudah dipastikan aman.

Utamakan:

```sql
CREATE TABLE IF NOT EXISTS
ALTER TABLE
CREATE INDEX
CREATE POLICY
```

dan migration incremental.

---

# 39. ATURAN LOCALSTORAGE

Saat development, localStorage fallback boleh tetap digunakan jika memang masih diperlukan.

Tetapi:

**Production source of truth harus Supabase.**

Jangan menggunakan localStorage sebagai:

* authentication
* authorization
* sumber role
* sumber keamanan
* sumber utama presensi production

---

# 40. OUTPUT SETIAP FASE

Setelah menyelesaikan satu fase, laporkan dengan format:

```text
FASE X — SELESAI

1. Fitur yang dibuat:
- ...
- ...
- ...

2. File yang diubah:
- ...
- ...
- ...

3. Database:
- ...
- ...

4. API:
- ...
- ...

5. Security:
- ...
- ...

6. Testing:
- ...
- ...

7. TypeScript:
PASS / FAIL

8. Build:
PASS / FAIL

9. Bug yang ditemukan:
- ...

10. Catatan:
- ...

11. Fase berikutnya:
- ...
```

Jangan mengklaim PASS jika memang belum dites.

---

# 41. KONDISI BERHENTI

Jika satu fase selesai:

* jangan langsung melakukan pekerjaan di luar scope fase tersebut
* test
* laporkan hasil
* lanjut ke fase berikutnya hanya jika aman

Namun karena prompt ini diberikan sebagai master roadmap, setelah satu fase selesai kamu boleh melanjutkan ke fase berikutnya secara otomatis selama:

* build PASS
* typecheck PASS
* tidak ada regression
* database migration aman
* authorization aman

Jika gagal, perbaiki terlebih dahulu.

---

# 42. TARGET FINAL

Pada akhirnya saya ingin mendapatkan aplikasi:

**Sistem Informasi Presensi dan Kegiatan Pengurus OSIS**

yang:

* modern
* profesional
* aman
* responsive
* mudah digunakan
* menggunakan face recognition
* memiliki 3 role
* memiliki kegiatan OSIS
* memiliki jadwal
* memiliki status otomatis
* memiliki izin/sakit
* memiliki koreksi
* memiliki rekap
* memiliki laporan
* memiliki statistik
* memiliki activity log
* menggunakan Supabase
* menggunakan RLS
* memiliki authorization server-side
* bebas dari authentication bypass
* bebas dari hardcoded password
* siap untuk demonstrasi/presentasi sekolah
* mudah dikembangkan di masa depan

---

# 43. INSTRUKSI TERAKHIR

Mulai dari kondisi project yang SEKARANG.

Jangan restart.

Jangan membuat project baru.

Jangan menghapus fitur face recognition yang sudah bekerja.

Jangan mengulang FASE 1 dan FASE 2 kecuali untuk memperbaiki bug/regression.

Lanjutkan roadmap berdasarkan status project saat ini.

Prioritas:

**Security → Database → Backend/API → Authorization → Business Logic → UI → Testing → Performance → Cleanup**

Kerjakan dengan hati-hati.

Pastikan setiap fase stabil sebelum melanjutkan.

Jika semua fase selesai, lakukan **FINAL AUDIT** terhadap:

* fitur
* database
* API
* authentication
* authorization
* RLS
* face recognition
* presensi
* laporan
* UI/UX
* performance
* TypeScript
* build
* security

Kemudian berikan laporan akhir lengkap mengenai kondisi aplikasi.
