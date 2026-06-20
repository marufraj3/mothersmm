import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { adminHandler } from '@/lib/admin-handler';

export const GET = adminHandler(async function GET() {
  await requireAdmin();
  const widgets = await db.widget.findMany({ orderBy: { createdAt: 'desc' } });
  return NextResponse.json({ widgets });
});

export const POST = adminHandler(async function POST(req: NextRequest) {
  await requireAdmin();
  const body = await req.json();
  if (!body.publicKey || typeof body.publicKey !== 'string' || body.publicKey.length < 3) {
    return NextResponse.json({ error: 'publicKey must be at least 3 chars' }, { status: 400 });
  }
  const existing = await db.widget.findUnique({ where: { publicKey: body.publicKey } });
  if (existing) {
    return NextResponse.json({ error: 'publicKey already exists' }, { status: 409 });
  }
  const widget = await db.widget.create({
    data: {
      publicKey: body.publicKey,
      label: body.label || 'Widget',
      botName: body.botName || null,
      brandColor: body.brandColor || null,
      greetingMessage: body.greetingMessage || null,
      allowedOrigins: body.allowedOrigins || null,
      isActive: true,
    },
  });
  return NextResponse.json({ widget });
});
