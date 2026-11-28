export type BackupFormat = 'xlsx' | 'pdf' | 'json' | 'sql';

export interface PengurusBackupRow {
  id: string;
  nama: string;
  nis: string;
  jabatan: string;
  face_descriptor?: number[] | string | null;
  status_aktif?: boolean | null;
  created_at?: string | null;
  updated_at?: string | null;
  [key: string]: unknown;
}

export interface KegiatanBackupRow {
  id: string;
  nama_kegiatan: string;
  deskripsi?: string | null;
  lokasi?: string | null;
  tanggal: string;
  jam_mulai: string;
  jam_selesai: string;
  toleransi_menit?: number | null;
  status: string;
  created_by?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  [key: string]: unknown;
}

export interface PresensiBackupRow {
  id: string;
  kegiatan_id: string;
  pengurus_id: string;
  waktu_hadir: string;
  status_kehadiran: string;
  face_similarity?: number | null;
  keterangan?: string | null;
  catatan?: string | null;
  created_at?: string | null;
  [key: string]: unknown;
}

export interface BackupStatistics {
  total_pengurus: number;
  total_kegiatan: number;
  total_presensi: number;
  total_wajah_terdaftar?: number;
}

export interface BackupMetadata {
  aplikasi: 'Sistem Presensi OSIS';
  waktu_backup: string;
  versi_format: string;
  anti_truncation?: boolean;
  tabel_tercakup?: string[];
  statistik: BackupStatistics;
}

export interface BackupTablesData {
  pengurus_osis: PengurusBackupRow[];
  kegiatan: KegiatanBackupRow[];
  presensi_kegiatan: PresensiBackupRow[];
}

export interface BackupDataset {
  generatedAt: Date;
  metadata: BackupMetadata;
  data: BackupTablesData;
  extra_tables?: Record<string, Record<string, unknown>[]>;
  /** Ringkasan tambahan untuk tampilan laporan Excel & PDF */
  insights: {
    pengurusAktif: number;
    wajahTerdaftar: number;
    persentaseWajah: number;
    kegiatanSelesai: number;
    kegiatanBerlangsung: number;
    presensiHadir: number;
    presensiSakit: number;
    presensiIzin: number;
    presensiAlpha: number;
    presensiLainnya: number;
    persenHadir: number;
    persenSakit: number;
    persenAlpa: number;
  };
}

export interface ExportResult {
  filename: string;
  format: BackupFormat;
  generatedAt: string;
  statistik: BackupStatistics;
}
