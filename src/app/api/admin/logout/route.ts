import { NextResponse } from 'next/server';

export async function POST() {
  const response = NextResponse.json({
    success: true,
    message: 'Logout administrator berhasil.',
  });

  response.cookies.set('sb-admin-session', '', {
    path: '/',
    expires: new Date(0),
  });

  return response;
}
