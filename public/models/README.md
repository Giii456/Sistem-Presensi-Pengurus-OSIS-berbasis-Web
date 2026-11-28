# Direktori Model Weights face-api.js

Direktori ini (`public/models/`) berisi file bobot model neural network (*pre-trained weights*) yang digunakan oleh pustaka `face-api.js` untuk eksekusi computer vision & inferensi biometrik wajah langsung di sisi klien (*client-side browser*).

---

## Daftar Model dan File Bobot

### 1. SSD MobileNet V1 (Deteksi Wajah Akurasi Tinggi)
Model Single Shot Multibox Detector (SSD) berbasis MobileNet V1. Memberikan tingkat akurasi dan recall deteksi wajah terbaik untuk tahap **Pendaftaran Wajah (Face Registration)** agar bounding box dan sudut wajah dapat diekstraksi secara presisi tinggi.

- **File Manifest:** `ssd_mobilenetv1_model-weights_manifest.json` (~26 KB)
- **File Shards:**
  - `ssd_mobilenetv1_model-shard1` (~4.19 MB)
  - `ssd_mobilenetv1_model-shard2` (~1.42 MB)

**Pemanggilan Kode:**
```typescript
await faceapi.nets.ssdMobilenetv1.loadFromUri('/models');

// Penggunaan deteksi:
const detection = await faceapi.detectSingleFace(
  videoElement,
  new faceapi.SsdMobilenetv1Options({ minConfidence: 0.5 })
);
```

---

### 2. Face Landmark 68 (Titik Landmark Anatomi Wajah)
Model untuk memetakan 68 titik koordinat anatomi wajah (mata, alis, hidung, bibir, kontur rahang). Diperlukan sebelum proses ekstraksi vektor pengenalan agar orientasi wajah dapat diselaraskan (*face alignment*).

- **File Manifest:** `face_landmark_68_model-weights_manifest.json` (~7.8 KB)
- **File Shard:** `face_landmark_68_model-shard1` (~356 KB)

**Pemanggilan Kode:**
```typescript
await faceapi.nets.faceLandmark68Net.loadFromUri('/models');
```

---

### 3. Face Recognition (ResNet-34 128-Dimensi Biometric Descriptor)
Model deep learning berbasis ResNet-34 yang mengonversi citra wajah menjadi **128-dimensional biometric descriptor vector** (vektor float 128 dimensi). Nilai vektor ini disimpan di kolom `face_descriptor` pada tabel `pengurus_osis` di database Supabase dan digunakan untuk menghitung Euclidean Distance pada pencocokan (Face Matching).

- **File Manifest:** `face_recognition_model-weights_manifest.json` (~18 KB)
- **File Shards:**
  - `face_recognition_model-shard1` (~4.19 MB)
  - `face_recognition_model-shard2` (~2.24 MB)

**Pemanggilan Kode:**
```typescript
await faceapi.nets.faceRecognitionNet.loadFromUri('/models');

// Ekstraksi 128 Float Descriptor:
const fullDetection = await faceapi
  .detectSingleFace(videoElement, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.5 }))
  .withFaceLandmarks()
  .withFaceDescriptor();

const descriptorArray = Array.from(fullDetection.descriptor); // Array 128 float
```

---

### 4. Tiny Face Detector (Deteksi Wajah Ringan & Cepat)
Model detektor berbasis MobileNet yang dioptimalkan untuk performa tinggi dan konsumsi memori rendah pada browser web dan perangkat mobile. Sangat cocok digunakan untuk tracking *bounding box* realtime berkecepatan tinggi (~30-60 FPS).

- **File Manifest:** `tiny_face_detector_model-weights_manifest.json` (~2.9 KB)
- **File Shard:** `tiny_face_detector_model-shard1` (~193 KB)

**Pemanggilan Kode:**
```typescript
await faceapi.nets.tinyFaceDetector.loadFromUri('/models');
```

---

## Ringkasan Struktur Folder `public/models/`

```text
public/
└── models/
    ├── ssd_mobilenetv1_model-weights_manifest.json
    ├── ssd_mobilenetv1_model-shard1
    ├── ssd_mobilenetv1_model-shard2
    ├── face_landmark_68_model-weights_manifest.json
    ├── face_landmark_68_model-shard1
    ├── face_recognition_model-weights_manifest.json
    ├── face_recognition_model-shard1
    ├── face_recognition_model-shard2
    ├── tiny_face_detector_model-weights_manifest.json
    ├── tiny_face_detector_model-shard1
    └── README.md
```

## Sumber File Bobot Resmi
Bobot resmi diambil dari repositori GitHub:
[https://github.com/justadudewhohacks/face-api.js/tree/master/weights](https://github.com/justadudewhohacks/face-api.js/tree/master/weights)
