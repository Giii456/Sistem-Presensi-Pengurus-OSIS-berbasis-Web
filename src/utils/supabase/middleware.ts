import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const pathname = request.nextUrl.pathname;

  const adminCookie = request.cookies.get('sb-admin-session');
  let isAdminAuthenticated = false;

  if (adminCookie?.value) {
    try {
      const parsed = JSON.parse(decodeURIComponent(adminCookie.value));
      if (parsed && (parsed.role === 'admin' || parsed.role === 'super_admin')) {
        isAdminAuthenticated = true;
      }
    } catch {
    }
  }

  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    if (!isAdminAuthenticated) {
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
      const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

      const isConfigured =
        supabaseUrl.length > 0 &&
        !supabaseUrl.includes('placeholder') &&
        !supabaseUrl.includes('your-project') &&
        supabaseAnonKey.length > 0 &&
        !supabaseAnonKey.includes('placeholder') &&
        !supabaseAnonKey.includes('your-anon-key');

      if (isConfigured) {
        try {
          const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
            cookies: {
              getAll() {
                return request.cookies.getAll();
              },
              setAll(cookiesToSet) {
                cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
                supabaseResponse = NextResponse.next({
                  request,
                });
                cookiesToSet.forEach(({ name, value, options }) =>
                  supabaseResponse.cookies.set(name, value, options)
                );
              },
            },
          });

          const {
            data: { user },
          } = await supabase.auth.getUser();

          if (user) {
            const { data: profile } = await supabase
              .from('user_profiles')
              .select('role')
              .eq('user_id', user.id)
              .single();

            if (profile?.role === 'admin' || profile?.role === 'super_admin') {
              isAdminAuthenticated = true;
            }
          }
        } catch {
        }
      }
    }

    if (!isAdminAuthenticated) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = '/login-admin';
      loginUrl.search = `?redirectTo=${encodeURIComponent(pathname)}`;
      return NextResponse.redirect(loginUrl);
    }

    if (pathname === '/admin') {
      const dashUrl = request.nextUrl.clone();
      dashUrl.pathname = '/admin/dashboard';
      return NextResponse.redirect(dashUrl);
    }
  }

  if (pathname === '/login-admin' && isAdminAuthenticated) {
    const dashUrl = request.nextUrl.clone();
    dashUrl.pathname = '/admin/dashboard';
    return NextResponse.redirect(dashUrl);
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

  const isConfigured =
    supabaseUrl.length > 0 &&
    !supabaseUrl.includes('placeholder') &&
    !supabaseUrl.includes('your-project') &&
    supabaseAnonKey.length > 0 &&
    !supabaseAnonKey.includes('placeholder') &&
    !supabaseAnonKey.includes('your-anon-key');

  if (isConfigured) {
    try {
      const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
            supabaseResponse = NextResponse.next({
              request,
            });
            cookiesToSet.forEach(({ name, value, options }) =>
              supabaseResponse.cookies.set(name, value, options)
            );
          },
        },
      });

      await supabase.auth.getUser();
    } catch {
    }
  }

  return supabaseResponse;
}
