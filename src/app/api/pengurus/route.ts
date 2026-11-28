import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { fetchPengurusOsisList } from '@/lib/dataStore';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    let client = supabase;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

    if (serviceRoleKey && supabaseUrl && !serviceRoleKey.includes('placeholder')) {
      client = createClient(supabaseUrl, serviceRoleKey, {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      });
    }

    let result = await client
      .from('pengurus_osis')
      .select('id, nama, nis, jabatan, face_descriptor, status_aktif')
      .not('face_descriptor', 'is', null);

    let data: any[] | null = result.data;
    let error = result.error;

    if (error) {
      const fallbackRes = await client
        .from('pengurus_osis')
        .select('id, nama, nis, jabatan, face_descriptor')
        .not('face_descriptor', 'is', null);
      data = fallbackRes.data as any[];
      error = fallbackRes.error;
    }

    if (error) {
      console.warn('API /api/pengurus gagal query Supabase, fallback ke dataStore:', error.message);
      const localList = await fetchPengurusOsisList();
      const validLocal = localList.filter(
        (p) => p.face_descriptor != null && p.status_aktif !== false
      );
      return NextResponse.json({ success: true, data: validLocal });
    }

    const activeList = (data || []).filter((p: any) => p.status_aktif !== false);

    return NextResponse.json({
      success: true,
      count: activeList.length,
      data: activeList,
    });
  } catch (err: unknown) {
    console.error('Error GET /api/pengurus:', err);
    return NextResponse.json(
      {
        success: false,
        message: err instanceof Error ? err.message : 'Internal Server Error',
      },
      { status: 500 }
    );
  }
}
