# MotherSMM AI Chatbot Widget

A **free**, **embeddable**, **multi-language** AI chatbot for SMM panels. Built with Next.js 16 + Google Gemini + motherssm Admin API.

## ✨ Features

- 🤖 **AI-powered** — Uses Gemini 1.5 Flash with function calling to answer questions about orders, payments, tickets, and service pricing
- 🌍 **Multi-language** — 25+ UI languages auto-detected from browser/HTML
- 🎨 **Customizable** — Brand color, bot name, greeting, suggestion chips — all from admin panel
- 🔌 **Embeddable** — Single `<script>` tag works on any website
- 🆓 **Free stack** — Vercel hosting + Gemini free tier + SQLite
- 🔒 **Secure** — motherssm API key never exposed to browser; admin auth via hashed key + JWT cookie
- 💬 **Persistent** — Chat history saved per visitor (localStorage session token)
- 👍 **Feedback** — Optional 👍/👎 buttons on every bot reply

## 🚀 Quick Start

### 1. Install dependencies
```bash
bun install
```

### 2. Set environment variables
```bash
cp .env.example .env
# Edit .env and set GEMINI_API_KEY (optional but recommended) and ADMIN_JWT_SECRET
```

Get a free Gemini API key from https://aistudio.google.com/app/apikey

### 3. Push the database
```bash
bun run db:push
```

### 4. Run the dev server
```bash
bun run dev
```

Visit `http://localhost:3000` — you'll see the **first-time setup screen**. Enter a master admin API key (e.g. `mothersmm2026`). This becomes your login password.

### 5. Configure in admin panel

Go through the tabs:

1. **API Keys** → paste your mothersmm Admin API key (X-API-Key from your panel)
2. **Widgets** → create a public key like `mothersmm2026` (this will be the `data-key` value)
3. **Pricing** → optionally add curated service pricing entries (since motherssm Admin API has no `/services` endpoint)
4. **Settings** → customize bot name, brand color, greeting message, suggestion chips

### 6. Embed on your website

Copy from the **Embed** tab and paste before `</body>`:

```html
<script src="https://YOUR-DOMAIN/chatbot/widget.js" data-key="mothersmm2026" async></script>
```

## 🧪 Demo

Visit `/demo` on your running server — it loads the widget on a sample dark-themed page so you can test it.

## 🏗️ Architecture

```
src/
├── app/
│   ├── api/
│   │   ├── chatbot/      ← Public widget API (init, message, history, feedback)
│   │   └── admin/        ← Protected admin API (config, api-keys, widgets, pricing, conversations)
│   ├── admin/            ← (route-friendly admin pages — see page.tsx for SPA version)
│   ├── demo/             ← Live widget demo page
│   └── page.tsx          ← Admin panel SPA (login → dashboard → settings → ...)
├── lib/
│   ├── gemini.ts         ← Gemini client with function-calling tools + rule-based fallback
│   ├── mothersmm.ts      ← mothersmm Admin API v2 wrapper (all 20 endpoints)
│   ├── auth.ts           ← Admin login, JWT cookies, hashed API key
│   ├── widget-config.ts  ← Per-widget config resolver
│   └── admin-handler.ts  ← Error-to-HTTP wrapper for admin routes
└── public/chatbot/widget.js  ← Embeddable widget (vanilla JS, framework-free)
```

## 🛠️ Bot capabilities (Gemini function-calling tools)

| Tool | What it does |
|------|--------------|
| `getOrder(orderId)` | Get full details of one order |
| `listOrders({status, user, limit})` | Recent orders with filters |
| `listPayments({username, status, method, limit})` | Payment history |
| `getUser({username, email})` | User account details |
| `getTicket(ticketId)` | Single ticket view |
| `listTickets({user, status})` | Ticket list |
| `createTicket({username, subject, message})` | Open new ticket |
| `getPricingEntry(query)` | Search admin-curated pricing catalog |
| `calculateCost({pricePer1000, quantity})` | Quick cost calculator |

## 🚢 Deploy to Vercel

1. Push this repo to GitHub
2. Import on Vercel
3. Set environment variables: `GEMINI_API_KEY`, `ADMIN_JWT_SECRET`, `DATABASE_URL`
4. Deploy — Vercel auto-detects Next.js
5. After deploy, visit your domain — first-time setup screen will appear

For database, you can keep SQLite (file-based, ephemeral on Vercel) for testing, or switch to Vercel Postgres for production:
1. Change `provider` to `"postgresql"` in `prisma/schema.prisma`
2. Add Vercel Postgres to your project
3. `bun run db:push`

## 🔒 Security notes

- The mothersmm Admin API key is stored in DB (plaintext — needed for server-side calls). Consider encrypting at rest if your hosting doesn't already.
- The admin login key is stored as a SHA-256 hash.
- JWT cookies are HTTP-only, SameSite=Lax, Secure in production.
- Widget public keys (`data-key`) are not secrets — they're identifiers. The mothersmm key is never sent to the browser.
- Add CORS / rate limiting in `vercel.json` for production.

## 🆓 Free tier limits

- **Gemini 1.5 Flash**: 15 RPM, 1M tokens/day, 1500 requests/day — more than enough for a typical SMM panel
- **Vercel Hobby**: 100GB bandwidth, 1000 deployments/month, serverless functions
- **SQLite**: unlimited local; for Vercel use Vercel Postgres free tier (256MB)

## 📝 Customization tips

- **Match your brand**: Set brand color in admin → Settings. The widget auto-applies it to header, send button, suggestion chips, links.
- **Multi-widget**: Create multiple widget keys in admin → Widgets — each can have different bot name / greeting / brand color.
- **Service catalog**: Add curated entries in admin → Pricing so the bot can answer pricing questions without needing an API call.
- **Disable feedback**: Toggle off in admin → Settings if you don't want the 👍/👎 buttons.
- **Custom bot avatar**: Set an icon URL in admin → Settings → Widget icon URL.

## 🐛 Troubleshooting

- **Bot says "GEMINI_API_KEY not set"**: Add your key to `.env` and restart. Without it, the rule-based fallback still works for pricing + order queries but no conversational AI.
- **Bot says "panel API is not yet configured"**: Add your mothersmm API key in admin → API Keys.
- **Widget doesn't load**: Check the network tab — `/api/chatbot/init?key=YOUR_KEY` should return 200. Verify the widget key exists in admin → Widgets.
- **Admin login fails**: The first key you enter on first visit becomes your admin key. To reset, delete `AdminSetting` row from the DB.
