/**
 * GET /api/admin/_status
 * Returns { configured: boolean } — public-ish, used by login page to know whether to show setup vs login.
 */
import { isConfigured } from '@/lib/auth';
import { NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json({ configured: await isConfigured() });
}
