/**
 * mothersmm Admin API v2 client wrapper
 *
 * Spec: https://mothersmm.com/adminapi/v2 (see uploaded document (3).yaml)
 * Auth: X-API-Key header
 * Rate: 5 req/sec per panel
 *
 * All endpoints exposed:
 *   Orders:    /orders/pull, /orders, /orders/{id}, /orders/update,
 *              /orders/{id}/edit-link, /orders/resend, /orders/change-status,
 *              /orders/{id}/set-partial, /orders/request-cancel, /orders/cancel
 *   Payments:  /payments, /payments/add
 *   Users:     /users, /users/add
 *   Tickets:   /tickets, /tickets/{id}, /tickets/{id}/reply, /tickets/add
 *   Cancel:    /cancel/pull, /cancel/reject
 *   Refill:    /refill/pull, /refill/change-status
 */

export interface MothersmmConfig {
  apiKey: string;
  baseUrl?: string; // https://mothersmm.com/adminapi/v2
}

export interface MothersmmError {
  status: number;
  message: string;
  body: any;
}

export class MothersmmClient {
  private apiKey: string;
  private baseUrl: string;

  constructor(cfg: MothersmmConfig) {
    if (!cfg.apiKey) throw new Error('motherssm API key is required');
    this.apiKey = cfg.apiKey;
    this.baseUrl = (cfg.baseUrl || 'https://mothersmm.com/adminapi/v2').replace(/\/$/, '');
  }

  private async request<T = any>(
    path: string,
    options: { method?: 'GET' | 'POST'; query?: Record<string, any>; body?: any } = {}
  ): Promise<T> {
    const { method = 'GET', query, body } = options;
    let url = this.baseUrl + path;
    if (query && Object.keys(query).length > 0) {
      const qs = new URLSearchParams();
      for (const [k, v] of Object.entries(query)) {
        if (v === undefined || v === null || v === '') continue;
        qs.append(k, String(v));
      }
      url += '?' + qs.toString();
    }
    const res = await fetch(url, {
      method,
      headers: {
        'X-API-Key': this.apiKey,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      cache: 'no-store',
    });
    let json: any = null;
    try {
      json = await res.json();
    } catch {
      const text = await res.text().catch(() => '');
      json = { raw: text };
    }
    if (!res.ok) {
      const err: MothersmmError = {
        status: res.status,
        message: json?.error_message || json?.message || `mothersmm API error ${res.status}`,
        body: json,
      };
      throw err;
    }
    return json as T;
  }

  // ─── Orders ────────────────────────────────────────────────────────
  pullOrders(opts: { service_ids?: string; limit?: number } = {}) {
    return this.request('/orders/pull', { method: 'POST', body: opts });
  }
  listOrders(filters: {
    ids?: string;
    external_order_ids?: string;
    created_from?: number;
    created_to?: number;
    order_status?: string;
    mode?: string;
    service_ids?: string;
    creation_type?: string;
    user?: string;
    provider?: string;
    link?: string;
    offset?: number;
    limit?: number;
    sort?: 'date-desc' | 'date-asc';
  } = {}) {
    return this.request('/orders', { method: 'GET', query: filters });
  }
  getOrder(orderId: number) {
    return this.request(`/orders/${orderId}`, { method: 'GET' });
  }
  updateOrders(orders: Array<{
    id: number; status?: string; remains?: number;
    start_count?: number; cancel_reason?: string;
  }>) {
    return this.request('/orders/update', { method: 'POST', body: { orders } });
  }
  editOrderLink(orderId: number, link: string) {
    return this.request(`/orders/${orderId}/edit-link`, {
      method: 'POST', body: { link }
    });
  }
  resendOrders(ids: string) {
    return this.request('/orders/resend', { method: 'POST', body: { ids } });
  }
  changeOrderStatus(ids: string, status: 'pending' | 'in_progress' | 'processing' | 'completed') {
    return this.request('/orders/change-status', { method: 'POST', body: { ids, status } });
  }
  setPartial(orderId: number, remains: number) {
    return this.request(`/orders/${orderId}/set-partial`, {
      method: 'POST', body: { remains }
    });
  }
  requestCancel(ids: string) {
    return this.request('/orders/request-cancel', { method: 'POST', body: { ids } });
  }
  cancelAndRefund(ids: string, cancel_reason?: string) {
    return this.request('/orders/cancel', {
      method: 'POST', body: cancel_reason ? { ids, cancel_reason } : { ids }
    });
  }

  // ─── Payments ──────────────────────────────────────────────────────
  listPayments(filters: {
    ids?: string; method?: string; username?: string; user_email?: string;
    user_id?: number; payment_status?: string; ip_address?: string; memo?: string;
    created_from?: number; created_to?: number; mode?: 'manual' | 'auto';
    offset?: number; limit?: number;
    sort?: 'created-at-desc' | 'created-at-asc' | 'updated-at-desc' | 'updated-at-asc';
  } = {}) {
    return this.request('/payments', { method: 'GET', query: filters });
  }
  addPayment(body: {
    user_id?: number; username?: string; user_email?: string;
    amount: number; method: string; memo?: string; affiliate_commission?: boolean;
  }) {
    return this.request('/payments/add', { method: 'POST', body });
  }

  // ─── Users ─────────────────────────────────────────────────────────
  listUsers(filters: {
    ids?: string; username?: string; email?: string; ip_addresses?: string;
    status?: 'active' | 'suspended' | 'unconfirmed';
    offset?: number; limit?: number; sort?: 'created-at-desc' | 'created-at-asc';
  } = {}) {
    return this.request('/users', { method: 'GET', query: filters });
  }
  addUser(body: {
    username: string; email: string; password: string;
    first_name?: string; last_name?: string; phone?: string;
    allowed_methods?: 'all' | 'none' | 'new_users' | 'custom';
    custom_list?: number[];
  }) {
    return this.request('/users/add', { method: 'POST', body });
  }

  // ─── Tickets ───────────────────────────────────────────────────────
  listTickets(filters: {
    ids?: string; message?: string; user?: string; assignee?: string;
    status?: 'pending' | 'answered' | 'closed' | 'locked' | 'welcome';
    is_read?: 0 | 1; offset?: number; limit?: number;
  } = {}) {
    return this.request('/tickets', { method: 'GET', query: filters });
  }
  getTicket(ticketId: number) {
    return this.request(`/tickets/${ticketId}`, { method: 'GET' });
  }
  replyTicket(ticketId: number, staff_name: string, message: string) {
    return this.request(`/tickets/${ticketId}/reply`, {
      method: 'POST', body: { staff_name, message }
    });
  }
  addTicket(body: {
    username?: string; user_email?: string;
    subject: string; message: string; staff_name?: string;
  }) {
    return this.request('/tickets/add', { method: 'POST', body });
  }

  // ─── Cancel ────────────────────────────────────────────────────────
  pullCancelTasks(opts: { service_ids?: string; limit?: number } = {}) {
    return this.request('/cancel/pull', { method: 'POST', body: opts });
  }
  rejectCancel(ids: string) {
    return this.request('/cancel/reject', { method: 'POST', body: { ids } });
  }

  // ─── Refill ────────────────────────────────────────────────────────
  pullRefillTasks(opts: { service_ids?: string; limit?: number } = {}) {
    return this.request('/refill/pull', { method: 'POST', body: opts });
  }
}

// ─── Singleton getter (lazy) ────────────────────────────────────────────
import { db } from '@/lib/db';

let cached: { key: string; client: MothersmmClient } | null = null;

export async function getMothersmmClient(): Promise<MothersmmClient> {
  const settings = await db.adminSetting.findUnique({ where: { id: 'singleton' } });
  if (!settings?.mothersmmApiKey) {
    throw new Error('mothersmm API key is not configured. Set it in Admin Panel → API Keys.');
  }
  if (cached && cached.key === settings.mothersmmApiKey) {
    return cached.client;
  }
  const client = new MothersmmClient({
    apiKey: settings.mothersmmApiKey,
    baseUrl: settings.mothersmmBaseUrl,
  });
  cached = { key: settings.mothersmmApiKey, client };
  return client;
}
