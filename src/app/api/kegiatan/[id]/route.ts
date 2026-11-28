import { NextRequest, NextResponse } from 'next/server';
import { fetchKegiatanById, updateKegiatan, deleteKegiatan } from '@/lib/dataStore';
import { KegiatanStatus } from '@/types/database';

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;
    const kegiatan = await fetchKegiatanById(id);

    if (!kegiatan) {
      return NextResponse.json(
        { success: false, message: 'Data kegiatan tidak ditemukan.' },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, data: kegiatan });
  } catch (err: unknown) {
    console.error('Error GET /api/kegiatan/[id]:', err);
    return NextResponse.json(
      {
        success: false,
        message: err instanceof Error ? err.message : 'Internal Server Error',
      },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;

    const existing = await fetchKegiatanById(id);
    if (!existing) {
      return NextResponse.json(
        { success: false, message: 'Data kegiatan tidak ditemukan.' },
        { status: 404 }
      );
    }

    const body = await req.json();
    const {
      nama_kegiatan,
      deskripsi,
      lokasi,
      tanggal,
      jam_mulai,
      jam_selesai,
      toleransi_menit,
      status,
    } = body;

    const updates: Record<string, any> = {};

    if (nama_kegiatan !== undefined) {
      if (!nama_kegiatan.trim()) {
        return NextResponse.json(
          { success: false, message: 'Nama kegiatan tidak boleh kosong.' },
          { status: 400 }
        );
      }
      updates.nama_kegiatan = nama_kegiatan.trim();
    }

    if (deskripsi !== undefined) updates.deskripsi = deskripsi ? deskripsi.trim() : null;
    if (lokasi !== undefined) updates.lokasi = lokasi ? lokasi.trim() : null;
    if (tanggal !== undefined) updates.tanggal = tanggal;

    const finalJamMulai = jam_mulai !== undefined ? jam_mulai : existing.jam_mulai;
    const finalJamSelesai = jam_selesai !== undefined ? jam_selesai : existing.jam_selesai;

    if (finalJamSelesai <= finalJamMulai) {
      return NextResponse.json(
        { success: false, message: 'Jam selesai harus lebih besar dari jam mulai.' },
        { status: 400 }
      );
    }

    if (jam_mulai !== undefined) updates.jam_mulai = jam_mulai;
    if (jam_selesai !== undefined) updates.jam_selesai = jam_selesai;

    if (toleransi_menit !== undefined) {
      const parsed = Number(toleransi_menit);
      if (isNaN(parsed) || parsed < 0) {
        return NextResponse.json(
          { success: false, message: 'Toleransi keterlambatan tidak boleh bernilai negatif.' },
          { status: 400 }
        );
      }
      updates.toleransi_menit = parsed;
    }

    if (status !== undefined) {
      updates.status = status;
    }

    const updated = await updateKegiatan(id, updates);

    return NextResponse.json({
      success: true,
      message: 'Kegiatan berhasil diperbarui!',
      data: updated,
    });
  } catch (err: unknown) {
    console.error('Error PATCH /api/kegiatan/[id]:', err);
    return NextResponse.json(
      {
        success: false,
        message: err instanceof Error ? err.message : 'Internal Server Error',
      },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;

    const existing = await fetchKegiatanById(id);
    if (!existing) {
      return NextResponse.json(
        { success: false, message: 'Data kegiatan tidak ditemukan.' },
        { status: 404 }
      );
    }

    const deleted = await deleteKegiatan(id);

    return NextResponse.json({
      success: true,
      message: 'Kegiatan berhasil dihapus.',
      data: { id, deleted },
    });
  } catch (err: unknown) {
    console.error('Error DELETE /api/kegiatan/[id]:', err);
    return NextResponse.json(
      {
        success: false,
        message: err instanceof Error ? err.message : 'Internal Server Error',
      },
      { status: 500 }
    );
  }
}
