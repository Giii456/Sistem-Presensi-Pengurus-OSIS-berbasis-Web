import { NextRequest, NextResponse } from 'next/server';
import {
  getAdminSupabaseClient,
  isSupabaseConfiguredServer,
  verifyAdminSession,
} from '@/lib/adminAuthServer';

type ResetScope = 'presensi_only' | 'full_reset';

interface ResetPayload {
  scope?: ResetScope;
  confirmation?: string;
}

const REQUIRED_CONFIRMATION = 'HAPUS SEMUA DATA';

export async function POST(req: NextRequest) {
  try {
    const admin = await verifyAdminSession(req);
    if (!admin) {
      return NextResponse.json(
        {
          success: false,
          message: 'Akses ditolak. Hanya Administrator yang dapat mereset database.',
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

    const body = (await req.json()) as ResetPayload;
    const scope: ResetScope =
      body?.scope === 'full_reset' ? 'full_reset' : 'presensi_only';

    if (body?.confirmation !== REQUIRED_CONFIRMATION) {
      return NextResponse.json(
        {
          success: false,
          message: `Teks konfirmasi tidak valid. Ketik tepat "${REQUIRED_CONFIRMATION}" untuk melanjutkan.`,
        },
        { status: 400 }
      );
    }

    const supabaseAdmin = getAdminSupabaseClient();

    // Urutan penghapusan dari tabel anak ke tabel induk (anti Foreign Key error).
    // PENTING: Akun admin (admin_users / user_profiles) TIDAK PERNAH disentuh.
    const tablesToClear: ('presensi_kegiatan' | 'kegiatan' | 'pengurus_osis')[] =
      scope === 'full_reset'
        ? ['presensi_kegiatan', 'kegiatan', 'pengurus_osis']
        : ['presensi_kegiatan'];

    const clearedTables: string[] = [];

    for (const table of tablesToClear) {
      const { error } = await supabaseAdmin
        .from(table)
        .delete()
        .not('id', 'is', null);

      if (error) {
        return NextResponse.json(
          {
            success: false,
            message: `Gagal mengosongkan tabel ${table}: ${error.message}`,
            clearedTables,
          },
          { status: 500 }
        );
      }

      clearedTables.push(table);
    }

    return NextResponse.json({
      success: true,
      message:
        scope === 'full_reset'
          ? 'Seluruh data pengurus, kegiatan, dan presensi berhasil direset. Akun Admin tetap aman.'
          : 'Seluruh riwayat presensi kegiatan berhasil dihapus.',
      scope,
      clearedTables,
      executedBy: admin.email,
    });
  } catch (err: unknown) {
    console.error('Error POST /api/admin/database/reset:', err);
    return NextResponse.json(
      {
        success: false,
        message:
          err instanceof Error
            ? err.message
            : 'Terjadi kesalahan internal saat mereset database.',
      },
      { status: 500 }
    );
  }
}
