import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';

export async function POST(req: NextRequest) {
  try {
    const supabase = createClient();
    const body = await req.json();
    const { pengurus_id, confidence_score, status_kehadiran = 'Hadir' } = body;

    if (!pengurus_id) {
      return NextResponse.json(
        { success: false, message: 'pengurus_id wajib disertakan.' },
        { status: 400 }
      );
    }

    if (confidence_score === undefined || confidence_score === null) {
      return NextResponse.json(
        { success: false, message: 'confidence_score wajib disertakan.' },
        { status: 400 }
      );
    }

    const tenSecondsAgo = new Date(Date.now() - 10000).toISOString();
    const { data: recentLog, error: checkError } = await supabase
      .from('presensi_log')
      .select('id, waktu_presensi')
      .eq('pengurus_id', pengurus_id)
      .gte('waktu_presensi', tenSecondsAgo)
      .order('waktu_presensi', { ascending: false })
      .limit(1);

    if (checkError) {
      console.warn('Gagal memeriksa cooldown presensi:', checkError.message);
    } else if (recentLog && recentLog.length > 0) {
      return NextResponse.json(
        {
          success: false,
          cooldown: true,
          message: 'Presensi baru saja dicatat dalam 10 detik terakhir (cooldown aktif).',
        },
        { status: 429 }
      );
    }

    const { data, error: insertError } = await supabase
      .from('presensi_log')
      .insert({
        pengurus_id,
        confidence_score: parseFloat(Number(confidence_score).toFixed(4)),
        status_kehadiran,
        waktu_presensi: new Date().toISOString(),
      })
      .select('*, pengurus(id, nis, nama_lengkap, jabatan)')
      .single();

    if (insertError) {
      console.error('Supabase insert log error:', insertError.message);
      return NextResponse.json(
        {
          success: false,
          message: 'Gagal mencatat presensi ke database.',
          error: insertError.message,
        },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: 'Presensi berhasil dicatat!',
        data,
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    console.error('Server error pada /api/presensi:', err);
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
    const supabase = createClient();
    const { searchParams } = new URL(req.url);
    const limit = parseInt(searchParams.get('limit') || '50', 10);

    const { data, error } = await supabase
      .from('presensi_log')
      .select('*, pengurus(id, nis, nama_lengkap, jabatan)')
      .order('waktu_presensi', { ascending: false })
      .limit(limit);

    if (error) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, data });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        success: false,
        message: err instanceof Error ? err.message : 'Internal Server Error',
      },
      { status: 500 }
    );
  }
}
