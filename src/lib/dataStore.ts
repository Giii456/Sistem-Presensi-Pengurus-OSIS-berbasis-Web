import { supabase } from '@/lib/supabase';
import {
  Pengurus,
  Kegiatan,
  KegiatanStatus,
  PengurusOsis,
  PresensiKegiatan,
  AdminUser,
} from '@/types/database';
import {
  getEventStatus,
  parseKegiatanDateTime,
  isEventActiveNow,
  DynamicKegiatanStatus,
} from '@/lib/kegiatanUtils';

export { getEventStatus, parseKegiatanDateTime, isEventActiveNow };
export type { DynamicKegiatanStatus };

export interface LocalPengurus extends Pengurus {
  face_descriptors?: { id: string; descriptor: number[] }[];
}

export interface LocalPresensiLog {
  id: number | string;
  pengurus_id: string;
  waktu_presensi: string;
  status_kehadiran: string;
  confidence_score: number;
  keterangan?: string;
  pengurus?: {
    id: string;
    nis: string;
    nama_lengkap: string;
    jabatan: string;
  };
}

const STORAGE_KEY_PENGURUS = 'sistem_presensi_pengurus';
const STORAGE_KEY_PENGURUS_OSIS = 'sistem_presensi_pengurus_osis';
const STORAGE_KEY_LOGS = 'sistem_presensi_logs';
const STORAGE_KEY_KEGIATAN = 'sistem_presensi_kegiatan';
const STORAGE_KEY_PRESENSI_KEGIATAN = 'sistem_presensi_kegiatan_records';
const STORAGE_KEY_ADMIN_SESSION = 'sistem_presensi_admin_session';

export const isSupabaseConfigured = (): boolean => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
  return (
    url.length > 0 &&
    !url.includes('placeholder') &&
    !url.includes('your-project') &&
    key.length > 0 &&
    !key.includes('placeholder') &&
    !key.includes('your-anon-key')
  );
};

export async function fetchPengurusOsisList(): Promise<PengurusOsis[]> {
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase
        .from('pengurus_osis')
        .select('*')
        .order('created_at', { ascending: false });

      if (!error && data) {
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem(STORAGE_KEY_PENGURUS_OSIS, JSON.stringify(data));
          } catch {
          }
        }
        return data as PengurusOsis[];
      }
    } catch (e) {
      console.warn('Gagal koneksi ke pengurus_osis Supabase, menggunakan data lokal:', e);
    }
  }

  if (typeof window !== 'undefined') {
    const raw = localStorage.getItem(STORAGE_KEY_PENGURUS_OSIS);
    if (raw) {
      try {
        return JSON.parse(raw);
      } catch {
        return [];
      }
    }
  }

  return [];
}

export function notifyBiometricSync(): void {
  if (typeof window !== 'undefined') {
    try {
      window.dispatchEvent(new CustomEvent('pengurus_biometrics_updated'));
    } catch {
    }
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        const bc = new BroadcastChannel('pengurus_biometrics_channel');
        bc.postMessage({ type: 'PENGURUS_UPDATED', timestamp: Date.now() });
        bc.close();
      }
    } catch {
    }
  }
}

export interface ActiveBiometricPengurus {
  id: string;
  nama: string;
  nis: string;
  jabatan: string;
  face_descriptor: number[];
}

export async function fetchPengurusOsisWithBiometrics(): Promise<ActiveBiometricPengurus[]> {
  if (isSupabaseConfigured()) {
    try {
      const result = await supabase
        .from('pengurus_osis')
        .select('id, nama, nis, jabatan, face_descriptor, status_aktif')
        .not('face_descriptor', 'is', null);

      let data: any[] | null = result.data;
      let error = result.error;

      if (error) {
        const fallbackRes = await supabase
          .from('pengurus_osis')
          .select('id, nama, nis, jabatan, face_descriptor')
          .not('face_descriptor', 'is', null);
        data = fallbackRes.data as any[];
        error = fallbackRes.error;
      }

      if (!error && data) {
        const validList: ActiveBiometricPengurus[] = [];
        for (const item of data) {
          if ((item as any).status_aktif === false) continue;

          let desc = item.face_descriptor;
          if (typeof desc === 'string') {
            try {
              desc = JSON.parse(desc);
            } catch {
              continue;
            }
          }
          if ((Array.isArray(desc) || desc instanceof Float32Array) && desc.length > 0) {
            validList.push({
              id: item.id,
              nama: item.nama,
              nis: item.nis,
              jabatan: item.jabatan,
              face_descriptor: Array.from(desc) as number[],
            });
          }
        }
        return validList;
      }
    } catch (err) {
      console.warn('Gagal mengambil pengurus_osis biometrik dari Supabase:', err);
    }
  }

  if (typeof window !== 'undefined') {
    const raw = localStorage.getItem(STORAGE_KEY_PENGURUS_OSIS);
    if (raw) {
      try {
        const parsed: PengurusOsis[] = JSON.parse(raw);
        return parsed
          .filter((p) => p.status_aktif !== false && p.face_descriptor != null)
          .map((p) => {
            const desc =
              typeof p.face_descriptor === 'string'
                ? JSON.parse(p.face_descriptor)
                : p.face_descriptor;
            return {
              id: p.id,
              nama: p.nama,
              nis: p.nis,
              jabatan: p.jabatan,
              face_descriptor: Array.from(desc) as number[],
            };
          })
          .filter((p) => Array.isArray(p.face_descriptor) && p.face_descriptor.length > 0);
      } catch {
        return [];
      }
    }
  }

  return [];
}

export async function savePengurusOsis(payload: {
  nama: string;
  nis: string;
  jabatan: string;
  face_descriptor?: number[] | null;
  status_aktif?: boolean;
}): Promise<PengurusOsis> {
  const newId = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `po_${Date.now()}`;
  const now = new Date().toISOString();

  const newPengurus: PengurusOsis = {
    id: newId,
    nama: payload.nama.trim(),
    nis: payload.nis.trim(),
    jabatan: payload.jabatan.trim(),
    face_descriptor: payload.face_descriptor || null,
    status_aktif: payload.status_aktif !== false,
    created_at: now,
  };

  if (isSupabaseConfigured()) {
    try {
      const insertPayload: Record<string, any> = {
        nama: newPengurus.nama,
        nis: newPengurus.nis,
        jabatan: newPengurus.jabatan,
        face_descriptor: newPengurus.face_descriptor,
        status_aktif: newPengurus.status_aktif,
      };

      let { data, error } = await supabase
        .from('pengurus_osis')
        .insert(insertPayload)
        .select()
        .single();

      if (
        error &&
        insertPayload.face_descriptor == null &&
        (error.code === '23502' ||
          error.message?.toLowerCase().includes('face_descriptor'))
      ) {
        const retryRes = await supabase
          .from('pengurus_osis')
          .insert({ ...insertPayload, face_descriptor: [] })
          .select()
          .single();
        data = retryRes.data;
        error = retryRes.error;
      }

      if (error) {
        if (
          error.code === '23505' ||
          error.message?.toLowerCase().includes('duplicate') ||
          error.message?.toLowerCase().includes('unique')
        ) {
          throw new Error(`NIS "${payload.nis}" sudah terdaftar di database!`);
        }
        throw new Error(error.message);
      }

      if (data) {
        newPengurus.id = data.id;
        newPengurus.created_at = data.created_at || newPengurus.created_at;
      }
    } catch (err) {
      console.warn('Supabase insert pengurus_osis gagal, menyimpan ke local storage:', err);
      if (err instanceof Error && err.message.includes('sudah terdaftar')) {
        throw err;
      }
    }
  }

  if (typeof window !== 'undefined') {
    const list = await fetchPengurusOsisList();
    const exists = list.some(
      (p) =>
        p.id !== newPengurus.id &&
        p.nis.toLowerCase() === payload.nis.trim().toLowerCase()
    );
    if (exists) {
      throw new Error(`NIS "${payload.nis}" sudah terdaftar dalam sistem!`);
    }
    const updated = [newPengurus, ...list.filter((p) => p.id !== newPengurus.id)];
    localStorage.setItem(STORAGE_KEY_PENGURUS_OSIS, JSON.stringify(updated));
  }

  notifyBiometricSync();
  return newPengurus;
}

export async function updatePengurusOsis(
  id: string,
  data: Partial<Pick<PengurusOsis, 'nama' | 'nis' | 'jabatan' | 'status_aktif'>>
): Promise<void> {
  if (isSupabaseConfigured()) {
    try {
      await supabase.from('pengurus_osis').update(data).eq('id', id);
    } catch (e) {
      console.warn('Error update pengurus_osis Supabase:', e);
    }
  }

  if (typeof window !== 'undefined') {
    const list = await fetchPengurusOsisList();
    const updated = list.map((item) => (item.id === id ? { ...item, ...data } : item));
    localStorage.setItem(STORAGE_KEY_PENGURUS_OSIS, JSON.stringify(updated));
  }

  notifyBiometricSync();
}

export async function updatePengurusOsisBiometric(
  id: string,
  face_descriptor: number[]
): Promise<void> {
  if (!face_descriptor || face_descriptor.length !== 128) {
    throw new Error('Format face descriptor harus berupa array 128 float biometrik.');
  }

  if (isSupabaseConfigured()) {
    try {
      const { error } = await supabase
        .from('pengurus_osis')
        .update({ face_descriptor })
        .eq('id', id);

      if (error) {
        throw new Error(error.message);
      }
    } catch (e) {
      console.warn('Error update biometric pengurus_osis Supabase:', e);
    }
  }

  if (typeof window !== 'undefined') {
    const list = await fetchPengurusOsisList();
    const updated = list.map((item) =>
      item.id === id ? { ...item, face_descriptor } : item
    );
    localStorage.setItem(STORAGE_KEY_PENGURUS_OSIS, JSON.stringify(updated));
  }

  notifyBiometricSync();
}

export async function deletePengurusOsis(id: string): Promise<void> {
  if (isSupabaseConfigured()) {
    try {
      await supabase.from('pengurus_osis').delete().eq('id', id);
    } catch (e) {
      console.warn('Error delete pengurus_osis Supabase:', e);
    }
  }

  if (typeof window !== 'undefined') {
    const list = await fetchPengurusOsisList();
    const updated = list.filter((item) => item.id !== id);
    localStorage.setItem(STORAGE_KEY_PENGURUS_OSIS, JSON.stringify(updated));
  }

  notifyBiometricSync();
}

export async function deletePengurusOsisBiometric(id: string): Promise<void> {
  if (isSupabaseConfigured()) {
    try {
      const { error } = await supabase
        .from('pengurus_osis')
        .update({ face_descriptor: null })
        .eq('id', id);

      if (error) {
        throw new Error(error.message);
      }
    } catch (e) {
      console.warn('Error delete biometric pengurus_osis Supabase:', e);
    }
  }

  if (typeof window !== 'undefined') {
    const list = await fetchPengurusOsisList();
    const updated = list.map((item) =>
      item.id === id ? { ...item, face_descriptor: null } : item
    );
    localStorage.setItem(STORAGE_KEY_PENGURUS_OSIS, JSON.stringify(updated));
  }

  notifyBiometricSync();
}

export async function batchUpsertPengurusOsis(
  items: Array<{ nis: string; nama: string; jabatan: string }>
): Promise<{ inserted: number; updated: number; failed: number }> {
  let inserted = 0;
  let updated = 0;
  let failed = 0;

  if (!items || items.length === 0) {
    return { inserted, updated, failed };
  }

  const existingList = await fetchPengurusOsisList();
  const existingMap = new Map<string, PengurusOsis>();
  for (const p of existingList) {
    existingMap.set(p.nis.toLowerCase().trim(), p);
  }

  const toInsert: PengurusOsis[] = [];
  const toUpdate: Array<{ id: string; nama: string; jabatan: string; nis: string }> = [];

  for (const item of items) {
    const trimmedNis = String(item.nis || '').trim();
    const trimmedNama = String(item.nama || '').trim();
    const trimmedJabatan = String(item.jabatan || 'Anggota Sekbid').trim();

    if (!trimmedNis || !trimmedNama) {
      failed++;
      continue;
    }

    const existing = existingMap.get(trimmedNis.toLowerCase());
    if (existing) {
      toUpdate.push({
        id: existing.id,
        nis: trimmedNis,
        nama: trimmedNama,
        jabatan: trimmedJabatan,
      });
    } else {
      toInsert.push({
        id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `po_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        nis: trimmedNis,
        nama: trimmedNama,
        jabatan: trimmedJabatan,
        face_descriptor: null,
        status_aktif: true,
        created_at: new Date().toISOString(),
      });
    }
  }

  if (isSupabaseConfigured()) {
    try {
      if (toInsert.length > 0) {
        const { error: insertErr } = await supabase.from('pengurus_osis').insert(
          toInsert.map((item) => ({
            id: item.id,
            nis: item.nis,
            nama: item.nama,
            jabatan: item.jabatan,
            face_descriptor: null,
            status_aktif: true,
          }))
        );
        if (insertErr) {
          console.warn('Batch insert Supabase error:', insertErr);
          failed += toInsert.length;
        } else {
          inserted += toInsert.length;
        }
      }

      for (const item of toUpdate) {
        const { error: updateErr } = await supabase
          .from('pengurus_osis')
          .update({
            nama: item.nama,
            jabatan: item.jabatan,
          })
          .eq('id', item.id);

        if (!updateErr) {
          updated++;
        } else {
          failed++;
        }
      }
    } catch (e) {
      console.warn('Error saat batch upsert ke Supabase:', e);
    }
  } else {
    inserted += toInsert.length;
    updated += toUpdate.length;
  }

  if (typeof window !== 'undefined') {
    let currentList = await fetchPengurusOsisList();
    currentList = currentList.map((p) => {
      const u = toUpdate.find((item) => item.id === p.id);
      if (u) {
        return { ...p, nama: u.nama, jabatan: u.jabatan };
      }
      return p;
    });
    const updatedWithNew = [...toInsert, ...currentList];
    localStorage.setItem(STORAGE_KEY_PENGURUS_OSIS, JSON.stringify(updatedWithNew));
  }

  notifyBiometricSync();
  return { inserted, updated, failed };
}

export async function fetchAllPengurus(): Promise<LocalPengurus[]> {
  const combinedMap = new Map<string, LocalPengurus>();

  try {
    const osisList = await fetchPengurusOsisList();
    for (const po of osisList) {
      const hasFace = Array.isArray(po.face_descriptor) && po.face_descriptor.length === 128;
      combinedMap.set(po.id, {
        id: po.id,
        nis: po.nis,
        nama_lengkap: po.nama,
        jabatan: po.jabatan,
        status_aktif: po.status_aktif !== false,
        created_at: po.created_at,
        face_descriptors: hasFace
          ? [{ id: po.id, descriptor: po.face_descriptor as number[] }]
          : [],
      });
    }
  } catch (err) {
    console.warn('Error load pengurus_osis adapter:', err);
  }

  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase
        .from('pengurus')
        .select('*, face_descriptors(id, descriptor)')
        .order('created_at', { ascending: false });

      if (!error && data) {
        for (const item of data as LocalPengurus[]) {
          if (!combinedMap.has(item.id)) {
            combinedMap.set(item.id, item);
          }
        }
      }
    } catch {
    }
  }

  if (combinedMap.size === 0 && typeof window !== 'undefined') {
    const raw = localStorage.getItem(STORAGE_KEY_PENGURUS);
    if (raw) {
      try {
        const legacy: LocalPengurus[] = JSON.parse(raw);
        for (const item of legacy) {
          combinedMap.set(item.id, item);
        }
      } catch {
      }
    }
  }

  return Array.from(combinedMap.values());
}

export async function saveNewPengurus(
  nis: string,
  nama_lengkap: string,
  jabatan: string,
  descriptor: number[]
): Promise<LocalPengurus> {
  const savedOsis = await savePengurusOsis({
    nama: nama_lengkap,
    nis,
    jabatan,
    face_descriptor: descriptor,
    status_aktif: true,
  });

  return {
    id: savedOsis.id,
    nis: savedOsis.nis,
    nama_lengkap: savedOsis.nama,
    jabatan: savedOsis.jabatan,
    status_aktif: savedOsis.status_aktif,
    created_at: savedOsis.created_at,
    face_descriptors: [{ id: savedOsis.id, descriptor }],
  };
}

export async function updatePengurus(
  id: string,
  data: Partial<Pick<Pengurus, 'nis' | 'nama_lengkap' | 'jabatan' | 'status_aktif'>>
): Promise<void> {
  await updatePengurusOsis(id, {
    nama: data.nama_lengkap,
    nis: data.nis,
    jabatan: data.jabatan,
    status_aktif: data.status_aktif,
  });
}

export async function deletePengurusById(id: string): Promise<void> {
  await deletePengurusOsis(id);
}

export async function fetchAllKegiatan(filter?: {
  status?: string;
  tanggal?: string;
  search?: string;
}): Promise<Kegiatan[]> {
  let rawList: Kegiatan[] = [];

  if (isSupabaseConfigured()) {
    try {
      let query = supabase
        .from('kegiatan')
        .select('*')
        .order('tanggal', { ascending: false })
        .order('jam_mulai', { ascending: true });

      if (filter?.tanggal) {
        query = query.eq('tanggal', filter.tanggal);
      }

      const { data, error } = await query;
      if (!error && data) {
        rawList = data as Kegiatan[];
      }
    } catch (e) {
      console.warn('Error fetch Supabase kegiatan:', e);
    }
  }

  if (rawList.length === 0 && typeof window !== 'undefined') {
    const raw = localStorage.getItem(STORAGE_KEY_KEGIATAN);
    if (raw) {
      try {
        let list: Kegiatan[] = JSON.parse(raw);
        if (filter?.tanggal) {
          list = list.filter((k) => k.tanggal === filter.tanggal);
        }
        rawList = list;
      } catch {
        rawList = [];
      }
    }
  }

  const now = Date.now();
  const outdatedItems: { id: string; status: KegiatanStatus }[] = [];

  const evaluatedList: Kegiatan[] = rawList.map((item) => {
    const dynamicStatus = getEventStatus(item, now);
    if (item.status !== dynamicStatus) {
      outdatedItems.push({ id: item.id, status: dynamicStatus });
      return { ...item, status: dynamicStatus };
    }
    return item;
  });

  if (outdatedItems.length > 0) {
    if (isSupabaseConfigured()) {
      Promise.allSettled(
        outdatedItems.map((outdated) =>
          supabase
            .from('kegiatan')
            .update({ status: outdated.status, updated_at: new Date().toISOString() })
            .eq('id', outdated.id)
        )
      ).catch((err) => console.warn('Background status sync Supabase warning:', err));
    }

    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem(STORAGE_KEY_KEGIATAN);
        if (stored) {
          const allStored: Kegiatan[] = JSON.parse(stored);
          const updatedAll = allStored.map((s) => {
            const match = outdatedItems.find((o) => o.id === s.id);
            return match ? { ...s, status: match.status } : s;
          });
          localStorage.setItem(STORAGE_KEY_KEGIATAN, JSON.stringify(updatedAll));
        } else {
          localStorage.setItem(STORAGE_KEY_KEGIATAN, JSON.stringify(evaluatedList));
        }
      } catch {
      }
    }
  }

  let results = evaluatedList;

  if (filter?.status && filter.status !== 'all') {
    const targetStatus = filter.status.toLowerCase();
    results = results.filter((k) => {
      const s = k.status.toLowerCase();
      if (targetStatus === 'berlangsung' || targetStatus === 'aktif') {
        return s === 'berlangsung' || s === 'aktif';
      }
      if (
        targetStatus === 'akandatang' ||
        targetStatus === 'akan datang' ||
        targetStatus === 'draft'
      ) {
        return s === 'akan datang' || s === 'draft';
      }
      if (targetStatus === 'selesai') {
        return s === 'selesai';
      }
      return s === targetStatus;
    });
  }

  if (filter?.search) {
    const s = filter.search.toLowerCase();
    results = results.filter(
      (k) =>
        k.nama_kegiatan.toLowerCase().includes(s) ||
        (k.lokasi && k.lokasi.toLowerCase().includes(s)) ||
        (k.deskripsi && k.deskripsi.toLowerCase().includes(s))
    );
  }

  return results;
}

export async function fetchKegiatanById(id: string): Promise<Kegiatan | null> {
  let item: Kegiatan | null = null;

  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase
        .from('kegiatan')
        .select('*')
        .eq('id', id)
        .single();

      if (!error && data) {
        item = data as Kegiatan;
      }
    } catch (e) {
      console.warn('Error fetch kegiatan by ID:', e);
    }
  }

  if (!item) {
    const list = await fetchAllKegiatan();
    item = list.find((k) => k.id === id) || null;
  }

  if (item) {
    const dynamicStatus = getEventStatus(item, Date.now());
    if (item.status !== dynamicStatus) {
      item.status = dynamicStatus;
      if (isSupabaseConfigured()) {
        supabase
          .from('kegiatan')
          .update({ status: dynamicStatus, updated_at: new Date().toISOString() })
          .eq('id', id)
          .then();
      }
    }
  }

  return item;
}

export async function createKegiatan(
  payload: Omit<Kegiatan, 'id' | 'created_at' | 'updated_at'>
): Promise<Kegiatan> {
  const newId =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : 'keg-' + Date.now();
  const nowIso = new Date().toISOString();

  const calculatedStatus = getEventStatus(
    {
      tanggal: payload.tanggal,
      jam_mulai: payload.jam_mulai,
      jam_selesai: payload.jam_selesai,
    },
    Date.now()
  );

  const newKegiatan: Kegiatan = {
    id: newId,
    ...payload,
    status: calculatedStatus,
    created_at: nowIso,
    updated_at: nowIso,
  };

  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase
        .from('kegiatan')
        .insert({
          nama_kegiatan: payload.nama_kegiatan,
          deskripsi: payload.deskripsi || null,
          lokasi: payload.lokasi || null,
          tanggal: payload.tanggal,
          jam_mulai: payload.jam_mulai,
          jam_selesai: payload.jam_selesai,
          toleransi_menit: payload.toleransi_menit ?? 15,
          status: calculatedStatus,
        })
        .select()
        .single();

      if (!error && data) {
        return data as Kegiatan;
      }
    } catch (e) {
      console.warn('Error insert Supabase kegiatan:', e);
    }
  }

  if (typeof window !== 'undefined') {
    const current = await fetchAllKegiatan();
    const updated = [newKegiatan, ...current];
    localStorage.setItem(STORAGE_KEY_KEGIATAN, JSON.stringify(updated));
  }

  return newKegiatan;
}

export async function updateKegiatan(
  id: string,
  updates: Partial<Kegiatan>
): Promise<Kegiatan | null> {
  const existing = await fetchKegiatanById(id);
  const finalTanggal = updates.tanggal || existing?.tanggal || '';
  const finalJamMulai = updates.jam_mulai || existing?.jam_mulai || '';
  const finalJamSelesai = updates.jam_selesai || existing?.jam_selesai || '';

  const dynamicStatus =
    finalTanggal && finalJamMulai && finalJamSelesai
      ? getEventStatus(
          {
            tanggal: finalTanggal,
            jam_mulai: finalJamMulai,
            jam_selesai: finalJamSelesai,
          },
          Date.now()
        )
      : updates.status || existing?.status || 'Akan Datang';

  const mergedUpdates: Partial<Kegiatan> = {
    ...updates,
    status: dynamicStatus,
    updated_at: new Date().toISOString(),
  };

  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase
        .from('kegiatan')
        .update(mergedUpdates)
        .eq('id', id)
        .select()
        .single();

      if (!error && data) {
        return data as Kegiatan;
      }
    } catch (e) {
      console.warn('Error update Supabase kegiatan:', e);
    }
  }

  if (typeof window !== 'undefined') {
    const current = await fetchAllKegiatan();
    const index = current.findIndex((k) => k.id === id);
    if (index !== -1) {
      current[index] = { ...current[index], ...mergedUpdates };
      localStorage.setItem(STORAGE_KEY_KEGIATAN, JSON.stringify(current));
      return current[index];
    }
  }

  return null;
}

export async function deleteKegiatan(id: string): Promise<boolean> {
  if (isSupabaseConfigured()) {
    try {
      const { error } = await supabase.from('kegiatan').delete().eq('id', id);
      if (!error) {
        return true;
      }
    } catch (e) {
      console.warn('Error delete Supabase kegiatan:', e);
    }
  }

  if (typeof window !== 'undefined') {
    const current = await fetchAllKegiatan();
    const filtered = current.filter((k) => k.id !== id);
    localStorage.setItem(STORAGE_KEY_KEGIATAN, JSON.stringify(filtered));
    return true;
  }

  return false;
}

export async function fetchActiveKegiatanToday(): Promise<Kegiatan | null> {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const todayStr = `${year}-${month}-${day}`;

  const allToday = await fetchAllKegiatan({ tanggal: todayStr });
  if (allToday.length === 0) return null;

  const live = allToday.find((k) => k.status === 'Berlangsung' || k.status === 'aktif');
  return live || null;
}

export async function fetchPresensiKegiatan(options?: {
  kegiatan_id?: string;
  startDate?: string;
  endDate?: string;
}): Promise<PresensiKegiatan[]> {
  if (isSupabaseConfigured()) {
    try {
      let query = supabase
        .from('presensi_kegiatan')
        .select('*, kegiatan:kegiatan(*), pengurus:pengurus_osis(*)')
        .order('waktu_hadir', { ascending: false });

      if (options?.kegiatan_id && options.kegiatan_id !== 'all') {
        query = query.eq('kegiatan_id', options.kegiatan_id);
      }
      if (options?.startDate) {
        query = query.gte('waktu_hadir', `${options.startDate}T00:00:00`);
      }
      if (options?.endDate) {
        query = query.lte('waktu_hadir', `${options.endDate}T23:59:59`);
      }

      const { data, error } = await query;
      if (!error && data) {
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem(STORAGE_KEY_PRESENSI_KEGIATAN, JSON.stringify(data));
          } catch {
          }
        }
        return data as unknown as PresensiKegiatan[];
      }
    } catch (e) {
      console.warn('Error fetch presensi_kegiatan Supabase:', e);
    }
  }

  if (typeof window !== 'undefined') {
    const raw = localStorage.getItem(STORAGE_KEY_PRESENSI_KEGIATAN);
    if (raw) {
      try {
        let list: PresensiKegiatan[] = JSON.parse(raw);
        if (options?.kegiatan_id && options.kegiatan_id !== 'all') {
          list = list.filter((p) => p.kegiatan_id === options.kegiatan_id);
        }
        return list;
      } catch {
        return [];
      }
    }
  }

  return [];
}

export interface RecordPresensiResult {
  alreadyAttended: boolean;
  record: PresensiKegiatan;
}

export async function checkPresensiKegiatanExists(
  kegiatan_id: string,
  pengurus_id: string
): Promise<boolean> {
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase
        .from('presensi_kegiatan')
        .select('id')
        .eq('kegiatan_id', kegiatan_id)
        .eq('pengurus_id', pengurus_id)
        .maybeSingle();

      if (!error && data) {
        return true;
      }
    } catch (e) {
      console.warn('Error checkPresensiKegiatanExists Supabase:', e);
    }
  }

  if (typeof window !== 'undefined') {
    const raw = localStorage.getItem(STORAGE_KEY_PRESENSI_KEGIATAN);
    if (raw) {
      try {
        const list: PresensiKegiatan[] = JSON.parse(raw);
        return list.some(
          (item) => item.kegiatan_id === kegiatan_id && item.pengurus_id === pengurus_id
        );
      } catch {
        return false;
      }
    }
  }

  return false;
}

export async function recordPresensiKegiatan(
  kegiatan_id: string,
  pengurus_id: string,
  face_similarity: number,
  status_kehadiran = 'Hadir'
): Promise<RecordPresensiResult> {
  const now = new Date().toISOString();
  const newId = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `pk_${Date.now()}`;

  const allPengurus = await fetchPengurusOsisList();
  const allKegiatan = await fetchAllKegiatan();
  const foundPengurus = allPengurus.find((p) => p.id === pengurus_id);
  const foundKegiatan = allKegiatan.find((k) => k.id === kegiatan_id);

  if (isSupabaseConfigured()) {
    try {
      const { data: existing, error: checkError } = await supabase
        .from('presensi_kegiatan')
        .select('*, kegiatan:kegiatan(*), pengurus:pengurus_osis(*)')
        .eq('kegiatan_id', kegiatan_id)
        .eq('pengurus_id', pengurus_id)
        .maybeSingle();

      if (existing) {
        return {
          alreadyAttended: true,
          record: existing as unknown as PresensiKegiatan,
        };
      }

      const { data, error } = await supabase
        .from('presensi_kegiatan')
        .insert({
          kegiatan_id,
          pengurus_id,
          waktu_hadir: now,
          status_kehadiran,
          face_similarity: parseFloat(Number(face_similarity).toFixed(4)),
        })
        .select('*, kegiatan:kegiatan(*), pengurus:pengurus_osis(*)')
        .single();

      if (error) {
        if (
          error.code === '23505' ||
          error.message?.toLowerCase().includes('duplicate') ||
          error.message?.toLowerCase().includes('unique')
        ) {
          const { data: duplicateRecord } = await supabase
            .from('presensi_kegiatan')
            .select('*, kegiatan:kegiatan(*), pengurus:pengurus_osis(*)')
            .eq('kegiatan_id', kegiatan_id)
            .eq('pengurus_id', pengurus_id)
            .maybeSingle();

          return {
            alreadyAttended: true,
            record: (duplicateRecord || {}) as PresensiKegiatan,
          };
        }
        throw new Error(error.message);
      }

      if (data) {
        try {
          await supabase.from('presensi_log').insert({
            pengurus_id,
            waktu_presensi: now,
            status_kehadiran,
            confidence_score: parseFloat(Number(face_similarity).toFixed(4)),
          });
        } catch {
        }

        return {
          alreadyAttended: false,
          record: data as unknown as PresensiKegiatan,
        };
      }
    } catch (e) {
      console.warn('Error record presensi_kegiatan Supabase:', e);
    }
  }

  const newRecord: PresensiKegiatan = {
    id: newId,
    kegiatan_id,
    pengurus_id,
    waktu_hadir: now,
    status_kehadiran,
    face_similarity: parseFloat(Number(face_similarity).toFixed(4)),
    created_at: now,
    pengurus: foundPengurus,
    kegiatan: foundKegiatan,
  };

  if (typeof window !== 'undefined') {
    const list = await fetchPresensiKegiatan();
    const existing = list.find(
      (item) => item.kegiatan_id === kegiatan_id && item.pengurus_id === pengurus_id
    );

    if (existing) {
      return {
        alreadyAttended: true,
        record: existing,
      };
    }

    const updated = [newRecord, ...list];
    localStorage.setItem(STORAGE_KEY_PRESENSI_KEGIATAN, JSON.stringify(updated));
  }

  return {
    alreadyAttended: false,
    record: newRecord,
  };
}

export interface KegiatanAttendanceDetail {
  pengurusId: string;
  nis: string;
  nama: string;
  jabatan: string;
  status: 'Hadir' | 'Izin' | 'Alpha';
  waktuHadir?: string;
  faceSimilarity?: number;
  hasBiometrics: boolean;
}

export async function computeKegiatanAttendanceSummary(kegiatan_id: string): Promise<{
  records: KegiatanAttendanceDetail[];
  summary: {
    total: number;
    hadir: number;
    izin: number;
    alpha: number;
    persentaseKehadiran: number;
    rataRataAkurasi: number;
  };
}> {
  const pengurusList = await fetchPengurusOsisList();
  const presensiRecords = await fetchPresensiKegiatan({ kegiatan_id });

  const recordMap = new Map<string, PresensiKegiatan>();
  let totalScore = 0;
  let scoreCount = 0;

  for (const r of presensiRecords) {
    recordMap.set(r.pengurus_id, r);
    if (r.face_similarity) {
      totalScore += r.face_similarity;
      scoreCount++;
    }
  }

  const activePengurus = pengurusList.filter((p) => p.status_aktif !== false);
  let hadir = 0;
  let izin = 0;
  let alpha = 0;

  const records: KegiatanAttendanceDetail[] = activePengurus.map((p) => {
    const rec = recordMap.get(p.id);
    const hasBiometrics = Array.isArray(p.face_descriptor) && p.face_descriptor.length === 128;

    if (rec) {
      const st = rec.status_kehadiran as 'Hadir' | 'Izin' | 'Alpha';
      if (st === 'Hadir') hadir++;
      else if (st === 'Izin') izin++;
      else alpha++;

      return {
        pengurusId: p.id,
        nis: p.nis,
        nama: p.nama,
        jabatan: p.jabatan,
        status: st || 'Hadir',
        waktuHadir: rec.waktu_hadir,
        faceSimilarity: rec.face_similarity,
        hasBiometrics,
      };
    }

    alpha++;
    return {
      pengurusId: p.id,
      nis: p.nis,
      nama: p.nama,
      jabatan: p.jabatan,
      status: 'Alpha',
      hasBiometrics,
    };
  });

  const total = activePengurus.length;
  const persentaseKehadiran = total > 0 ? Math.round((hadir / total) * 100) : 0;
  const rataRataAkurasi =
    scoreCount > 0 ? Math.round((totalScore / scoreCount) * 100) : 0;

  return {
    records,
    summary: {
      total,
      hadir,
      izin,
      alpha,
      persentaseKehadiran,
      rataRataAkurasi,
    },
  };
}

export async function loginAdmin(
  email: string,
  password: string
): Promise<{ success: boolean; user?: AdminUser; message?: string }> {
  const trimmedEmail = email.trim().toLowerCase();

  if (isSupabaseConfigured()) {
    try {
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });

      if (!authError && authData.user) {
        const { data: profile } = await supabase
          .from('user_profiles')
          .select('role, nama')
          .eq('user_id', authData.user.id)
          .single();

        if (profile && (profile.role === 'admin' || profile.role === 'super_admin')) {
          const adminUser: AdminUser = {
            id: authData.user.id,
            nama: profile.nama || 'Administrator OSIS',
            email: trimmedEmail,
            role: profile.role,
            is_active: true,
          };
          saveAdminSessionToBrowser(adminUser);
          return { success: true, user: adminUser };
        }
      }
    } catch (e) {
      console.warn('Supabase auth signIn error:', e);
    }

    try {
      const { data: verifyData, error: verifyError } = await supabase.rpc(
        'verify_admin_credentials',
        {
          p_email: trimmedEmail,
          p_password: password,
        }
      );

      if (!verifyError && verifyData && verifyData.length > 0) {
        const u = verifyData[0];
        const adminUser: AdminUser = {
          id: u.id,
          nama: u.nama,
          email: u.email,
          role: u.role as 'super_admin' | 'admin',
          is_active: u.is_active,
        };
        saveAdminSessionToBrowser(adminUser);
        return { success: true, user: adminUser };
      }
    } catch {
    }
  }

  if (
    (trimmedEmail === 'osisip3a@gmail.com' && password === 'mu25aniya') ||
    ((trimmedEmail === 'admin@osis.sch.id' || trimmedEmail === 'admin@osis.com') &&
      password === 'admin123')
  ) {
    const isIp3a = trimmedEmail === 'osisip3a@gmail.com';
    const adminUser: AdminUser = {
      id: isIp3a ? 'admin_osis_ip3a' : 'admin_master_osis',
      nama: isIp3a ? 'Admin OSIS IP3A' : 'Administrator Utama OSIS',
      email: trimmedEmail,
      role: 'super_admin',
      is_active: true,
      last_login: new Date().toISOString(),
    };
    saveAdminSessionToBrowser(adminUser);
    return { success: true, user: adminUser };
  }

  return {
    success: false,
    message: 'Kombinasi email atau password administrator tidak sesuai.',
  };
}

export function saveAdminSessionToBrowser(adminUser: AdminUser): void {
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY_ADMIN_SESSION, JSON.stringify(adminUser));
      document.cookie = `sb-admin-session=${encodeURIComponent(
        JSON.stringify({ email: adminUser.email, role: adminUser.role, id: adminUser.id })
      )}; path=/; max-age=86400; SameSite=Lax`;
    } catch {
    }
  }
}

export function getAdminSession(): AdminUser | null {
  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_ADMIN_SESSION);
      if (raw) {
        return JSON.parse(raw);
      }
    } catch {
      return null;
    }
  }
  return null;
}

export function logoutAdmin(): void {
  if (typeof window !== 'undefined') {
    try {
      localStorage.removeItem(STORAGE_KEY_ADMIN_SESSION);
      document.cookie = 'sb-admin-session=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';
    } catch {
    }
  }
  if (isSupabaseConfigured()) {
    try {
      supabase.auth.signOut().catch(() => {});
    } catch {
    }
  }
}

export async function fetchAllPresensiLogs(limit = 100): Promise<LocalPresensiLog[]> {
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase
        .from('presensi_log')
        .select('*, pengurus(id, nis, nama_lengkap, jabatan)')
        .order('waktu_presensi', { ascending: false })
        .limit(limit);

      if (!error && data) {
        return data as LocalPresensiLog[];
      }
    } catch {
    }
  }

  if (typeof window !== 'undefined') {
    const raw = localStorage.getItem(STORAGE_KEY_LOGS);
    if (raw) {
      try {
        return JSON.parse(raw);
      } catch {
        return [];
      }
    }
  }

  return [];
}

export async function recordPresensiLog(
  pengurus_id: string,
  confidence_score: number,
  status_kehadiran = 'Hadir'
): Promise<LocalPresensiLog> {
  const now = new Date().toISOString();
  const allPengurus = await fetchAllPengurus();
  const pengurusObj = allPengurus.find((p) => p.id === pengurus_id);

  const newLog: LocalPresensiLog = {
    id: Date.now(),
    pengurus_id,
    confidence_score,
    status_kehadiran,
    waktu_presensi: now,
    pengurus: pengurusObj
      ? {
          id: pengurusObj.id,
          nis: pengurusObj.nis,
          nama_lengkap: pengurusObj.nama_lengkap,
          jabatan: pengurusObj.jabatan,
        }
      : undefined,
  };

  try {
    const res = await fetch('/api/presensi', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        pengurus_id,
        confidence_score,
        status_kehadiran,
      }),
    });
    const resJson = await res.json();
    if (resJson.success && resJson.data) {
      newLog.id = resJson.data.id;
    }
  } catch {
  }

  if (typeof window !== 'undefined') {
    const currentLogs = await fetchAllPresensiLogs(200);
    const updated = [newLog, ...currentLogs.filter((l) => l.id !== newLog.id)];
    localStorage.setItem(STORAGE_KEY_LOGS, JSON.stringify(updated));
  }

  return newLog;
}

export interface DailyAttendanceRecord {
  pengurusId: string;
  nis: string;
  nama: string;
  jabatan: string;
  status: 'Hadir' | 'Tidak Hadir' | 'Izin' | 'Sakit';
  waktuPresensi?: string;
  confidenceScore?: number;
  hasBiometrics: boolean;
}

export async function computeDailyAttendance(targetDate = new Date()): Promise<{
  records: DailyAttendanceRecord[];
  summary: {
    total: number;
    hadir: number;
    tidakHadir: number;
    izin: number;
    sakit: number;
    persentaseKehadiran: number;
  };
}> {
  const pengurusList = await fetchAllPengurus();
  const logs = await fetchAllPresensiLogs(500);

  const targetDateStr = targetDate.toDateString();
  const targetDayLogs = logs.filter((l) => {
    const logDate = new Date(l.waktu_presensi);
    return logDate.toDateString() === targetDateStr;
  });

  const attendedMap = new Map<string, LocalPresensiLog>();
  for (const l of targetDayLogs) {
    if (!attendedMap.has(l.pengurus_id)) {
      attendedMap.set(l.pengurus_id, l);
    }
  }

  const activePengurus = pengurusList.filter((p) => p.status_aktif !== false);
  let hadirCount = 0;
  let tidakHadirCount = 0;
  let izinCount = 0;
  let sakitCount = 0;

  const records: DailyAttendanceRecord[] = activePengurus.map((p) => {
    const log = attendedMap.get(p.id);
    const hasFace = !!(p.face_descriptors && p.face_descriptors.length > 0);

    if (log) {
      const st = (log.status_kehadiran || 'Hadir') as 'Hadir' | 'Tidak Hadir' | 'Izin' | 'Sakit';
      if (st === 'Hadir') hadirCount++;
      else if (st === 'Izin') izinCount++;
      else if (st === 'Sakit') sakitCount++;
      else tidakHadirCount++;

      return {
        pengurusId: p.id,
        nis: p.nis,
        nama: p.nama_lengkap,
        jabatan: p.jabatan,
        status: st,
        waktuPresensi: log.waktu_presensi,
        confidenceScore: log.confidence_score,
        hasBiometrics: hasFace,
      };
    }

    tidakHadirCount++;
    return {
      pengurusId: p.id,
      nis: p.nis,
      nama: p.nama_lengkap,
      jabatan: p.jabatan,
      status: 'Tidak Hadir',
      hasBiometrics: hasFace,
    };
  });

  const total = activePengurus.length;
  const persentaseKehadiran = total > 0 ? Math.round((hadirCount / total) * 100) : 0;

  return {
    records,
    summary: {
      total,
      hadir: hadirCount,
      tidakHadir: tidakHadirCount,
      izin: izinCount,
      sakit: sakitCount,
      persentaseKehadiran,
    },
  };
}
