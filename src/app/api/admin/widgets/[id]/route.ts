import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { adminHandler } from '@/lib/admin-handler';

export const PUT = adminHandler(async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const body = await req.json();
  const data: any = {};
  for (const k of ['label', 'botName', 'brandColor', 'greetingMessage', 'allowedOrigins', 'isActive']) {
    if (k in body) data[k] = body[k];
  }
  const widget = await db.widget.update({ where: { id }, data });
  return NextResponse.json({ widget });
});

export const DELETE = adminHandler(async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  await db.widget.delete({ where: { id } });
  return NextResponse.json({ ok: true });
});
