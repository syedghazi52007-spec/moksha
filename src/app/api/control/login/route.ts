import { NextRequest, NextResponse } from 'next/server';
import { createSessionToken, getAdminPassword, SESSION_COOKIE_NAME } from '@/lib/auth';

export const runtime = 'edge';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const password = String(body.password || '').trim();
    if (password !== getAdminPassword()) {
      return NextResponse.json({ error: 'Invalid password / PIN.' }, { status: 401 });
    }

    const token = await createSessionToken();
    const res = NextResponse.json({ authenticated: true });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch {
    return NextResponse.json({ error: 'Login failed.' }, { status: 500 });
  }
}
