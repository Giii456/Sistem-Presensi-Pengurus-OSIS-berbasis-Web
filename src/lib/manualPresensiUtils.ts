import { supabase } from '@/lib/supabase';
import {
  isSupabaseConfigured,
  fetchPengurusOsisList,
  fetchPresensiKegiatan,
} from '@/lib/dataStore';
import { PengurusOsis } from '@/types/database';

export type ManualStatusKehadiran = 'Hadir' | 'Sakit' | 'Alpa';

export interface ManualPresensiEntry {
  pengurus_id: string;
  kegiatan_id: string;
  status_kehadiran: ManualStatusKehadiran;
  catatan?: string | null;
}

export interface PengurusPresensiStatusRow {
  pengurus: PengurusOsis;
  existingRecordId?: string;
  currentStatus: ManualStatusKehadiran | 'Belum Absen' | string;
  waktuHadir?: string | null;
  faceSimilarity?: number | null;
  catatan?: string | null;
}

const STORAGE_KEY_PRESENSI_KEGIATAN = 'sistem_presensi_kegiatan_records';

/**
 * Mengambil seluruh pengurus OSIS beserta status kehadiran masing-masing
 * pada kegiatan tertentu (menampilkan "Belum Absen" jika belum tercatat).
 */
export async function fetchPengurusWithKegiatanStatus(
  kegiatanId: string,
  options?: { includeInactive?: boolean }
): Promise<PengurusPresensiStatusRow[]> {
  const includeInactive = options?.includeInactive ?? true;

  const [pengurusList, presensiList] = await Promise.all([
    fetchPengurusOsisList(),
    kegiatanId
      ? fetchPresensiKegiatan({ kegiatan_id: kegiatanId })
      : Promise.resolve([]),
  ]);

  const filteredPengurus = (
    includeInactive
      ? pengurusList
      : pengurusList.filter((p) => p.status_aktif !== false)
  ).sort((a, b) => a.nama.localeCompare(b.nama, 'id'));

  const presensiByPengurus = new Map(
    presensiList.map((item) => [item.pengurus_id, item])
  );

  return filteredPengurus.map((pengurus) => {
    const existing = presensiByPengurus.get(pengurus.id);
    const existingAny = existing as unknown as
      | { keterangan?: string | null; catatan?: string | null }
      | undefined;
    return {
      pengurus,
      existingRecordId: existing?.id,
      currentStatus: existing?.status_kehadiran || 'Belum Absen',
      waktuHadir: existing?.waktu_hadir || null,
      faceSimilarity: existing?.face_similarity ?? null,
      catatan: existingAny?.keterangan ?? existingAny?.catatan ?? null,
    };
  });
}

function upsertLocalStoragePresensi(
  entries: ManualPresensiEntry[],
  nowIso: string
): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PRESENSI_KEGIATAN);
    const list: Record<string, unknown>[] = raw ? JSON.parse(raw) : [];

    for (const entry of entries) {
      const idx = list.findIndex(
        (item) =>
          item.kegiatan_id === entry.kegiatan_id &&
          item.pengurus_id === entry.pengurus_id
      );

      if (idx >= 0) {
        list[idx] = {
          ...list[idx],
          status_kehadiran: entry.status_kehadiran,
          face_similarity: null,
          keterangan: entry.catatan?.trim() || null,
        };
      } else {
        list.unshift({
          id:
            typeof crypto !== 'undefined' && crypto.randomUUID
              ? crypto.randomUUID()
              : `manual_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
          kegiatan_id: entry.kegiatan_id,
          pengurus_id: entry.pengurus_id,
          waktu_hadir: nowIso,
          status_kehadiran: entry.status_kehadiran,
          face_similarity: null,
          keterangan: entry.catatan?.trim() || null,
          created_at: nowIso,
        });
      }
    }

    localStorage.setItem(STORAGE_KEY_PRESENSI_KEGIATAN, JSON.stringify(list));
  } catch (err) {
    console.warn('Gagal menyinkronkan presensi manual ke localStorage:', err);
  }
}

async function upsertSingleRowWithFallbacks(
  entry: ManualPresensiEntry,
  nowIso: string
): Promise<void> {
  const cleanNote = entry.catatan?.trim() || null;

  const tryUpsert = async (
    noteColumn: 'keterangan' | 'catatan' | null,
    similarityValue: number | null
  ) => {
    const payload: Record<string, unknown> = {
      kegiatan_id: entry.kegiatan_id,
      pengurus_id: entry.pengurus_id,
      status_kehadiran: entry.status_kehadiran,
      waktu_hadir: nowIso,
      face_similarity: similarityValue,
    };
    if (noteColumn) {
      payload[noteColumn] = cleanNote;
    }

    return supabase
      .from('presensi_kegiatan')
      .upsert(payload, { onConflict: 'kegiatan_id,pengurus_id' })
      .select()
      .single();
  };

  // 1. Coba upsert standar dengan kolom `keterangan`, lalu fallback ke `catatan` atau tanpa kolom catatan
  let noteColumn: 'keterangan' | 'catatan' | null = 'keterangan';
  let similarityVal: number | null = null;
  let res = await tryUpsert(noteColumn, similarityVal);

  if (
    res.error &&
    noteColumn === 'keterangan' &&
    (res.error.code === '42703' ||
      res.error.message.toLowerCase().includes('keterangan'))
  ) {
    noteColumn = 'catatan';
    res = await tryUpsert('catatan', similarityVal);
  }

  if (
    res.error &&
    noteColumn === 'catatan' &&
    (res.error.code === '42703' ||
      res.error.message.toLowerCase().includes('catatan'))
  ) {
    noteColumn = null;
    res = await tryUpsert(null, similarityVal);
  }

  // Jika kolom `face_similarity` bertipe NOT NULL, gunakan nilai 0 untuk penanda manual
  if (
    res.error &&
    (res.error.code === '23502' ||
      res.error.message.toLowerCase().includes('face_similarity'))
  ) {
    similarityVal = 0;
    res = await tryUpsert(noteColumn, 0);
  }

  if (!res.error) return;

  // 2. Fallback anti-duplikasi jika constraint UNIQUE (kegiatan_id, pengurus_id) belum didefinisikan di DB
  if (
    res.error.code === '42P10' ||
    res.error.message.toLowerCase().includes('on conflict')
  ) {
    const { data: existing } = await supabase
      .from('presensi_kegiatan')
      .select('id')
      .eq('kegiatan_id', entry.kegiatan_id)
      .eq('pengurus_id', entry.pengurus_id)
      .maybeSingle();

    if (existing?.id) {
      const updatePayload: Record<string, unknown> = {
        status_kehadiran: entry.status_kehadiran,
        face_similarity: similarityVal,
      };
      if (noteColumn) updatePayload[noteColumn] = cleanNote;

      const { error: updateErr } = await supabase
        .from('presensi_kegiatan')
        .update(updatePayload)
        .eq('id', existing.id);

      if (updateErr) throw new Error(updateErr.message);
      return;
    }

    const insertPayload: Record<string, unknown> = {
      kegiatan_id: entry.kegiatan_id,
      pengurus_id: entry.pengurus_id,
      status_kehadiran: entry.status_kehadiran,
      waktu_hadir: nowIso,
      face_similarity: similarityVal,
    };
    if (noteColumn) insertPayload[noteColumn] = cleanNote;

    const { error: insertErr } = await supabase
      .from('presensi_kegiatan')
      .insert(insertPayload);

    if (insertErr) throw new Error(insertErr.message);
    return;
  }

  throw new Error(res.error.message);
}

/**
 * Menyimpan perubahan presensi manual secara bulk dengan jaminan anti-duplikasi
 * berdasarkan pasangan (kegiatan_id, pengurus_id).
 */
export async function saveManualPresensiBatch(
  entries: ManualPresensiEntry[]
): Promise<{ savedCount: number }> {
  if (entries.length === 0) {
    return { savedCount: 0 };
  }

  const nowIso = new Date().toISOString();

  if (isSupabaseConfigured()) {
    for (const entry of entries) {
      await upsertSingleRowWithFallbacks(entry, nowIso);
    }
  }

  upsertLocalStoragePresensi(entries, nowIso);
  return { savedCount: entries.length };
}
