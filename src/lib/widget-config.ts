/**
 * Resolve the effective settings for a widget request.
 *
 * Priority:
 *   1. Per-widget overrides (Widget table)
 *   2. Global defaults (AdminSetting)
 */
import { db } from './db';

export interface WidgetConfig {
  publicKey: string;
  botName: string;
  widgetIconUrl: string | null;
  buttonIcon: string;
  buttonShape: string;
  brandColor: string;
  greetingMessage: string;
  greetingIntervalHours: number;
  showGreeting: boolean;
  suggestions: { text: string }[];
  defaultLang: string;
  collectFeedback: boolean;
  panelName: string;
  panelDomain: string | null;
  apiBase: string; // base URL of THIS app (so widget can call /api/chatbot/...)
}

export async function resolveWidgetConfig(publicKey: string, apiBase: string): Promise<WidgetConfig | null> {
  const widget = await db.widget.findUnique({ where: { publicKey } });
  if (!widget || !widget.isActive) return null;

  const settings = await db.adminSetting.findUnique({ where: { id: 'singleton' } });
  if (!settings) return null;

  let suggestions: { text: string }[] = [];
  try {
    suggestions = JSON.parse(settings.suggestionsJson || '[]');
  } catch {
    suggestions = [];
  }

  return {
    publicKey: widget.publicKey,
    botName: widget.botName || settings.botName,
    widgetIconUrl: settings.widgetIconUrl,
    buttonIcon: settings.buttonIcon,
    buttonShape: settings.buttonShape,
    brandColor: widget.brandColor || settings.brandColor,
    greetingMessage: widget.greetingMessage || settings.greetingMessage,
    greetingIntervalHours: settings.greetingIntervalHours,
    showGreeting: settings.showGreeting,
    suggestions,
    defaultLang: settings.defaultLang,
    collectFeedback: settings.collectFeedback,
    panelName: settings.panelName,
    panelDomain: settings.panelDomain,
    apiBase,
  };
}
