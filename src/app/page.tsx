/**
 * Landing / Login / Admin Panel — single page.
 *
 * Behaviour:
 *   - On first visit: if AdminSetting is not configured → show SETUP screen (enter master API key).
 *   - Else if no admin cookie → show LOGIN screen.
 *   - Else → show ADMIN PANEL with tabs:
 *       • Dashboard  — basic stats
 *       • Settings   — bot name, color, greeting, suggestions, etc.
 *       • API Keys   — mothersmm API key + admin API key
 *       • Widgets    — manage public widget keys (data-key values)
 *       • Pricing    — service pricing catalog CRUD
 *       • Conversations — view chat history
 *       • Embed      — copy <script> tag for embedding
 */
'use client';

import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import {
  Bot, KeyRound, Globe, MessageSquare, DollarSign, Code, LogOut,
  Settings as SettingsIcon, LayoutDashboard, Plus, Trash2, Copy, Check, RefreshCw
} from 'lucide-react';

type AuthState = 'loading' | 'setup' | 'login' | 'authed';
type Tab = 'dashboard' | 'settings' | 'api-keys' | 'widgets' | 'pricing' | 'conversations' | 'embed';

export default function Home() {
  const [authState, setAuthState] = useState<AuthState>('loading');
  const [tab, setTab] = useState<Tab>('dashboard');
  const [setupKey, setSetupKey] = useState('');
  const [loginKey, setLoginKey] = useState('');

  // Check auth state on mount
  const checkAuth = useCallback(async () => {
    try {
      const r = await fetch('/api/admin/config');
      if (r.status === 401) {
        // Not authed — check if configured
        const r2 = await fetch('/api/admin/status').catch(() => null);
        if (r2 && r2.ok) {
          const s = await r2.json();
          setAuthState(s.configured ? 'login' : 'setup');
        } else {
          // _status endpoint doesn't exist; try login flow
          setAuthState('login');
        }
        return;
      }
      if (r.ok) {
        setAuthState('authed');
        return;
      }
      setAuthState('login');
    } catch {
      setAuthState('login');
    }
  }, []);

  useEffect(() => { checkAuth(); }, [checkAuth]);

  // ─── Setup (first time) ───────────────────────────────────────────
  async function handleSetup(e: React.FormEvent) {
    e.preventDefault();
    if (setupKey.length < 6) { toast.error('API key must be at least 6 characters'); return; }
    const r = await fetch('/api/admin/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ apiKey: setupKey }),
    });
    if (r.ok) { toast.success('Admin account created'); setAuthState('authed'); }
    else { toast.error('Failed to setup'); }
  }

  // ─── Login ────────────────────────────────────────────────────────
  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    const r = await fetch('/api/admin/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ apiKey: loginKey }),
    });
    if (r.ok) { toast.success('Logged in'); setAuthState('authed'); }
    else { const d = await r.json().catch(() => ({})); toast.error(d.error || 'Login failed'); }
  }

  async function handleLogout() {
    await fetch('/api/admin/logout', { method: 'POST' });
    setAuthState('login');
    toast.success('Logged out');
  }

  // ─── Loading ──────────────────────────────────────────────────────
  if (authState === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex items-center gap-3 text-slate-600">
          <RefreshCw className="w-5 h-5 animate-spin" />
          Loading…
        </div>
      </div>
    );
  }

  // ─── Setup ────────────────────────────────────────────────────────
  if (authState === 'setup') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-violet-50 to-slate-100 p-4">
        <Card className="w-full max-w-md">
          <CardHeader>
            <div className="w-12 h-12 rounded-xl bg-violet-600 text-white flex items-center justify-center mb-2">
              <Bot className="w-6 h-6" />
            </div>
            <CardTitle className="text-2xl">Welcome to MotherSMM Chatbot</CardTitle>
            <CardDescription>
              This is your first visit. Create a master admin API key — you'll use it to log in next time. Store it safely; we'll only keep a hash.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSetup} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="setup-key">Master Admin API Key</Label>
                <Input id="setup-key" type="password" value={setupKey} onChange={e => setSetupKey(e.target.value)}
                  placeholder="Pick a strong key (min 6 chars)" autoFocus />
              </div>
              <Button type="submit" className="w-full bg-violet-600 hover:bg-violet-700">Create admin & continue</Button>
            </form>
          </CardContent>
        </Card>
      </div>
    );
  }

  // ─── Login ────────────────────────────────────────────────────────
  if (authState === 'login') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-violet-50 to-slate-100 p-4">
        <Card className="w-full max-w-md">
          <CardHeader>
            <div className="w-12 h-12 rounded-xl bg-violet-600 text-white flex items-center justify-center mb-2">
              <Bot className="w-6 h-6" />
            </div>
            <CardTitle className="text-2xl">Admin Login</CardTitle>
            <CardDescription>Enter your master admin API key to access the panel.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="login-key">API Key</Label>
                <Input id="login-key" type="password" value={loginKey} onChange={e => setLoginKey(e.target.value)}
                  placeholder="Enter admin API key" autoFocus />
              </div>
              <Button type="submit" className="w-full bg-violet-600 hover:bg-violet-700">Log in</Button>
            </form>
          </CardContent>
        </Card>
      </div>
    );
  }

  // ─── Admin Panel ──────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="border-b bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-violet-600 text-white flex items-center justify-center">
              <Bot className="w-4 h-4" />
            </div>
            <div>
              <div className="font-semibold text-slate-900 text-sm">MotherSMM Chatbot</div>
              <div className="text-[10px] text-slate-500">Admin Panel</div>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={handleLogout}>
            <LogOut className="w-4 h-4 mr-1" /> Logout
          </Button>
        </div>
      </header>

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 py-6">
        <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
          <TabsList className="flex flex-wrap h-auto bg-white border p-1 rounded-xl mb-6">
            <TabsTrigger value="dashboard" className="gap-1.5"><LayoutDashboard className="w-4 h-4" /> Dashboard</TabsTrigger>
            <TabsTrigger value="settings" className="gap-1.5"><SettingsIcon className="w-4 h-4" /> Settings</TabsTrigger>
            <TabsTrigger value="api-keys" className="gap-1.5"><KeyRound className="w-4 h-4" /> API Keys</TabsTrigger>
            <TabsTrigger value="widgets" className="gap-1.5"><Code className="w-4 h-4" /> Widgets</TabsTrigger>
            <TabsTrigger value="pricing" className="gap-1.5"><DollarSign className="w-4 h-4" /> Pricing</TabsTrigger>
            <TabsTrigger value="conversations" className="gap-1.5"><MessageSquare className="w-4 h-4" /> Chats</TabsTrigger>
            <TabsTrigger value="embed" className="gap-1.5"><Globe className="w-4 h-4" /> Embed</TabsTrigger>
          </TabsList>

          <TabsContent value="dashboard"><DashboardTab /></TabsContent>
          <TabsContent value="settings"><SettingsTab /></TabsContent>
          <TabsContent value="api-keys"><ApiKeysTab /></TabsContent>
          <TabsContent value="widgets"><WidgetsTab /></TabsContent>
          <TabsContent value="pricing"><PricingTab /></TabsContent>
          <TabsContent value="conversations"><ConversationsTab /></TabsContent>
          <TabsContent value="embed"><EmbedTab /></TabsContent>
        </Tabs>
      </main>

      <footer className="border-t bg-white py-3">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 text-center text-xs text-slate-500">
          MotherSMM AI Chatbot — free, embeddable, powered by Gemini
        </div>
      </footer>
    </div>
  );
}

// ─── Dashboard Tab ────────────────────────────────────────────────────
function DashboardTab() {
  const [stats, setStats] = useState<{ conversations: number; messages: number; positiveFeedback: number; negativeFeedback: number; widgets: number; pricingEntries: number } | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const r = await fetch('/api/admin/dashboard');
        if (r.ok) setStats(await r.json());
      } catch {}
    })();
  }, []);

  const cards = [
    { label: 'Conversations', value: stats?.conversations ?? '—', icon: MessageSquare, color: 'bg-violet-100 text-violet-700' },
    { label: 'Messages', value: stats?.messages ?? '—', icon: Bot, color: 'bg-blue-100 text-blue-700' },
    { label: '👍 Positive', value: stats?.positiveFeedback ?? '—', icon: Check, color: 'bg-emerald-100 text-emerald-700' },
    { label: '👎 Negative', value: stats?.negativeFeedback ?? '—', icon: Trash2, color: 'bg-rose-100 text-rose-700' },
    { label: 'Widgets', value: stats?.widgets ?? '—', icon: Code, color: 'bg-amber-100 text-amber-700' },
    { label: 'Pricing entries', value: stats?.pricingEntries ?? '—', icon: DollarSign, color: 'bg-teal-100 text-teal-700' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-slate-900">Dashboard</h2>
        <p className="text-sm text-slate-500">Overview of your chatbot activity.</p>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {cards.map((c) => (
          <Card key={c.label}>
            <CardContent className="p-4">
              <div className={`w-9 h-9 rounded-lg ${c.color} flex items-center justify-center mb-2`}>
                <c.icon className="w-4 h-4" />
              </div>
              <div className="text-2xl font-bold text-slate-900">{c.value}</div>
              <div className="text-xs text-slate-500">{c.label}</div>
            </CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Quick start</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-slate-600 space-y-2">
          <p><strong>1.</strong> Add your <strong>motherssm Admin API key</strong> in the <em>API Keys</em> tab.</p>
          <p><strong>2.</strong> Create a <strong>widget public key</strong> (data-key value) in the <em>Widgets</em> tab.</p>
          <p><strong>3.</strong> Optionally curate service pricing in the <em>Pricing</em> tab.</p>
          <p><strong>4.</strong> Copy the <code>&lt;script&gt;</code> tag from the <em>Embed</em> tab and paste it into your website.</p>
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Settings Tab ─────────────────────────────────────────────────────
type Settings = {
  panelName: string; panelDomain: string; botName: string; widgetIconUrl: string;
  buttonIcon: string; buttonShape: string; brandColor: string;
  greetingMessage: string; greetingIntervalHours: number; showGreeting: boolean;
  suggestions: { text: string }[]; defaultLang: string; collectFeedback: boolean;
  mothersmmBaseUrl: string; hasMothersmmKey: boolean; configured: boolean;
};

function SettingsTab() {
  const [s, setS] = useState<Settings | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const r = await fetch('/api/admin/config');
    if (r.ok) setS(await r.json());
  }, []);
  useEffect(() => { load(); }, [load]);

  async function save() {
    if (!s) return;
    setSaving(true);
    try {
      await fetch('/api/admin/config', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(s),
      });
      toast.success('Settings saved');
    } catch (e: any) {
      toast.error(e.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  }

  if (!s) return <div className="text-slate-500 text-sm">Loading…</div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Settings</h2>
          <p className="text-sm text-slate-500">Customize your chatbot's appearance and behaviour.</p>
        </div>
        <Button onClick={save} disabled={saving} className="bg-violet-600 hover:bg-violet-700">
          {saving ? 'Saving…' : 'Save changes'}
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader><CardTitle className="text-base">Brand</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div>
              <Label>Panel name</Label>
              <Input value={s.panelName} onChange={e => setS({ ...s, panelName: e.target.value })} />
            </div>
            <div>
              <Label>Panel domain (for footer link)</Label>
              <Input value={s.panelDomain || ''} onChange={e => setS({ ...s, panelDomain: e.target.value })} placeholder="https://mothersmm.com" />
            </div>
            <div>
              <Label>Bot name (shown in header)</Label>
              <Input value={s.botName} onChange={e => setS({ ...s, botName: e.target.value })} />
            </div>
            <div>
              <Label>Widget icon URL (optional, replaces 🤖)</Label>
              <Input value={s.widgetIconUrl || ''} onChange={e => setS({ ...s, widgetIconUrl: e.target.value })} placeholder="https://example.com/bot.png" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Appearance</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div>
              <Label>Brand color</Label>
              <div className="flex gap-2 items-center">
                <input type="color" value={s.brandColor} onChange={e => setS({ ...s, brandColor: e.target.value })}
                  className="w-12 h-10 rounded border border-slate-200 cursor-pointer" />
                <Input value={s.brandColor} onChange={e => setS({ ...s, brandColor: e.target.value })} className="flex-1" />
              </div>
              <p className="text-xs text-slate-500 mt-1">Default: <code>#6c5ce7</code> (matches screenshot)</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Button icon</Label>
                <select className="w-full h-9 rounded-md border border-slate-200 px-3 text-sm"
                  value={s.buttonIcon} onChange={e => setS({ ...s, buttonIcon: e.target.value })}>
                  {['chat', 'message', 'headset', 'robot', 'heart', 'zap', 'help'].map(v => <option key={v} value={v}>{v}</option>)}
                </select>
              </div>
              <div>
                <Label>Button shape</Label>
                <select className="w-full h-9 rounded-md border border-slate-200 px-3 text-sm"
                  value={s.buttonShape} onChange={e => setS({ ...s, buttonShape: e.target.value })}>
                  {['circle', 'rounded', 'squircle', 'hexagon', 'diamond', 'bubble'].map(v => <option key={v} value={v}>{v}</option>)}
                </select>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Greeting</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <Label htmlFor="show-greet">Show greeting bubble</Label>
              <Switch id="show-greet" checked={s.showGreeting} onCheckedChange={(v) => setS({ ...s, showGreeting: v })} />
            </div>
            <div>
              <Label>Greeting message</Label>
              <Textarea rows={3} value={s.greetingMessage} onChange={e => setS({ ...s, greetingMessage: e.target.value })} />
            </div>
            <div>
              <Label>Re-show after (hours)</Label>
              <Input type="number" min={1} value={s.greetingIntervalHours}
                onChange={e => setS({ ...s, greetingIntervalHours: Number(e.target.value) || 24 })} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Suggestions</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <p className="text-xs text-slate-500">Quick-reply chips shown under the greeting. One per line.</p>
            <Textarea rows={6} value={s.suggestions.map(x => x.text).join('\n')}
              onChange={e => setS({ ...s, suggestions: e.target.value.split('\n').map(t => ({ text: t.trim() })).filter(x => x.text) })} />
            <div className="flex flex-wrap gap-1">
              {s.suggestions.map((sug, i) => <Badge key={i} variant="secondary">{sug.text}</Badge>)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Behaviour</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div>
              <Label>Default language</Label>
              <select className="w-full h-9 rounded-md border border-slate-200 px-3 text-sm"
                value={s.defaultLang} onChange={e => setS({ ...s, defaultLang: e.target.value })}>
                {['en', 'bn', 'ar', 'hi', 'vi', 'th', 'zh', 'ja', 'ko', 'es', 'fr', 'de', 'pt', 'ru', 'tr', 'it', 'id', 'ms', 'nl', 'pl', 'uk', 'fa', 'ur'].map(v => <option key={v} value={v}>{v}</option>)}
              </select>
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="fb">Collect 👍/👎 feedback</Label>
              <Switch id="fb" checked={s.collectFeedback} onCheckedChange={(v) => setS({ ...s, collectFeedback: v })} />
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// ─── API Keys Tab ─────────────────────────────────────────────────────
function ApiKeysTab() {
  const [hasKey, setHasKey] = useState<boolean | null>(null);
  const [baseUrl, setBaseUrl] = useState('');
  const [mothersmmKey, setMothersmmKey] = useState('');
  const [adminKey, setAdminKey] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const r = await fetch('/api/admin/api-keys');
    if (r.ok) {
      const d = await r.json();
      setHasKey(d.hasMothersmmKey);
      setBaseUrl(d.mothersmmBaseUrl);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  async function save() {
    setSaving(true);
    try {
      const body: any = { mothersmmBaseUrl: baseUrl };
      if (mothersmmKey) body.mothersmmApiKey = mothersmmKey;
      if (adminKey) body.adminApiKey = adminKey;
      await fetch('/api/admin/api-keys', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      toast.success('Keys updated');
      setMothersmmKey(''); setAdminKey('');
      load();
    } catch (e: any) {
      toast.error(e.message || 'Save failed');
    } finally { setSaving(false); }
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-xl font-semibold text-slate-900">API Keys</h2>
        <p className="text-sm text-slate-500">Stored encrypted in DB; never exposed to browser.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">motherssm Admin API</CardTitle>
          <CardDescription>Used by the bot to query orders, payments, tickets.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center gap-2">
            <Badge variant={hasKey ? 'default' : 'destructive'}>
              {hasKey ? '✓ Key set' : '✗ No key'}
            </Badge>
            {hasKey && <span className="text-xs text-slate-500">Leave the field below blank to keep the existing key.</span>}
          </div>
          <div>
            <Label>API base URL</Label>
            <Input value={baseUrl} onChange={e => setBaseUrl(e.target.value)} placeholder="https://mothersmm.com/adminapi/v2" />
          </div>
          <div>
            <Label>motherssm API key (X-API-Key)</Label>
            <Input type="password" value={mothersmmKey} onChange={e => setMothersmmKey(e.target.value)} placeholder="Paste your panel API key" />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Admin login key</CardTitle>
          <CardDescription>Change the master key used to log into this panel.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div>
            <Label>New admin key (min 6 chars)</Label>
            <Input type="password" value={adminKey} onChange={e => setAdminKey(e.target.value)} placeholder="Leave blank to keep current" />
          </div>
        </CardContent>
      </Card>

      <Button onClick={save} disabled={saving} className="bg-violet-600 hover:bg-violet-700">
        {saving ? 'Saving…' : 'Save keys'}
      </Button>
    </div>
  );
}

// ─── Widgets Tab ──────────────────────────────────────────────────────
type Widget = {
  id: string; publicKey: string; label: string; botName: string | null;
  brandColor: string | null; greetingMessage: string | null;
  allowedOrigins: string | null; isActive: boolean; createdAt: string;
};

function WidgetsTab() {
  const [widgets, setWidgets] = useState<Widget[]>([]);
  const [newKey, setNewKey] = useState('');
  const [newLabel, setNewLabel] = useState('');

  const load = useCallback(async () => {
    const r = await fetch('/api/admin/widgets');
    if (r.ok) setWidgets((await r.json()).widgets);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function create() {
    if (!newKey.trim()) { toast.error('Public key required'); return; }
    const r = await fetch('/api/admin/widgets', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ publicKey: newKey.trim(), label: newLabel.trim() || 'Widget' }),
    });
    if (r.ok) {
      toast.success('Widget created');
      setNewKey(''); setNewLabel('');
      load();
    } else {
      const d = await r.json().catch(() => ({}));
      toast.error(d.error || 'Failed');
    }
  }

  async function toggle(id: string, current: boolean) {
    await fetch(`/api/admin/widgets/${id}`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive: !current }),
    });
    load();
  }

  async function remove(id: string) {
    if (!confirm('Delete this widget? All its conversations will be lost.')) return;
    await fetch(`/api/admin/widgets/${id}`, { method: 'DELETE' });
    load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-slate-900">Widgets</h2>
        <p className="text-sm text-slate-500">Each widget has its own public key (the <code>data-key</code> value).</p>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Create new widget</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Input placeholder="Public key (e.g. mothersmm2026)" value={newKey} onChange={e => setNewKey(e.target.value)} />
          <Input placeholder="Label (e.g. main site)" value={newLabel} onChange={e => setNewLabel(e.target.value)} />
          <Button onClick={create} className="bg-violet-600 hover:bg-violet-700"><Plus className="w-4 h-4 mr-1" /> Create</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Existing widgets ({widgets.length})</CardTitle></CardHeader>
        <CardContent className="p-0">
          {widgets.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">No widgets yet. Create one above.</div>
          ) : (
            <div className="divide-y">
              {widgets.map((w) => (
                <div key={w.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-medium text-slate-900">{w.publicKey}</span>
                      <Badge variant={w.isActive ? 'default' : 'secondary'}>{w.isActive ? 'Active' : 'Inactive'}</Badge>
                    </div>
                    <div className="text-xs text-slate-500">{w.label} · {new Date(w.createdAt).toLocaleString()}</div>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => toggle(w.id, w.isActive)}>
                      {w.isActive ? 'Disable' : 'Enable'}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => remove(w.id)}>
                      <Trash2 className="w-4 h-4 text-rose-600" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Pricing Tab ──────────────────────────────────────────────────────
type Pricing = {
  id: string; category: string; serviceName: string; serviceId: number | null;
  pricePer1000: number; minOrder: number; maxOrder: number; averageTime: string;
  description: string | null; tags: string | null; isActive: boolean;
};

function PricingTab() {
  const [entries, setEntries] = useState<Pricing[]>([]);
  const [form, setForm] = useState<Partial<Pricing>>({
    category: '', serviceName: '', pricePer1000: 0, minOrder: 10, maxOrder: 50000,
    averageTime: '0-1 hours', description: '', tags: '', isActive: true,
  });

  const load = useCallback(async () => {
    const r = await fetch('/api/admin/pricing');
    if (r.ok) setEntries((await r.json()).entries);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function create() {
    if (!form.category || !form.serviceName) { toast.error('Category and service name required'); return; }
    const r = await fetch('/api/admin/pricing', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    if (r.ok) { toast.success('Added'); setForm({ category: '', serviceName: '', pricePer1000: 0, minOrder: 10, maxOrder: 50000, averageTime: '0-1 hours', description: '', tags: '', isActive: true }); load(); }
  }

  async function remove(id: string) {
    await fetch(`/api/admin/pricing/${id}`, { method: 'DELETE' });
    load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-slate-900">Service Pricing Catalog</h2>
        <p className="text-sm text-slate-500">Since the motherssm Admin API has no /services endpoint, add curated entries here. The bot will search these when users ask about pricing.</p>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Add entry</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <Input placeholder="Category (e.g. Instagram Followers)" value={form.category || ''} onChange={e => setForm({ ...form, category: e.target.value })} />
          <Input placeholder="Service name" value={form.serviceName || ''} onChange={e => setForm({ ...form, serviceName: e.target.value })} />
          <Input type="number" step="0.01" placeholder="Price per 1000" value={form.pricePer1000 ?? 0} onChange={e => setForm({ ...form, pricePer1000: Number(e.target.value) })} />
          <Input type="number" placeholder="Min order" value={form.minOrder ?? 10} onChange={e => setForm({ ...form, minOrder: Number(e.target.value) })} />
          <Input type="number" placeholder="Max order" value={form.maxOrder ?? 50000} onChange={e => setForm({ ...form, maxOrder: Number(e.target.value) })} />
          <Input placeholder="Avg time (e.g. 0-1 hours)" value={form.averageTime || ''} onChange={e => setForm({ ...form, averageTime: e.target.value })} />
          <Input placeholder="Tags (comma separated)" value={form.tags || ''} onChange={e => setForm({ ...form, tags: e.target.value })} />
          <Input placeholder="Description" value={form.description || ''} onChange={e => setForm({ ...form, description: e.target.value })} />
          <Button onClick={create} className="bg-violet-600 hover:bg-violet-700"><Plus className="w-4 h-4 mr-1" /> Add</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Catalog ({entries.length})</CardTitle></CardHeader>
        <CardContent className="p-0">
          {entries.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">No entries yet.</div>
          ) : (
            <div className="max-h-96 overflow-y-auto divide-y">
              {entries.map((e) => (
                <div key={e.id} className="p-3 flex items-start justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <div className="font-medium text-slate-900">{e.serviceName}</div>
                    <div className="text-xs text-slate-500">{e.category} · ${e.pricePer1000}/1000 · min {e.minOrder} · max {e.maxOrder} · ~{e.averageTime}</div>
                    {e.tags && <div className="text-xs text-slate-400 mt-1">Tags: {e.tags}</div>}
                  </div>
                  <Button size="sm" variant="ghost" onClick={() => remove(e.id)}><Trash2 className="w-4 h-4 text-rose-600" /></Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Conversations Tab ────────────────────────────────────────────────
type Conversation = {
  id: string; sessionToken: string; visitorLang: string | null;
  visitorCountry: string | null; messageCount: number; feedbackScore: number;
  lastMessageAt: string; createdAt: string; widget: { publicKey: string; label: string };
};

function ConversationsTab() {
  const [items, setItems] = useState<Conversation[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [messages, setMessages] = useState<any[]>([]);

  const load = useCallback(async () => {
    const r = await fetch('/api/admin/conversations?limit=100');
    if (r.ok) setItems((await r.json()).items);
  }, []);
  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!selected) { setMessages([]); return; }
    (async () => {
      const r = await fetch(`/api/admin/conversations/${selected}`);
      if (r.ok) {
        const d = await r.json();
        setMessages(d.conversation.messages);
      }
    })();
  }, [selected]);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold text-slate-900">Conversations</h2>
        <p className="text-sm text-slate-500">Recent visitor chats across all widgets.</p>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-1">
          <CardHeader><CardTitle className="text-base">List ({items.length})</CardTitle></CardHeader>
          <CardContent className="p-0">
            <div className="max-h-[70vh] overflow-y-auto divide-y">
              {items.map((c) => (
                <button key={c.id} onClick={() => setSelected(c.id)}
                  className={`w-full text-left p-3 hover:bg-slate-50 ${selected === c.id ? 'bg-violet-50' : ''}`}>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono text-slate-500">{c.widget.publicKey}</span>
                    <span className="text-xs text-slate-400">{new Date(c.lastMessageAt).toLocaleDateString()}</span>
                  </div>
                  <div className="text-sm font-medium text-slate-900">{c.messageCount} msgs · score {c.feedbackScore}</div>
                  <div className="text-xs text-slate-400">{c.visitorLang || '—'} · {c.visitorCountry || '—'}</div>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader><CardTitle className="text-base">Messages</CardTitle></CardHeader>
          <CardContent>
            {!selected ? (
              <div className="text-sm text-slate-500 text-center py-8">Select a conversation to view messages.</div>
            ) : (
              <div className="max-h-[70vh] overflow-y-auto space-y-3">
                {messages.map((m) => (
                  <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[80%] rounded-2xl p-3 text-sm ${
                      m.role === 'user' ? 'bg-violet-600 text-white' :
                      m.role === 'assistant' ? 'bg-slate-100 text-slate-900' :
                      'bg-amber-100 text-amber-900 text-xs italic'
                    }`}>
                      <div className="whitespace-pre-wrap">{m.content}</div>
                      {m.feedback !== null && m.feedback !== undefined && (
                        <div className="text-xs mt-1 opacity-70">{m.feedback > 0 ? '👍' : '👎'}</div>
                      )}
                      <div className="text-[10px] opacity-50 mt-1">{new Date(m.createdAt).toLocaleString()}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// ─── Embed Tab ────────────────────────────────────────────────────────
function EmbedTab() {
  const [widgets, setWidgets] = useState<Widget[]>([]);
  const [selected, setSelected] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    (async () => {
      const r = await fetch('/api/admin/widgets');
      if (r.ok) {
        const ws: Widget[] = (await r.json()).widgets;
        setWidgets(ws);
        if (ws.length > 0) setSelected(ws[0].publicKey);
      }
    })();
  }, []);

  const embedCode = selected
    ? `<script src="${typeof window !== 'undefined' ? window.location.origin : 'https://YOUR-DOMAIN'}/chatbot/widget.js" data-key="${selected}" async></script>`
    : '';

  async function copy() {
    try {
      await navigator.clipboard.writeText(embedCode);
      setCopied(true);
      toast.success('Copied!');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Copy failed');
    }
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-xl font-semibold text-slate-900">Embed</h2>
        <p className="text-sm text-slate-500">Paste this snippet into any website's HTML.</p>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Pick widget</CardTitle></CardHeader>
        <CardContent>
          {widgets.length === 0 ? (
            <p className="text-sm text-slate-500">No widgets yet. Create one in the Widgets tab.</p>
          ) : (
            <select className="w-full h-9 rounded-md border border-slate-200 px-3 text-sm"
              value={selected} onChange={e => setSelected(e.target.value)}>
              {widgets.map(w => <option key={w.id} value={w.publicKey}>{w.publicKey} — {w.label}</option>)}
            </select>
          )}
        </CardContent>
      </Card>

      {embedCode && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">Embed code</CardTitle>
              <Button size="sm" variant="outline" onClick={copy}>
                {copied ? <><Check className="w-4 h-4 mr-1" /> Copied</> : <><Copy className="w-4 h-4 mr-1" /> Copy</>}
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <pre className="bg-slate-900 text-slate-100 p-4 rounded-lg text-xs overflow-x-auto"><code>{embedCode}</code></pre>
            <p className="text-xs text-slate-500 mt-3">
              Paste this right before the closing <code>&lt;/body&gt;</code> tag. The widget will appear as a floating chat bubble in the bottom-right corner.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
