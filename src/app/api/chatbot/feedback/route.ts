/**
 * POST /api/chatbot/feedback
 * Body: { publicKey, messageId, feedback: +1 | -1, sessionToken }
 */
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function POST(req: NextRequest) {
  const { publicKey, messageId, feedback, sessionToken } = await req.json().catch(() => ({}));
  if (!publicKey || !messageId) {
    return NextResponse.json({ error: 'Missing params' }, { status: 400 });
  }
  if (feedback !== 1 && feedback !== -1) {
    return NextResponse.json({ error: 'Invalid feedback value' }, { status: 400 });
  }
  const widget = await db.widget.findUnique({ where: { publicKey } });
  if (!widget) return NextResponse.json({ error: 'Invalid widget' }, { status: 404 });

  const conv = sessionToken
    ? await db.conversation.findUnique({ where: { sessionToken } })
    : null;
  if (!conv || conv.widgetId !== widget.id) {
    return NextResponse.json({ error: 'Invalid session' }, { status: 404 });
  }

  const msg = await db.message.findUnique({ where: { id: messageId } });
  if (!msg || msg.conversationId !== conv.id) {
    return NextResponse.json({ error: 'Message not found' }, { status: 404 });
  }

  const prevFeedback = msg.feedback || 0;
  await db.message.update({
    where: { id: messageId },
    data: { feedback },
  });
  // Update conversation aggregate
  await db.conversation.update({
    where: { id: conv.id },
    data: { feedbackScore: { increment: feedback - prevFeedback } },
  });

  return NextResponse.json({ ok: true });
}
