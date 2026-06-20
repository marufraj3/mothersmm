/**
 * POST /api/chatbot/history
 * Body: { publicKey, sessionToken }
 * Returns: { messages: [{ id, role, content, createdAt }] }
 */
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function POST(req: NextRequest) {
  const { publicKey, sessionToken } = await req.json().catch(() => ({}));
  if (!publicKey || !sessionToken) {
    return NextResponse.json({ error: 'Missing publicKey or sessionToken' }, { status: 400 });
  }
  const widget = await db.widget.findUnique({ where: { publicKey } });
  if (!widget) return NextResponse.json({ error: 'Invalid widget' }, { status: 404 });

  const conv = await db.conversation.findUnique({
    where: { sessionToken },
    include: {
      messages: {
        orderBy: { createdAt: 'asc' },
        take: 200,
      },
    },
  });
  if (!conv || conv.widgetId !== widget.id) {
    return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
  }
  return NextResponse.json({
    messages: conv.messages.map((m) => ({
      id: m.id,
      role: m.role,
      content: m.content,
      createdAt: m.createdAt.toISOString(),
    })),
  });
}
