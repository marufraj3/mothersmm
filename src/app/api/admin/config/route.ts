/**
 * GET  /api/admin/config      — return current AdminSetting (apiKeyHash redacted)
 * PUT  /api/admin/config      — update AdminSetting fields
 */
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireAdmin, isConfigured } from '@/lib/auth';
import { adminHandler } from '@/lib/admin-handler';

export const GET = adminHandler(async function GET() {
  await requireAdmin();
  const s = await db.adminSetting.findUnique({ where: { id: 'singleton' } });
  if (!s) {
    return NextResponse.json({});
  }
  return NextResponse.json({
    panelName: s.panelName,
    panelDomain: s.panelDomain,
    botName: s.botName,
    widgetIconUrl: s.widgetIconUrl,
    buttonIcon: s.buttonIcon,
    buttonShape: s.buttonShape,
    brandColor: s.brandColor,
    greetingMessage: s.greetingMessage,
    greetingIntervalHours: s.greetingIntervalHours,
    showGreeting: s.showGreeting,
    suggestions: JSON.parse(s.suggestionsJson || '[]'),
    defaultLang: s.defaultLang,
    collectFeedback: s.collectFeedback,
    mothersmmBaseUrl: s.mothersmmBaseUrl,
    hasMothersmmKey: !!s.mothersmmApiKey,
    configured: await isConfigured(),
  });
});

export const PUT = adminHandler(async function PUT(req: NextRequest) {
  await requireAdmin();
  const body = await req.json();
  const allowed = [
    'panelName', 'panelDomain', 'botName', 'widgetIconUrl', 'buttonIcon',
    'buttonShape', 'brandColor', 'greetingMessage', 'greetingIntervalHours',
    'showGreeting', 'defaultLang', 'collectFeedback', 'mothersmmBaseUrl',
  ];
  const data: any = {};
  for (const k of allowed) {
    if (k in body) data[k] = body[k];
  }
  if ('suggestions' in body) {
    data.suggestionsJson = JSON.stringify(body.suggestions || []);
  }
  if ('greetingIntervalHours' in body) {
    data.greetingIntervalHours = Number(body.greetingIntervalHours) || 24;
  }
  // Use update-only path; the singleton is always created by /api/admin/login first.
  // If for some reason it doesn't exist, create with a dummy hash the admin will replace later.
  const existing = await db.adminSetting.findUnique({ where: { id: 'singleton' } });
  let updated;
  if (existing) {
    updated = await db.adminSetting.update({ where: { id: 'singleton' }, data });
  } else {
    updated = await db.adminSetting.create({
      data: { id: 'singleton', apiKeyHash: 'unset', ...data },
    });
  }
  return NextResponse.json({ ok: true, updated: updated.id });
});
