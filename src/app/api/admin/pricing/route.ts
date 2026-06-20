import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { adminHandler } from '@/lib/admin-handler';

export const GET = adminHandler(async function GET() {
  await requireAdmin();
  const entries = await db.pricingEntry.findMany({ orderBy: { category: 'asc' } });
  return NextResponse.json({ entries });
});

export const POST = adminHandler(async function POST(req: NextRequest) {
  await requireAdmin();
  const body = await req.json();
  if (!body.serviceName || !body.category) {
    return NextResponse.json({ error: 'serviceName and category required' }, { status: 400 });
  }
  const entry = await db.pricingEntry.create({
    data: {
      category: body.category,
      serviceName: body.serviceName,
      serviceId: body.serviceId ?? null,
      pricePer1000: Number(body.pricePer1000) || 0,
      minOrder: Number(body.minOrder) || 10,
      maxOrder: Number(body.maxOrder) || 50000,
      averageTime: body.averageTime || '0-1 hours',
      description: body.description || null,
      tags: body.tags || null,
      isActive: body.isActive !== false,
    },
  });
  return NextResponse.json({ entry });
});
