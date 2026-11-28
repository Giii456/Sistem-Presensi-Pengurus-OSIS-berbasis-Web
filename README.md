# Sistem Presensi OSIS Berbasis Web

Sistem Presensi OSIS berbasis Web dengan pengenalan wajah biometrik real-time (*Client-Side Inference*).

## Tech Stack
- **Framework**: Next.js 14 (App Router, TypeScript)
- **UI & Styling**: Tailwind CSS, shadcn/ui, Lucide Icons
- **Face Recognition**: face-api.js (Client-side inference via WebGL/Canvas)
- **Backend & Database**: Supabase (PostgreSQL, Row Level Security, Realtime Publication)
- **Data Layer**: Dual-mode repository (`src/lib/dataStore.ts`) dengan sinkronisasi otomatis ke Supabase Cloud dan mode evaluasi lokal/offline.

---

## Fitur Utama Sistem

1. **Registrasi Pengurus & Perekaman Biometrik Wajah 1 per 1 (`src/app/dashboard/pengurus/page.tsx`)**:
   - Pendaftaran NIS, Nama Lengkap, dan Jabatan OSIS.
   - Perekaman wajah real-time via webcam dengan ekstraksi 128-dimensional biometric descriptor.
   - Manajemen data pengurus: Ubah profil (Edit) dan aktif/nonaktifkan keanggotaan.
   - Dukungan universal webcam untuk Laptop, Desktop USB webcam, dan Smartphone.

2. **Scanner Presensi Real-Time Biometrik (`src/app/dashboard/scanner/page.tsx`)**:
   - Komputasi lokal di browser dengan neural network `TinyFaceDetector`, `FaceLandmark68Net`, dan `FaceRecognitionNet`.
   - Live bounding box hijau (Match akurasi >85%) dan amber (Unknown).
   - Indikator visual kartu dinamis (`src/components/StatusCard.tsx`) & nada melodi audio Web Audio API saat presensi berhasil.
   - Proteksi cooldown timer otomatis (10 detik per siswa) untuk mencegah absensi ganda.
   - Otomatis mencatat stempel waktu ke database.

3. **Dashboard Rekapitulasi Presensi & Status Otomatis (`src/app/dashboard/rekap/page.tsx`)**:
   - **Tab 1 - Log Real-Time Presensi**: Riwayat pemindaian stempel waktu dan skor akurasi matching. Didukung Supabase WebSocket Realtime Subscription.
   - **Tab 2 - Rekap Harian Pengurus**: Otomatis mendeteksi dan mencatat pengurus yang belum memindai wajah pada hari tersebut sebagai **Tidak Hadir (Alpa)**.
   - Ekspor data laporan riwayat dan rekap harian ke berkas format **CSV / Excel**.

---

## Struktur Direktori Proyek

```text
.
├── public/
│   └── models/                      # Bobot model neural network face-api.js
│       ├── tiny_face_detector_*     # Detektor wajah cepat & ringan
│       ├── face_landmark_68_*       # Detektor 68 titik anatomi wajah
│       └── face_recognition_*      # ResNet-34 128-dimensional feature extractor
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   └── presensi/            # [Prompt 3] API Route POST & GET Presensi Log
│   │   ├── dashboard/
│   │   │   ├── pengurus/            # [Prompt 2] Registrasi & Perekaman Wajah (1 per 1) + Edit
│   │   │   ├── scanner/             # [Prompt 3] Scanner Presensi Real-Time & Live Matching
│   │   │   └── rekap/               # [Prompt 3] Rekapitulasi Presensi, Realtime, & Status Alpa
│   │   ├── globals.css              # Styling Tailwind & variabel warna shadcn/ui
│   │   ├── layout.tsx               # Root layout & navigasi aplikasi
│   │   ├── login/                   # Halaman Login Admin & Mode Evaluasi Cepat
│   │   └── page.tsx                 # Beranda sistem presensi OSIS
│   ├── components/
│   │   ├── ui/                      # Komponen UI shadcn (Button, Card, Input, Table, dll)
│   │   ├── FaceRegister.tsx         # Perekaman Wajah 128-dimensi (Universal Webcam)
│   │   ├── FaceScanner.tsx          # Pemindai Presensi Real-Time & FaceMatcher
│   │   ├── StatusCard.tsx           # Kartu Indikator Status Hasil Deteksi
│   │   └── Navbar.tsx               # Navigasi utama & sesi administrator
│   ├── lib/
│   │   ├── dataStore.ts             # Repositori Supabase + Fallback Penyimpanan Lokal
│   │   ├── supabase.ts              # Inisialisasi Supabase SDK Client
│   │   ├── faceApiUtils.ts          # Helper pemuatan model face-api.js
│   │   └── utils.ts                 # Helper fungsi Tailwind merge (cn)
│   └── types/
│       └── database.ts              # Interface TypeScript skema Supabase
├── supabase/
│   └── schema.sql                   # Skrip DDL PostgreSQL untuk Supabase SQL Editor
├── .env.example                     # Contoh variabel lingkungan
├── .env.local                       # File konfigurasi lokal kredensial Supabase
├── package.json
├── tailwind.config.ts
├── tsconfig.json
└── next.config.mjs
```

---

## Langkah Menjalankan Proyek

### 1. Menjalankan Server Development
```bash
npm run dev
```
Buka browser di `http://localhost:3000`.

### 2. Akses Masuk Admin
- Anda dapat langsung menjelajahi dashboard atau menekan tombol **"Masuk Langsung (Mode Pengujian / Demo)"** di halaman Login.

### 3. Menghubungkan ke Cloud Supabase (Opsional untuk Produksi)
1. Buka [Supabase Dashboard](https://supabase.com/dashboard) dan buat proyek baru.
2. Masuk ke menu **SQL Editor**, buka file `supabase/schema.sql`, salin seluruh isinya dan jalankan (**Run**).
3. Salin **Project URL** dan **anon / public key** dari menu **Project Settings > API**.
4. Masukkan ke file `.env.local`:
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-actual-anon-key
```
