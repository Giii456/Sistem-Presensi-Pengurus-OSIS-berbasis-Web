import { saveAs } from 'file-saver';
import { createClient } from '@/utils/supabase/client';
import {
  isSupabaseConfigured,
  fetchPengurusOsisList,
  fetchAllKegiatan,
  fetchPresensiKegiatan,
} from '@/lib/dataStore';
import {
  BackupDataset,
  BackupFormat,
  KegiatanBackupRow,
  PengurusBackupRow,
  PresensiBackupRow,
} from './types';

export const APP_NAME = 'Sistem Presensi OSIS';
export const BACKUP_FORMAT_VERSION = '1.0';
export const NAVY_HEX = '1E3A8A';
export const NAVY_RGB: [number, number, number] = [30, 58, 138];
export const ZEBRA_HEX = 'F8FAFC';
export const ZEBRA_RGB: [number, number, number] = [248, 250, 252];
export const BORDER_HEX = 'CBD5E1';
export const BORDER_RGB: [number, number, number] = [203, 213, 225];

const BULAN_INDONESIA = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

/**
 * Menghasilkan nama file standar arsip:
 * `Backup_Presensi_OSIS_YYYY-MM-DD_HHmm.[ekstensi]`
 */
export function buildBackupFilename(
  extension: BackupFormat,
  date: Date = new Date()
): string {
  const yyyy = date.getFullYear();
  const mm = pad2(date.getMonth() + 1);
  const dd = pad2(date.getDate());
  const hh = pad2(date.getHours());
  const min = pad2(date.getMinutes());
  return `Backup_Presensi_OSIS_${yyyy}-${mm}-${dd}_${hh}${min}.${extension}`;
}

/**
 * Memformat tanggal/timestamp ke format Indonesia yang konsisten,
 * contoh: "26 November 2026, 09:15 WIB" atau "26 November 2026".
 */
export function formatTanggalIndonesia(
  input?: string | Date | null,
  includeTime = true
): string {
  if (!input) return '-';

  let date: Date;
  if (input instanceof Date) {
    date = input;
  } else {
    const trimmed = String(input).trim();
    if (!trimmed) return '-';
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      const [y, m, d] = trimmed.split('-').map(Number);
      date = new Date(y, m - 1, d);
      includeTime = false;
    } else {
      date = new Date(trimmed);
    }
  }

  if (Number.isNaN(date.getTime())) {
    return String(input);
  }

  const day = date.getDate();
  const monthName = BULAN_INDONESIA[date.getMonth()];
  const year = date.getFullYear();

  if (!includeTime) {
    return `${day} ${monthName} ${year}`;
  }

  const hours = pad2(date.getHours());
  const minutes = pad2(date.getMinutes());
  return `${day} ${monthName} ${year}, ${hours}:${minutes} WIB`;
}

/**
 * Memformat jam database (misal "09:15:00" atau "09:15") menjadi "09:15".
 */
export function formatJam(value?: string | null): string {
  if (!value) return '-';
  const match = String(value).match(/^(\d{1,2}):(\d{2})/);
  if (!match) return String(value);
  return `${pad2(Number(match[1]))}:${match[2]}`;
}

export function formatJamWIB(input?: string | Date | null): string {
  if (!input) return '-';
  const date = input instanceof Date ? input : new Date(String(input));
  if (Number.isNaN(date.getTime())) return String(input);
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())} WIB`;
}

/**
 * Mengecek apakah field `face_descriptor` berisi vektor biometrik yang valid.
 */
export function parseFaceDescriptor(value: unknown): number[] | null {
  if (!value) return null;

  let candidate: unknown = value;
  if (typeof candidate === 'string') {
    const trimmed = candidate.trim();
    if (!trimmed) return null;
    try {
      candidate = JSON.parse(trimmed);
    } catch {
      return null;
    }
  }

  if (candidate instanceof Float32Array) {
    candidate = Array.from(candidate);
  }

  if (Array.isArray(candidate) && candidate.length > 0) {
    const numeric = candidate.map(Number);
    if (numeric.every((n) => Number.isFinite(n))) {
      return numeric;
    }
  }

  return null;
}

export function formatFaceDescriptorStatus(
  value: unknown
): 'Terdaftar' | 'Belum Terdaftar' {
  return parseFaceDescriptor(value) ? 'Terdaftar' : 'Belum Terdaftar';
}

export function formatStatusAktif(value: unknown): 'Aktif' | 'Nonaktif' {
  return value === false ? 'Nonaktif' : 'Aktif';
}

export function formatSimilarity(value: unknown): string {
  if (value === null || value === undefined || value === '') return 'Manual';
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return 'Manual';
  const percent = num <= 1 ? Math.round(num * 100) : Math.round(num);
  return `${percent}%`;
}

export function safeText(value: unknown, fallback = '-'): string {
  if (value === null || value === undefined) return fallback;
  const text = String(value).trim();
  return text.length > 0 ? text : fallback;
}

export function saveExportFile(
  content: BlobPart,
  filename: string,
  mimeType: string
): void {
  const blob =
    content instanceof Blob ? content : new Blob([content], { type: mimeType });
  saveAs(blob, filename);
}

/**
 * Helper pagination sisi client (digunakan hanya sebagai cadangan apabila endpoint server tidak tersedia).
 */
async function fetchClientPaginated<T>(
  table: string,
  orderColumn: string
): Promise<T[]> {
  const supabase = createClient();
  const pageSize = 1000;
  const rows: T[] = [];
  let from = 0;

  while (true) {
    const { data, error } = await supabase
      .from(table)
      .select('*')
      .order(orderColumn, { ascending: true })
      .range(from, from + pageSize - 1);

    if (error || !data) break;
    rows.push(...(data as T[]));
    if (data.length < pageSize) break;
    from += pageSize;
  }

  return rows;
}

function buildInsights(
  pengurusList: PengurusBackupRow[],
  kegiatanList: KegiatanBackupRow[],
  presensiList: PresensiBackupRow[]
): BackupDataset['insights'] {
  const pengurusAktif = pengurusList.filter(
    (p) => p.status_aktif !== false
  ).length;
  const wajahTerdaftar = pengurusList.filter(
    (p) => parseFaceDescriptor(p.face_descriptor) !== null
  ).length;
  const persentaseWajah =
    pengurusList.length > 0
      ? Math.round((wajahTerdaftar / pengurusList.length) * 100)
      : 0;

  const kegiatanSelesai = kegiatanList.filter(
    (k) => String(k.status || '').toLowerCase() === 'selesai'
  ).length;
  const kegiatanBerlangsung = kegiatanList.filter((k) => {
    const s = String(k.status || '').toLowerCase();
    return s === 'berlangsung' || s === 'aktif';
  }).length;

  let presensiHadir = 0;
  let presensiSakit = 0;
  let presensiIzin = 0;
  let presensiAlpha = 0;
  let presensiLainnya = 0;

  for (const row of presensiList) {
    const status = String(row.status_kehadiran || '').toLowerCase();
    if (status === 'hadir') presensiHadir += 1;
    else if (status === 'sakit') presensiSakit += 1;
    else if (status === 'izin') presensiIzin += 1;
    else if (status === 'alpha' || status === 'alpa') presensiAlpha += 1;
    else presensiLainnya += 1;
  }

  const totalPresensi = presensiList.length;
  const persenHadir =
    totalPresensi > 0 ? Math.round((presensiHadir / totalPresensi) * 100) : 0;
  const persenSakit =
    totalPresensi > 0 ? Math.round((presensiSakit / totalPresensi) * 100) : 0;
  const persenAlpa =
    totalPresensi > 0 ? Math.round((presensiAlpha / totalPresensi) * 100) : 0;

  return {
    pengurusAktif,
    wajahTerdaftar,
    persentaseWajah,
    kegiatanSelesai,
    kegiatanBerlangsung,
    presensiHadir,
    presensiSakit,
    presensiIzin,
    presensiAlpha,
    presensiLainnya,
    persenHadir,
    persenSakit,
    persenAlpa,
  };
}

/**
 * Mengambil seluruh data backup secara lengkap tanpa batas 1.000 baris melalui
 * API Route `/api/admin/database/backup` (menggunakan Service Role Key + pagination `.range()`),
 * dengan fallback terpaginasi bila dijalankan tanpa konfigurasi Supabase server.
 */
export async function fetchBackupDataset(): Promise<BackupDataset> {
  const generatedAt = new Date();
  let pengurusList: PengurusBackupRow[] = [];
  let kegiatanList: KegiatanBackupRow[] = [];
  let presensiList: PresensiBackupRow[] = [];
  let extraTables: Record<string, Record<string, unknown>[]> = {};
  let tabelTercakup: string[] = ['pengurus_osis', 'kegiatan', 'presensi_kegiatan'];

  if (typeof window !== 'undefined') {
    try {
      const response = await fetch('/api/admin/database/backup', {
        method: 'GET',
        cache: 'no-store',
      });

      if (response.ok) {
        const json = await response.json();
        if (json?.success && json?.data) {
          pengurusList = (json.data.pengurus_osis || []) as PengurusBackupRow[];
          kegiatanList = (json.data.kegiatan || []) as KegiatanBackupRow[];
          presensiList = (json.data.presensi_kegiatan || []) as PresensiBackupRow[];
          extraTables = json.extra_tables || {};
          tabelTercakup = json.metadata?.tabel_tercakup || tabelTercakup;

          const insights = buildInsights(pengurusList, kegiatanList, presensiList);
          return {
            generatedAt,
            metadata: {
              aplikasi: APP_NAME,
              waktu_backup: json.metadata?.waktu_backup || generatedAt.toISOString(),
              versi_format: BACKUP_FORMAT_VERSION,
              anti_truncation: true,
              tabel_tercakup: tabelTercakup,
              statistik: {
                total_pengurus: pengurusList.length,
                total_kegiatan: kegiatanList.length,
                total_presensi: presensiList.length,
                total_wajah_terdaftar: insights.wajahTerdaftar,
              },
            },
            data: {
              pengurus_osis: pengurusList,
              kegiatan: kegiatanList,
              presensi_kegiatan: presensiList,
            },
            extra_tables: extraTables,
            insights,
          };
        }
      }
    } catch (err) {
      console.warn('Endpoint /api/admin/database/backup tidak terjangkau, beralih ke fallback:', err);
    }
  }

  if (isSupabaseConfigured()) {
    try {
      const [p, k, pr] = await Promise.all([
        fetchClientPaginated<PengurusBackupRow>('pengurus_osis', 'created_at'),
        fetchClientPaginated<KegiatanBackupRow>('kegiatan', 'tanggal'),
        fetchClientPaginated<PresensiBackupRow>('presensi_kegiatan', 'waktu_hadir'),
      ]);
      pengurusList = p;
      kegiatanList = k;
      presensiList = pr;
    } catch (error) {
      console.warn('Fallback paginated Supabase gagal:', error);
    }
  }

  if (
    pengurusList.length === 0 &&
    kegiatanList.length === 0 &&
    presensiList.length === 0 &&
    !isSupabaseConfigured()
  ) {
    const [p, k, pr] = await Promise.all([
      fetchPengurusOsisList(),
      fetchAllKegiatan(),
      fetchPresensiKegiatan(),
    ]);
    pengurusList = p as unknown as PengurusBackupRow[];
    kegiatanList = k as unknown as KegiatanBackupRow[];
    presensiList = pr.map((item) => {
      const anyItem = item as unknown as { keterangan?: string | null; catatan?: string | null };
      return {
        id: item.id,
        kegiatan_id: item.kegiatan_id,
        pengurus_id: item.pengurus_id,
        waktu_hadir: item.waktu_hadir,
        status_kehadiran: item.status_kehadiran,
        face_similarity: item.face_similarity,
        keterangan: anyItem.keterangan ?? anyItem.catatan ?? null,
        created_at: item.created_at,
      };
    });
  }

  const insights = buildInsights(pengurusList, kegiatanList, presensiList);

  return {
    generatedAt,
    metadata: {
      aplikasi: APP_NAME,
      waktu_backup: generatedAt.toISOString(),
      versi_format: BACKUP_FORMAT_VERSION,
      anti_truncation: true,
      tabel_tercakup: tabelTercakup,
      statistik: {
        total_pengurus: pengurusList.length,
        total_kegiatan: kegiatanList.length,
        total_presensi: presensiList.length,
        total_wajah_terdaftar: insights.wajahTerdaftar,
      },
    },
    data: {
      pengurus_osis: pengurusList,
      kegiatan: kegiatanList,
      presensi_kegiatan: presensiList,
    },
    extra_tables: extraTables,
    insights,
  };
}
