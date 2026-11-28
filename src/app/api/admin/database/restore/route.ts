import { NextRequest, NextResponse } from 'next/server';
import {
  getAdminSupabaseClient,
  isSupabaseConfiguredServer,
  verifyAdminSession,
} from '@/lib/adminAuthServer';

type RestoreMode = 'upsert' | 'replace';

interface RestorePayload {
  metadata?: {
    aplikasi?: string;
    waktu_backup?: string;
    versi_format?: string;
    statistik?: Record<string, unknown>;
  };
  data?: {
    pengurus_osis?: Record<string, unknown>[];
    kegiatan?: Record<string, unknown>[];
    presensi_kegiatan?: Record<string, unknown>[];
  };
  mode?: RestoreMode;
}

const CHUNK_SIZE = 200;

function normalizePengurusRow(row: Record<string, unknown>): Record<string, unknown> {
  const copy: Record<string, unknown> = { ...row };
  // Pastikan face_descriptor tetap utuh (array 128 angka atau null)
  if (typeof copy.face_descriptor === 'string') {
    const trimmed = copy.face_descriptor.trim();
    if (!trimmed) {
      copy.face_descriptor = null;
    } else {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          copy.face_descriptor = parsed;
        }
      } catch {
        // Biarkan apa adanya jika bukan JSON string
      }
    }
  }
  return copy;
}

function normalizePresensiRow(row: Record<string, unknown>): Record<string, unknown> {
  const copy = { ...row };
  // Hapus relasi nested jika file JSON berasal dari hasil join
  delete copy.pengurus;
  delete copy.kegiatan;
  // Normalisasi kolom catatan -> keterangan jika hanya salah satu yang ada
  if (copy.keterangan === undefined && copy.catatan !== undefined) {
    copy.keterangan = copy.catatan;
  }
  delete copy.catatan;
  return copy;
}

async function deleteAllFromTable(
  client: ReturnType<typeof getAdminSupabaseClient>,
  table: string
): Promise<string | null> {
  const { error } = await client.from(table).delete().not('id', 'is', null);
  if (error) {
    return `Gagal mengosongkan tabel ${table}: ${error.message}`;
  }
  return null;
}

async function upsertInChunks(
  client: ReturnType<typeof getAdminSupabaseClient>,
  table: string,
  rows: Record<string, unknown>[]
): Promise<{ count: number; error: string | null }> {
  if (rows.length === 0) {
    return { count: 0, error: null };
  }

  let processed = 0;
  for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
    const chunk = rows.slice(i, i + CHUNK_SIZE);
    const { error } = await client
      .from(table)
      .upsert(chunk, { onConflict: 'id' });

    if (error) {
      return {
        count: processed,
        error: `Gagal melakukan upsert pada tabel ${table} (baris ${i + 1}-${i + chunk.length}): ${error.message}`,
      };
    }
    processed += chunk.length;
  }

  return { count: processed, error: null };
}

export async function POST(req: NextRequest) {
  try {
    const admin = await verifyAdminSession(req);
    if (!admin) {
      return NextResponse.json(
        {
          success: false,
          message: 'Akses ditolak. Hanya Administrator yang dapat melakukan restore database.',
        },
        { status: 401 }
      );
    }

    if (!isSupabaseConfiguredServer()) {
      return NextResponse.json(
        {
          success: false,
          message: 'Konfigurasi Supabase belum aktif di server.',
        },
        { status: 503 }
      );
    }

    const body = (await req.json()) as RestorePayload;
    const mode: RestoreMode = body?.mode === 'replace' ? 'replace' : 'upsert';

    if (
      !body?.metadata ||
      !body?.data ||
      !Array.isArray(body.data.pengurus_osis) ||
      !Array.isArray(body.data.kegiatan) ||
      !Array.isArray(body.data.presensi_kegiatan)
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            'Format file backup JSON tidak valid. Pastikan file memiliki properti "metadata" dan "data" (pengurus_osis, kegiatan, presensi_kegiatan).',
        },
        { status: 400 }
      );
    }

    const pengurusRows = body.data.pengurus_osis.map(normalizePengurusRow);
    const kegiatanRows = body.data.kegiatan.map((row) => ({ ...row }));
    const presensiRows = body.data.presensi_kegiatan.map(normalizePresensiRow);

    const supabaseAdmin = getAdminSupabaseClient();

    // Jika mode Timpa Total, kosongkan data lama dari tabel anak ke tabel induk
    // tanpa menyentuh tabel akun admin (admin_users / user_profiles).
    if (mode === 'replace') {
      const deleteOrder = ['presensi_kegiatan', 'kegiatan', 'pengurus_osis'] as const;
      for (const table of deleteOrder) {
        const delErr = await deleteAllFromTable(supabaseAdmin, table);
        if (delErr) {
          return NextResponse.json(
            { success: false, message: delErr },
            { status: 500 }
          );
        }
      }
    }

    // Urutan Upsert (Parent -> Child) demi keamanan Foreign Key:
    // 1. pengurus_osis (beserta face_descriptor)
    const pengurusResult = await upsertInChunks(
      supabaseAdmin,
      'pengurus_osis',
      pengurusRows
    );
    if (pengurusResult.error) {
      return NextResponse.json(
        { success: false, message: pengurusResult.error },
        { status: 500 }
      );
    }

    // 2. kegiatan
    const kegiatanResult = await upsertInChunks(
      supabaseAdmin,
      'kegiatan',
      kegiatanRows
    );
    if (kegiatanResult.error) {
      return NextResponse.json(
        { success: false, message: kegiatanResult.error },
        { status: 500 }
      );
    }

    // 3. presensi_kegiatan
    const presensiResult = await upsertInChunks(
      supabaseAdmin,
      'presensi_kegiatan',
      presensiRows
    );
    if (presensiResult.error) {
      return NextResponse.json(
        { success: false, message: presensiResult.error },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message:
        mode === 'replace'
          ? 'Restore database (Timpa Total) berhasil dijalankan.'
          : 'Restore database (Gabungkan / Upsert) berhasil dijalankan.',
      mode,
      restoredBy: admin.email,
      counts: {
        pengurus_osis: pengurusResult.count,
        kegiatan: kegiatanResult.count,
        presensi_kegiatan: presensiResult.count,
      },
    });
  } catch (err: unknown) {
    console.error('Error POST /api/admin/database/restore:', err);
    return NextResponse.json(
      {
        success: false,
        message:
          err instanceof Error
            ? err.message
            : 'Terjadi kesalahan internal saat melakukan restore database.',
      },
      { status: 500 }
    );
  }
}
