/**
 * POST /api/admin/login
 * Body: { apiKey: string }
 * Sets HTTP-only cookie `msa_admin` with JWT.
 */
import { NextRequest, NextResponse } from 'next/server';
import { loginWithKey, ADMIN_COOKIE, ADMIN_COOKIE_MAX_AGE } from '@/lib/auth';

export async function POST(req: NextRequest) {
  const { apiKey } = await req.json().catch(() => ({}));
  if (!apiKey || typeof apiKey !== 'string') {
    return NextResponse.json({ error: 'Missing apiKey' }, { status: 400 });
  }
  const result = await loginWithKey(apiKey);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, result.token!, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: ADMIN_COOKIE_MAX_AGE,
    path: '/',
  });
  return res;
}
