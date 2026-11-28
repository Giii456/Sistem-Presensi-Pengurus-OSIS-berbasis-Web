import { NextRequest, NextResponse } from 'next/server';
import { recordPresensiKegiatan, fetchPresensiKegiatan } from '@/lib/dataStore';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      kegiatan_id,
      pengurus_id,
      face_similarity = 0.9,
      status_kehadiran = 'Hadir',
    } = body;

    if (!kegiatan_id || !pengurus_id) {
      return NextResponse.json(
        { success: false, message: 'kegiatan_id dan pengurus_id wajib disertakan.' },
        { status: 400 }
      );
    }

    const result = await recordPresensiKegiatan(
      kegiatan_id,
      pengurus_id,
      face_similarity,
      status_kehadiran
    );

    if (result.alreadyAttended) {
      const namaPengurus = result.record?.pengurus?.nama || 'Pengurus';
      return NextResponse.json(
        {
          success: false,
          alreadyAttended: true,
          message: `Pengurus ${namaPengurus} sudah tercatat hadir pada kegiatan ini.`,
          data: result.record,
        },
        { status: 200 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        alreadyAttended: false,
        message: 'Presensi kegiatan berhasil dicatat!',
        data: result.record,
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    console.error('Error POST /api/presensi-kegiatan:', err);
    return NextResponse.json(
      {
        success: false,
        message: err instanceof Error ? err.message : 'Internal Server Error',
      },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const kegiatan_id = searchParams.get('kegiatan_id') || undefined;
    const startDate = searchParams.get('startDate') || undefined;
    const endDate = searchParams.get('endDate') || undefined;

    const data = await fetchPresensiKegiatan({
      kegiatan_id,
      startDate,
      endDate,
    });

    return NextResponse.json({ success: true, data });
  } catch (err: unknown) {
    console.error('Error GET /api/presensi-kegiatan:', err);
    return NextResponse.json(
      {
        success: false,
        message: err instanceof Error ? err.message : 'Internal Server Error',
      },
      { status: 500 }
    );
  }
}
