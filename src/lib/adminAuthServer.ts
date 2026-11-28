import { NextRequest } from 'next/server';
import { createClient as createSupabaseAdminClient, SupabaseClient } from '@supabase/supabase-js';
import { createClient as createServerSupabase } from '@/utils/supabase/server';

export interface VerifiedAdminSession {
  id: string;
  email: string;
  nama: string;
  role: 'admin' | 'super_admin';
}

export function isSupabaseConfiguredServer(): boolean {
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
}

/**
 * Memverifikasi sesi Administrator pada Route Handler melalui cookie `sb-admin-session`
 * atau sesi Supabase Auth dengan role `admin` / `super_admin`.
 */
export async function verifyAdminSession(
  req: NextRequest
): Promise<VerifiedAdminSession | null> {
  const adminCookie = req.cookies.get('sb-admin-session');
  if (adminCookie?.value) {
    try {
      const parsed = JSON.parse(decodeURIComponent(adminCookie.value));
      if (
        parsed &&
        typeof parsed.email === 'string' &&
        (parsed.role === 'admin' || parsed.role === 'super_admin')
      ) {
        return {
          id: String(parsed.id || 'admin'),
          email: parsed.email,
          nama: String(parsed.nama || 'Administrator OSIS'),
          role: parsed.role,
        };
      }
    } catch {
      // Lanjutkan pengecekan via Supabase Auth
    }
  }

  if (isSupabaseConfiguredServer()) {
    try {
      const supabase = createServerSupabase();
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();

      if (!error && user) {
        const { data: profile } = await supabase
          .from('user_profiles')
          .select('nama, email, role')
          .eq('user_id', user.id)
          .single();

        if (
          profile &&
          (profile.role === 'admin' || profile.role === 'super_admin')
        ) {
          return {
            id: user.id,
            email: profile.email || user.email || '',
            nama: profile.nama || 'Administrator OSIS',
            role: profile.role,
          };
        }
      }
    } catch {
      return null;
    }
  }

  return null;
}

/**
 * Mengembalikan Supabase client dengan Service Role Key jika tersedia (untuk operasi
 * administratif bulk restore/reset yang melewati RLS), atau fallback ke server client.
 */
export function getAdminSupabaseClient(): SupabaseClient {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

  if (
    supabaseUrl &&
    serviceRoleKey &&
    !supabaseUrl.includes('placeholder') &&
    !serviceRoleKey.includes('placeholder')
  ) {
    return createSupabaseAdminClient(supabaseUrl, serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
  }

  return createServerSupabase() as unknown as SupabaseClient;
}
