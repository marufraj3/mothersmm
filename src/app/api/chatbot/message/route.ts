/**
 * POST /api/chatbot/message
 *
 * Body: {
 *   publicKey:   string,
 *   sessionToken?: string,  // optional; will be created if absent
 *   message:     string,
 *   lang:        string,    // ISO 2-letter
 *   visitor:     { ip?, lang?, userAgent?, country? }
 * }
 *
 * Returns: {
 *   sessionToken: string,
 *   reply: string,
 *   messageId: string,
 *   suggestions?: [{text}],
 *   mode: 'bot',
 *   latencyMs?: number
 * }
 *
 * Internally: loads chat history, calls Gemini with function calling,
 * dispatches any tool calls (orders, payments, tickets, pricing, etc.),
 * persists the turn, returns reply.
 */
import { NextRequest, NextResponse } from 'next/server';
import { nanoid } from 'nanoid';
import { db } from '@/lib/db';
import { runChat, type ChatTurn } from '@/lib/gemini';
import { resolveWidgetConfig } from '@/lib/widget-config';

export async function POST(req: NextRequest) {
  const t0 = Date.now();
  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }
  const { publicKey, message, sessionToken, lang, visitor } = body || {};
  if (!publicKey || typeof publicKey !== 'string') {
    return NextResponse.json({ error: 'Missing publicKey' }, { status: 400 });
  }
  if (!message || typeof message !== 'string' || message.trim().length === 0) {
    return NextResponse.json({ error: 'Missing message' }, { status: 400 });
  }

  const widget = await db.widget.findUnique({ where: { publicKey } });
  if (!widget || !widget.isActive) {
    return NextResponse.json({ error: 'Invalid or inactive widget' }, { status: 404 });
  }

  // Find or create Conversation
  let conversation = sessionToken
    ? await db.conversation.findUnique({ where: { sessionToken } })
    : null;
  if (!conversation) {
    conversation = await db.conversation.create({
      data: {
        widgetId: widget.id,
        sessionToken: nanoid(24),
        visitorIp: visitor?.ip || null,
        visitorLang: lang || visitor?.lang || null,
        visitorUserAgent: visitor?.userAgent || null,
        visitorCountry: visitor?.country || null,
      },
    });
  }

  // Persist user message
  const userMsg = await db.message.create({
    data: {
      conversationId: conversation.id,
      role: 'user',
      content: message,
    },
  });

  // Build chat history (last 20 turns) — skip system role, Gemini only wants user/model
  const recent = await db.message.findMany({
    where: { conversationId: conversation.id, role: { in: ['user', 'assistant'] } },
    orderBy: { createdAt: 'asc' },
    take: 20,
  });
  const history: ChatTurn[] = recent.slice(0, -1).map((m) => ({
    role: m.role === 'user' ? 'user' : 'model',
    content: m.content,
  }));

  // Run Gemini (with function calling)
  let reply: string;
  let toolsUsed: string[] = [];
  let latencyMs = 0;
  try {
    history.push({ role: 'user', content: message });
    const result = await runChat(history);
    reply = result.reply;
    toolsUsed = result.toolsUsed;
    latencyMs = result.latencyMs;
  } catch (err: any) {
    reply = `⚠️ Sorry, I'm having trouble right now. ${err.message || 'Please try again in a moment.'}`;
  }

  // Persist assistant reply
  const assistantMsg = await db.message.create({
    data: {
      conversationId: conversation.id,
      role: 'assistant',
      content: reply,
      toolsUsed: toolsUsed.length > 0 ? JSON.stringify(toolsUsed) : null,
      latencyMs,
    },
  });

  // Update conversation summary
  await db.conversation.update({
    where: { id: conversation.id },
    data: {
      messageCount: { increment: 2 },
      lastMessageAt: new Date(),
      updatedAt: new Date(),
    },
  });

  // Resolve suggestion chips from widget config (could be dynamic later)
  const cfg = await resolveWidgetConfig(publicKey, req.nextUrl.origin);

  return NextResponse.json({
    sessionToken: conversation.sessionToken,
    reply,
    messageId: assistantMsg.id,
    suggestions: cfg?.suggestions || [],
    mode: 'bot',
    latencyMs: Date.now() - t0,
  });
}
