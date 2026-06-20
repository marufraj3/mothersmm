/**
 * GET /api/chatbot/init?key=PUBLIC_KEY
 *
 * Returns the widget configuration so the embedded widget.js can render
 * without needing to know anything about the panel.
 */
import { NextRequest, NextResponse } from 'next/server';
import { resolveWidgetConfig } from '@/lib/widget-config';

export async function GET(req: NextRequest) {
  const key = req.nextUrl.searchParams.get('key');
  if (!key) {
    return NextResponse.json({ error: 'Missing key parameter' }, { status: 400 });
  }
  const origin = req.nextUrl.origin;
  const cfg = await resolveWidgetConfig(key, origin);
  if (!cfg) {
    return NextResponse.json({ error: 'Invalid or inactive widget key' }, { status: 404 });
  }
  return NextResponse.json(cfg, {
    headers: { 'Cache-Control': 'no-store' },
  });
}
