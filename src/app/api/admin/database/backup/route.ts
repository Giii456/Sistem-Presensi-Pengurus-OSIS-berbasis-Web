import { NextRequest, NextResponse } from 'next/server';
import { SupabaseClient } from '@supabase/supabase-js';
import {
  getAdminSupabaseClient,
  isSupabaseConfiguredServer,
  verifyAdminSession,
} from '@/lib/adminAuthServer';

export const dynamic = 'force-dynamic';

const PAGE_SIZE = 1000;

/**
 * Helper pagination anti-truncation untuk menarik SELURUH baris dari tabel Supabase
 * menggunakan `.range(from, to)` dalam loop sampai tidak ada baris tersisa.
 */
async function fetchAllRowsPaginated<T = Record<string, unknown>>(
  client: SupabaseClient,
  table: string,
  orderColumn = 'id'
): Promise<{ rows: T[]; error: string | null }> {
  const allRows: T[] = [];
  let from = 0;

  while (true) {
    const to = from + PAGE_SIZE - 1;
    let query = client.from(table).select('*').range(from, to);

    if (orderColumn) {
      query = query.order(orderColumn, { ascending: true });
    }

    const { data, error } = await query;

    if (error) {
      // Fallback jika kolom order tidak ditemukan di skema tabel
      if (orderColumn !== 'id') {
        const retry = await client
          .from(table)
          .select('*')
          .order('id', { ascending: true })
          .range(from, to);

        if (retry.error) {
          return { rows: allRows, error: retry.error.message };
        }
        const retryBatch = (retry.data || []) as T[];
        allRows.push(...retryBatch);
        if (retryBatch.length < PAGE_SIZE) break;
        from += PAGE_SIZE;
        continue;
      }

      return { rows: allRows, error: error.message };
    }

    const batch = (data || []) as T[];
    allRows.push(...batch);

    if (batch.length < PAGE_SIZE) {
      break;
    }

    from += PAGE_SIZE;
  }

  return { rows: allRows, error: null };
}

/**
 * Mengambil tabel tambahan non-kredensial (jika tersedia di skema Supabase).
 * Tabel sensitif seperti `admin_users` atau token rahasia TIDAK pernah diekspor.
 */
async function fetchOptionalExtraTables(
  client: SupabaseClient
): Promise<Record<string, Record<string, unknown>[]>> {
  const optionalTables = ['pengurus', 'face_descriptors', 'presensi_log'] as const;
  const extras: Record<string, Record<string, unknown>[]> = {};

  for (const table of optionalTables) {
    try {
      const { rows, error } = await fetchAllRowsPaginated(client, table, 'id');
      if (!error && rows.length > 0) {
        extras[table] = rows;
      }
    } catch {
      // Abaikan jika tabel opsional belum ada di Supabase
    }
  }

  return extras;
}

function normalizePengurusRow(row: Record<string, unknown>): Record<string, unknown> {
  let faceDescriptor: unknown = row.face_descriptor ?? null;

  if (typeof faceDescriptor === 'string') {
    const trimmed = faceDescriptor.trim();
    if (!trimmed) {
      faceDescriptor = null;
    } else {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          faceDescriptor = parsed.map(Number);
        }
      } catch {
        // Biarkan apa adanya jika tidak bisa diparse
      }
    }
  } else if (faceDescriptor instanceof Float32Array) {
    faceDescriptor = Array.from(faceDescriptor);
  }

  return {
    id: row.id,
    nis: row.nis ?? '',
    nama: row.nama ?? '',
    jabatan: row.jabatan ?? '',
    face_descriptor: faceDescriptor,
    status_aktif: row.status_aktif ?? true,
    created_at: row.created_at ?? null,
    updated_at: row.updated_at ?? null,
    ...row,
  };
}

function normalizePresensiRow(row: Record<string, unknown>): Record<string, unknown> {
  const note = row.keterangan ?? row.catatan ?? null;
  return {
    ...row,
    keterangan: note,
  };
}

export async function GET(req: NextRequest) {
  try {
    const admin = await verifyAdminSession(req);
    if (!admin) {
      return NextResponse.json(
        {
          success: false,
          message: 'Akses ditolak. Hanya Administrator yang dapat mengakses backup database.',
        },
        { status: 401 }
      );
    }

    if (!isSupabaseConfiguredServer()) {
      return NextResponse.json(
        {
          success: false,
          configured: false,
          message: 'Supabase belum terkonfigurasi di environment server.',
        },
        { status: 503 }
      );
    }

    const supabaseAdmin = getAdminSupabaseClient();
    const { searchParams } = new URL(req.url);
    const summaryOnly = searchParams.get('summary') === '1';

    if (summaryOnly) {
      const [pengurusCountRes, kegiatanCountRes, presensiCountRes, wajahCountRes] =
        await Promise.all([
          supabaseAdmin
            .from('pengurus_osis')
            .select('*', { count: 'exact', head: true }),
          supabaseAdmin
            .from('kegiatan')
            .select('*', { count: 'exact', head: true }),
          supabaseAdmin
            .from('presensi_kegiatan')
            .select('*', { count: 'exact', head: true }),
          supabaseAdmin
            .from('pengurus_osis')
            .select('*', { count: 'exact', head: true })
            .not('face_descriptor', 'is', null),
        ]);

      return NextResponse.json({
        success: true,
        summaryOnly: true,
        statistik: {
          total_pengurus: pengurusCountRes.count ?? 0,
          total_kegiatan: kegiatanCountRes.count ?? 0,
          total_presensi: presensiCountRes.count ?? 0,
          total_wajah_terdaftar: wajahCountRes.count ?? 0,
        },
      });
    }

    const [pengurusRes, kegiatanRes, presensiRes, extraTables] = await Promise.all([
      fetchAllRowsPaginated<Record<string, unknown>>(
        supabaseAdmin,
        'pengurus_osis',
        'created_at'
      ),
      fetchAllRowsPaginated<Record<string, unknown>>(
        supabaseAdmin,
        'kegiatan',
        'tanggal'
      ),
      fetchAllRowsPaginated<Record<string, unknown>>(
        supabaseAdmin,
        'presensi_kegiatan',
        'waktu_hadir'
      ),
      fetchOptionalExtraTables(supabaseAdmin),
    ]);

    if (pengurusRes.error || kegiatanRes.error || presensiRes.error) {
      const errors = [
        pengurusRes.error ? `pengurus_osis: ${pengurusRes.error}` : null,
        kegiatanRes.error ? `kegiatan: ${kegiatanRes.error}` : null,
        presensiRes.error ? `presensi_kegiatan: ${presensiRes.error}` : null,
      ]
        .filter(Boolean)
        .join('; ');

      return NextResponse.json(
        {
          success: false,
          message: `Gagal menarik data lengkap dari Supabase: ${errors}`,
        },
        { status: 500 }
      );
    }

    const pengurusRows = pengurusRes.rows.map(normalizePengurusRow);
    const kegiatanRows = kegiatanRes.rows;
    const presensiRows = presensiRes.rows.map(normalizePresensiRow);

    const wajahTerdaftar = pengurusRows.filter(
      (p) => Array.isArray(p.face_descriptor) && p.face_descriptor.length > 0
    ).length;

    const generatedAt = new Date().toISOString();

    return NextResponse.json({
      success: true,
      metadata: {
        aplikasi: 'Sistem Presensi OSIS',
        waktu_backup: generatedAt,
        versi_format: '1.0',
        anti_truncation: true,
        page_size: PAGE_SIZE,
        dieksport_oleh: admin.email,
        tabel_tercakup: [
          'pengurus_osis',
          'kegiatan',
          'presensi_kegiatan',
          ...Object.keys(extraTables),
        ],
        statistik: {
          total_pengurus: pengurusRows.length,
          total_kegiatan: kegiatanRows.length,
          total_presensi: presensiRows.length,
          total_wajah_terdaftar: wajahTerdaftar,
        },
      },
      data: {
        pengurus_osis: pengurusRows,
        kegiatan: kegiatanRows,
        presensi_kegiatan: presensiRows,
      },
      extra_tables: extraTables,
    });
  } catch (err: unknown) {
    console.error('Error GET /api/admin/database/backup:', err);
    return NextResponse.json(
      {
        success: false,
        message:
          err instanceof Error
            ? err.message
            : 'Terjadi kesalahan internal saat menyiapkan backup database.',
      },
      { status: 500 }
    );
  }
}
