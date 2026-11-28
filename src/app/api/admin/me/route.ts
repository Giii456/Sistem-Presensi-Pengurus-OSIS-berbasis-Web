import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  const adminCookie = req.cookies.get('sb-admin-session');

  if (!adminCookie?.value) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }

  try {
    const parsed = JSON.parse(decodeURIComponent(adminCookie.value));
    return NextResponse.json({
      authenticated: true,
      user: parsed,
    });
  } catch {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
}
