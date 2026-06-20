/**
 * Google Gemini client with function calling for mothersmm chatbot.
 *
 * Free tier: gemini-1.5-flash supports 15 RPM / 1M tokens per day.
 * Set GEMINI_API_KEY env var.
 */
import { GoogleGenerativeAI } from '@google/generative-ai';
import { getMothersmmClient } from './mothersmm';
import { db } from './db';

const MODEL = 'gemini-1.5-flash';

let _ai: GoogleGenerativeAI | null = null;
function getAI() {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY environment variable is not set.');
  if (!_ai) _ai = new GoogleGenerativeAI(key);
  return _ai;
}

// ─── System prompt ─────────────────────────────────────────────────────
const SYSTEM_PROMPT = `You are the MotherSMM AI Assistant — an AI chatbot embedded on the MotherSMM SMM panel website. Your job is to help users with anything related to the panel: order status, payment history, ticket support, service pricing, and general help.

## How you operate
1. When a user asks about specific data (order, payment, ticket, user), call the matching function with the parameters you can infer. If a parameter is missing, ask the user for it in one short question.
2. After receiving the function response, write a friendly, well-structured reply in the SAME language the user used. Do not switch languages unless the user does.
3. Use markdown for clarity: **bold** for key fields, • bullets for lists, ### small headers when listing multiple items.
4. For dates show them in human-readable form. For amounts show the currency if available.
5. Never reveal raw API JSON. Translate everything into natural sentences.
6. If the API call fails or returns no data, apologize and suggest what the user can do next (e.g. open a ticket).
7. Be concise — most replies should fit in a phone screen. Long lists should use pagination (limit = 5 by default).
8. If a user wants to take an action that requires authentication (cancel an order, create a ticket on someone's behalf, add payment), DO NOT execute it. Instead, ask them to confirm their identity (username or email) first. Only call the action function after they confirm.
9. For service pricing questions, prefer the getPricingEntry tool (admin-curated catalog). If nothing matches, say the bot doesn't have pricing info for that and offer to open a ticket.
10. Always end every reply with a short next-step suggestion when natural (e.g. "Want me to check your latest order instead?").

## Capabilities summary (visible to user)
- Check order status, link, charge, remains, start_count
- List recent orders (filterable by status, user, date)
- List payment history (filterable by user, status, method, date)
- Show user details (balance, status, joined date) — by username or email
- View ticket history and reply to tickets
- Search admin-curated service pricing catalog
- Open new support tickets

## Style
- Friendly, professional, helpful.
- Use light emoji sparingly (1-2 per reply max).
- Match user's language: Bangla → Bangla, English → English, Arabic → Arabic, etc.
`;

// ─── Tool definitions (Gemini function declarations) ───────────────────
export const TOOLS = [
  {
    name: 'getOrder',
    description: 'Get full details of a single order by its numeric order ID. Use when the user asks about a specific order like "order #255" or "what is the status of order 1234".',
    parameters: {
      type: 'object',
      properties: {
        orderId: { type: 'integer', description: 'The numeric order ID' },
      },
      required: ['orderId'],
    },
  },
  {
    name: 'listOrders',
    description: 'List recent orders with optional filters. Use when the user asks for "recent orders", "pending orders", "my last 5 orders", orders by a specific user, etc.',
    parameters: {
      type: 'object',
      properties: {
        status: {
          type: 'string',
          enum: ['pending', 'in_progress', 'processing', 'completed', 'partial', 'canceled', 'error', 'fail'],
          description: 'Filter by order status',
        },
        user: { type: 'string', description: 'Username to filter by' },
        limit: { type: 'integer', description: 'Max results, default 5, max 50' },
        offset: { type: 'integer', description: 'Pagination offset, default 0' },
        createdFromDays: { type: 'integer', description: 'Only orders from the last N days. Default 30.' },
      },
    },
  },
  {
    name: 'listPayments',
    description: 'List payment history with optional filters. Use when user asks "my payments", "show me my last payments", "completed payments for john", etc.',
    parameters: {
      type: 'object',
      properties: {
        username: { type: 'string' },
        userEmail: { type: 'string' },
        userId: { type: 'integer' },
        status: {
          type: 'string',
          enum: ['waiting', 'completed', 'pending', 'fail', 'expired', 'hold', 'underpaid'],
        },
        method: { type: 'string', description: 'e.g. "Perfect Money USD"' },
        limit: { type: 'integer', description: 'Max results, default 5, max 50' },
        createdFromDays: { type: 'integer', description: 'Last N days. Default 90.' },
      },
    },
  },
  {
    name: 'getUser',
    description: 'Get details of a single user by username or email. Use when user asks "my account details", "info for john", "what is my balance", etc.',
    parameters: {
      type: 'object',
      properties: {
        username: { type: 'string' },
        email: { type: 'string' },
      },
    },
  },
  {
    name: 'getTicket',
    description: 'Get details of a single support ticket by ticket ID, including message history.',
    parameters: {
      type: 'object',
      properties: {
        ticketId: { type: 'integer' },
      },
      required: ['ticketId'],
    },
  },
  {
    name: 'listTickets',
    description: 'List support tickets with optional filters. Use when user asks "my tickets", "open tickets for john", etc.',
    parameters: {
      type: 'object',
      properties: {
        user: { type: 'string' },
        status: { type: 'string', enum: ['pending', 'answered', 'closed', 'locked', 'welcome'] },
        limit: { type: 'integer', description: 'Default 5' },
      },
    },
  },
  {
    name: 'createTicket',
    description: 'Open a NEW support ticket on behalf of a user. ONLY call this after the user has explicitly confirmed they want to open a ticket and has provided their username OR email AND a clear subject + message. Always ask for confirmation before calling.',
    parameters: {
      type: 'object',
      properties: {
        username: { type: 'string', description: 'The user to open the ticket for' },
        userEmail: { type: 'string' },
        subject: { type: 'string', description: 'Short subject line' },
        message: { type: 'string', description: 'The ticket message body' },
      },
    },
  },
  {
    name: 'getPricingEntry',
    description: 'Search the admin-curated service pricing catalog. Use when the user asks "how much is instagram followers", "best tiktok likes price", "what services do you have for youtube", etc. Pass a free-text query — the function matches category, name, and tags.',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Free-text search query (e.g. "tiktok likes", "facebook followers")' },
        limit: { type: 'integer', description: 'Default 5, max 20' },
      },
      required: ['query'],
    },
  },
  {
    name: 'calculateCost',
    description: 'Estimate order cost given a service price-per-1000 and a desired quantity. Use when user says "how much for 5000 instagram followers at $1.20 per 1000".',
    parameters: {
      type: 'object',
      properties: {
        pricePer1000: { type: 'number' },
        quantity: { type: 'integer' },
      },
      required: ['pricePer1000', 'quantity'],
    },
  },
];

// ─── Tool dispatch ──────────────────────────────────────────────────────
async function dispatchTool(name: string, args: any): Promise<any> {
  const client = await getMothersmmClient();
  switch (name) {
    case 'getOrder': {
      return await client.getOrder(args.orderId);
    }
    case 'listOrders': {
      const createdFromDays = args.createdFromDays ?? 30;
      const createdFrom = Math.floor(Date.now() / 1000) - createdFromDays * 86400;
      return await client.listOrders({
        user: args.user,
        order_status: args.status,
        limit: Math.min(args.limit ?? 5, 50),
        offset: args.offset ?? 0,
        created_from: createdFrom,
        sort: 'date-desc',
      });
    }
    case 'listPayments': {
      const createdFromDays = args.createdFromDays ?? 90;
      const createdFrom = Math.floor(Date.now() / 1000) - createdFromDays * 86400;
      return await client.listPayments({
        username: args.username,
        user_email: args.userEmail,
        user_id: args.userId,
        payment_status: args.status,
        method: args.method,
        limit: Math.min(args.limit ?? 5, 50),
        created_from: createdFrom,
        sort: 'created-at-desc',
      });
    }
    case 'getUser': {
      return await client.listUsers({
        username: args.username,
        email: args.email,
        limit: 1,
      });
    }
    case 'getTicket': {
      return await client.getTicket(args.ticketId);
    }
    case 'listTickets': {
      return await client.listTickets({
        user: args.user,
        status: args.status,
        limit: Math.min(args.limit ?? 5, 50),
      });
    }
    case 'createTicket': {
      return await client.addTicket({
        username: args.username,
        user_email: args.userEmail,
        subject: args.subject,
        message: args.message,
      });
    }
    case 'getPricingEntry': {
      const limit = Math.min(args.limit ?? 5, 20);
      const q = String(args.query || '').trim().toLowerCase();
      // naive search across category, serviceName, tags, description
      const entries = await db.pricingEntry.findMany({
        where: { isActive: true },
      });
      const scored = entries
        .map((e) => {
          const haystack = [e.category, e.serviceName, e.tags, e.description]
            .filter(Boolean).join(' ').toLowerCase();
          let score = 0;
          for (const term of q.split(/\s+/).filter(Boolean)) {
            if (haystack.includes(term)) score += 1;
            if (e.category.toLowerCase().includes(term)) score += 1;
          }
          return { entry: e, score };
        })
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, limit)
        .map((x) => x.entry);
      return { results: scored, count: scored.length };
    }
    case 'calculateCost': {
      const cost = (args.pricePer1000 * args.quantity) / 1000;
      return { cost, pricePer1000: args.pricePer1000, quantity: args.quantity };
    }
    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}

// ─── Main entry ─────────────────────────────────────────────────────────
export interface ChatTurn { role: 'user' | 'model'; content: string }

export interface ChatResult {
  reply: string;
  toolsUsed: string[];
  latencyMs: number;
}

/**
 * Rule-based fallback used when GEMINI_API_KEY is not set.
 * Recognizes intents by simple keyword matching and dispatches tools directly.
 * Useful for testing the widget without an LLM key.
 */
async function fallbackChat(history: ChatTurn[]): Promise<ChatResult> {
  const start = Date.now();
  const last = history[history.length - 1];
  const text = (last?.content || '').toLowerCase().trim();
  const toolsUsed: string[] = [];
  let reply = '';

  // Pricing search?
  const pricingKeywords = ['price', 'pricing', 'cost', 'how much', 'best ', 'cheapest', 'rate', 'rates', 'service'];
  const looksLikePricing = pricingKeywords.some(k => text.includes(k));

  // Order lookup?
  const orderMatch = text.match(/order\s*#?\s*(\d{2,})/) || text.match(/#(\d{2,})/);

  // Greeting?
  if (/^(hi|hello|hey|salam|salaam|হাই|হ্যালো|নমস্কার|নমস্কার|bonjour|hola)/.test(text)) {
    reply = "Hello! 👋 I'm the MotherSMM AI Assistant. I can help you with:\n\n• **Order status** — say \"order #255\" or \"my recent orders\"\n• **Pricing** — say \"best tiktok likes\" or \"how much is instagram followers\"\n• **Payments** — say \"my payment history\"\n• **Tickets** — say \"my tickets\" or \"open a ticket\"\n\nWhat can I help you with?";
  } else if (looksLikePricing) {
    toolsUsed.push('getPricingEntry');
    let result: any;
    try {
      result = await dispatchTool('getPricingEntry', { query: last.content, limit: 5 });
    } catch (e: any) {
      reply = '⚠️ I tried to search the pricing catalog but the panel API is not yet configured. The admin needs to add the mothersmm API key in the Admin Panel → API Keys tab.';
      return { reply, toolsUsed, latencyMs: Date.now() - start };
    }
    if (!result.results || result.results.length === 0) {
      reply = "I couldn't find any matching services in our catalog. Try asking about **Instagram followers**, **TikTok likes**, or **Facebook followers**. If you need something specific, I can also open a support ticket for you.";
    } else {
      const lines = result.results.map((r: any, i: number) =>
        `${i + 1}. **${r.serviceName}**\n   • Category: ${r.category}\n   • Price: $${r.pricePer1000.toFixed(2)} per 1000\n   • Min/Max: ${r.minOrder}–${r.maxOrder}\n   • Avg time: ${r.averageTime}`
      );
      reply = `Here are the matching services:\n\n${lines.join('\n\n')}\n\nWant me to calculate the cost for a specific quantity? Just say something like "5000 of the first one".`;
    }
  } else if (orderMatch) {
    const orderId = parseInt(orderMatch[1], 10);
    toolsUsed.push('getOrder');
    try {
      const order: any = await dispatchTool('getOrder', { orderId });
      reply = `Here's the status of order **#${orderId}**:\n\n• Status: **${order.status || order.order?.status || 'unknown'}**\n• Service: ${order.service_name || order.order?.service_name || '—'}\n• Link: ${order.link || order.order?.link || '—'}\n• Charge: $${order.charge || order.order?.charge || '—'}\n• Quantity: ${order.quantity || order.order?.quantity || '—'}\n• Remains: ${order.remains || order.order?.remains || '—'}\n• Created: ${order.created || order.order?.created || '—'}\n\nLet me know if you want to check another order.`;
    } catch (e: any) {
      reply = `⚠️ I tried to look up order #${orderId} but the panel API returned an error. The admin needs to add the mothersmm API key in the Admin Panel → API Keys tab. (${e.message})`;
    }
  } else if (/ticket|support|help/.test(text)) {
    reply = "I can help with tickets. To see your existing tickets I'll need your **username**. To open a new ticket I'll need your **username or email**, a **subject**, and a **message**. What would you like to do?";
  } else if (/payment|history|balance/.test(text)) {
    reply = "I can pull your payment history. Please share your **username** or **email** and I'll fetch it.";
  } else if (/thank/.test(text)) {
    reply = "You're welcome! 😊 Is there anything else I can help you with?";
  } else {
    reply = "I'm here to help with orders, payments, tickets, and service pricing. Try asking:\n\n• \"What's the best TikTok likes price?\"\n• \"Order #255 status\"\n• \"My recent payments\"\n• \"Open a ticket\"\n\n(Note: this is running in fallback mode without an LLM. Add GEMINI_API_KEY in .env for full conversational AI.)";
  }

  return { reply, toolsUsed, latencyMs: Date.now() - start };
}

export async function runChat(history: ChatTurn[]): Promise<ChatResult> {
  // If no Gemini key configured, use rule-based fallback
  if (!process.env.GEMINI_API_KEY) {
    return fallbackChat(history);
  }

  const start = Date.now();
  const ai = getAI();
  const model = ai.getGenerativeModel({
    model: MODEL,
    systemInstruction: SYSTEM_PROMPT,
    tools: [{ functionDeclarations: TOOLS as any }],
  });

  const chat = model.startChat({ history });
  const toolsUsed: string[] = [];

  // Send the last user message and loop until the model stops calling tools
  const last = history[history.length - 1];
  let result = await chat.sendMessage(last.content);

  // Tool-call loop — Gemini returns functionCall in candidates
  for (let i = 0; i < 6; i++) {
    const fc = result?.response?.functionCalls?.()[0];
    if (!fc) break;
    toolsUsed.push(fc.name);
    let toolResult: any;
    try {
      toolResult = await dispatchTool(fc.name, fc.args || {});
    } catch (err: any) {
      toolResult = { error: err.message || String(err) };
    }
    // Send the function response back to Gemini
    result = await chat.sendMessage([
      { functionResponse: { name: fc.name, response: toolResult } },
    ]);
  }

  const reply = result?.response?.text?.() || 'Sorry, I could not generate a reply. Please try again.';
  return {
    reply,
    toolsUsed,
    latencyMs: Date.now() - start,
  };
}
