import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { adminHandler } from '@/lib/admin-handler';

export const PUT = adminHandler(async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const body = await req.json();
  const data: any = {};
  for (const k of ['category', 'serviceName', 'serviceId', 'pricePer1000', 'minOrder', 'maxOrder', 'averageTime', 'description', 'tags', 'isActive']) {
    if (k in body) data[k] = body[k];
  }
  if ('pricePer1000' in data) data.pricePer1000 = Number(data.pricePer1000) || 0;
  if ('minOrder' in data) data.minOrder = Number(data.minOrder) || 0;
  if ('maxOrder' in data) data.maxOrder = Number(data.maxOrder) || 0;
  if ('serviceId' in data) data.serviceId = data.serviceId ? Number(data.serviceId) : null;
  const entry = await db.pricingEntry.update({ where: { id }, data });
  return NextResponse.json({ entry });
});

export const DELETE = adminHandler(async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  await db.pricingEntry.delete({ where: { id } });
  return NextResponse.json({ ok: true });
});
