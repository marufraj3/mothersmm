import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { adminHandler } from '@/lib/admin-handler';

export const GET = adminHandler(async function GET() {
  await requireAdmin();
  const [conversations, messages, widgets, pricingEntries] = await Promise.all([
    db.conversation.count(),
    db.message.count(),
    db.widget.count(),
    db.pricingEntry.count(),
  ]);
  const positiveFeedback = await db.message.count({ where: { feedback: 1 } });
  const negativeFeedback = await db.message.count({ where: { feedback: -1 } });
  return NextResponse.json({
    conversations, messages, widgets, pricingEntries,
    positiveFeedback, negativeFeedback,
  });
});
