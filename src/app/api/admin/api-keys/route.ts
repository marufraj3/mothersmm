/**
 * PUT /api/admin/api-keys
 *   Body: {
 *     mothersmmApiKey?: string,
 *     mothersmmBaseUrl?: string,
 *     adminApiKey?: string,
 *   }
 * GET /api/admin/api-keys
 *   Returns: { hasMothersmmKey: boolean, mothersmmBaseUrl: string }
 */
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireAdmin, hashKey } from '@/lib/auth';
import { adminHandler } from '@/lib/admin-handler';

export const GET = adminHandler(async function GET() {
  await requireAdmin();
  const s = await db.adminSetting.findUnique({ where: { id: 'singleton' } });
  return NextResponse.json({
    hasMothersmmKey: !!s?.mothersmmApiKey,
    mothersmmBaseUrl: s?.mothersmmBaseUrl || 'https://mothersmm.com/adminapi/v2',
  });
});

export const PUT = adminHandler(async function PUT(req: NextRequest) {
  await requireAdmin();
  const body = await req.json();
  const data: any = {};
  if (typeof body.mothersmmApiKey === 'string' && body.mothersmmApiKey.trim() !== '') {
    data.mothersmmApiKey = body.mothersmmApiKey.trim();
  }
  if (typeof body.mothersmmBaseUrl === 'string' && body.mothersmmBaseUrl.trim() !== '') {
    data.mothersmmBaseUrl = body.mothersmmBaseUrl.trim();
  }
  if (typeof body.adminApiKey === 'string' && body.adminApiKey.trim().length >= 6) {
    data.apiKeyHash = hashKey(body.adminApiKey.trim());
  }
  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: 'No fields to update' }, { status: 400 });
  }
  const existing = await db.adminSetting.findUnique({ where: { id: 'singleton' } });
  if (existing) {
    await db.adminSetting.update({ where: { id: 'singleton' }, data });
  } else {
    await db.adminSetting.create({ data: { id: 'singleton', apiKeyHash: 'unset', ...data } });
  }
  return NextResponse.json({ ok: true });
});
