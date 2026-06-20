import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { adminHandler } from '@/lib/admin-handler';

export const GET = adminHandler(async function GET(req: NextRequest) {
  await requireAdmin();
  const url = req.nextUrl;
  const widgetId = url.searchParams.get('widgetId') || undefined;
  const limit = Math.min(Number(url.searchParams.get('limit') || 50), 200);
  const offset = Number(url.searchParams.get('offset') || 0);
  const [items, total] = await Promise.all([
    db.conversation.findMany({
      where: widgetId ? { widgetId } : undefined,
      orderBy: { lastMessageAt: 'desc' },
      take: limit,
      skip: offset,
      include: { widget: { select: { publicKey: true, label: true } } },
    }),
    db.conversation.count({ where: widgetId ? { widgetId } : undefined }),
  ]);
  return NextResponse.json({ items, total });
});
