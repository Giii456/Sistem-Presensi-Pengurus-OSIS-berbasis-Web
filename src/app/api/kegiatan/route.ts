import { NextRequest, NextResponse } from 'next/server';
import { fetchAllKegiatan, createKegiatan } from '@/lib/dataStore';
import { KegiatanStatus } from '@/types/database';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const statusParam = searchParams.get('status') || undefined;
    const tanggalParam = searchParams.get('tanggal') || undefined;
    const searchParam = searchParams.get('search') || undefined;

    const list = await fetchAllKegiatan({
      status: statusParam,
      tanggal: tanggalParam,
      search: searchParam,
    });

    return NextResponse.json({ success: true, data: list });
  } catch (err: unknown) {
    console.error('Error GET /api/kegiatan:', err);
    return NextResponse.json(
      {
        success: false,
        message: err instanceof Error ? err.message : 'Internal Server Error',
      },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      nama_kegiatan,
      deskripsi,
      lokasi,
      tanggal,
      jam_mulai,
      jam_selesai,
      toleransi_menit = 15,
      status = 'draft',
    } = body;

    if (!nama_kegiatan || typeof nama_kegiatan !== 'string' || !nama_kegiatan.trim()) {
      return NextResponse.json(
        { success: false, message: 'Nama kegiatan wajib diisi.' },
        { status: 400 }
      );
    }

    if (!tanggal || typeof tanggal !== 'string') {
      return NextResponse.json(
        { success: false, message: 'Tanggal kegiatan wajib diisi.' },
        { status: 400 }
      );
    }

    if (!jam_mulai || !jam_selesai) {
      return NextResponse.json(
        { success: false, message: 'Jam mulai dan jam selesai wajib diisi.' },
        { status: 400 }
      );
    }

    if (jam_selesai <= jam_mulai) {
      return NextResponse.json(
        { success: false, message: 'Jam selesai harus lebih besar dari jam mulai.' },
        { status: 400 }
      );
    }

    const parsedToleransi = Number(toleransi_menit);
    if (isNaN(parsedToleransi) || parsedToleransi < 0) {
      return NextResponse.json(
        { success: false, message: 'Toleransi keterlambatan tidak boleh bernilai negatif.' },
        { status: 400 }
      );
    }

    const newKegiatan = await createKegiatan({
      nama_kegiatan: nama_kegiatan.trim(),
      deskripsi: deskripsi ? deskripsi.trim() : null,
      lokasi: lokasi ? lokasi.trim() : null,
      tanggal,
      jam_mulai,
      jam_selesai,
      toleransi_menit: parsedToleransi,
      created_by: 'admin',
    } as any);

    return NextResponse.json(
      {
        success: true,
        message: 'Kegiatan berhasil dibuat!',
        data: newKegiatan,
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    console.error('Error POST /api/kegiatan:', err);
    return NextResponse.json(
      {
        success: false,
        message: err instanceof Error ? err.message : 'Internal Server Error',
      },
      { status: 500 }
    );
  }
}
