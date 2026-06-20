/**
 * Auth helpers for Admin Panel.
 *
 * Strategy: admin provides a single master API key.
 *   - First login: store a HASH of the key in DB (AdminSetting.apiKeyHash).
 *   - On subsequent logins: hash the input and compare.
 *   - On success: issue a JWT (HS256, 7-day expiry) stored in HTTP-only cookie
 *     named "msa_admin".
 *
 * This way the plaintext key is never persisted; the JWT proves identity.
 */

import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { cookies } from 'next/headers';
import { db } from './db';

const COOKIE_NAME = 'msa_admin';
const JWT_SECRET = process.env.ADMIN_JWT_SECRET || 'dev-only-insecure-secret-change-me';
const TOKEN_TTL_DAYS = 7;

export function hashKey(plain: string): string {
  return crypto.createHash('sha256').update(plain).digest('hex');
}

export function signToken(payload: Record<string, any>): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: `${TOKEN_TTL_DAYS}d` });
}

export function verifyToken(token: string): any | null {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch {
    return null;
  }
}

export async function isConfigured(): Promise<boolean> {
  const row = await db.adminSetting.findUnique({ where: { id: 'singleton' } });
  return !!row?.apiKeyHash;
}

export async function loginWithKey(plainKey: string): Promise<{ ok: boolean; token?: string; error?: string }> {
  const settings = await db.adminSetting.findUnique({ where: { id: 'singleton' } });
  if (!settings || !settings.apiKeyHash) {
    // First-time setup: accept ANY key the user provides and store its hash.
    // This is the bootstrap flow. After this, the key is fixed.
    await db.adminSetting.upsert({
      where: { id: 'singleton' },
      update: { apiKeyHash: hashKey(plainKey) },
      create: { id: 'singleton', apiKeyHash: hashKey(plainKey) },
    });
    return { ok: true, token: signToken({ role: 'admin', iat: Date.now() }) };
  }
  if (hashKey(plainKey) === settings.apiKeyHash) {
    return { ok: true, token: signToken({ role: 'admin', iat: Date.now() }) };
  }
  return { ok: false, error: 'Invalid API key' };
}

export async function getAdminFromCookie(): Promise<{ role: string } | null> {
  const store = await cookies();
  const tok = store.get(COOKIE_NAME)?.value;
  if (!tok) return null;
  const payload = verifyToken(tok);
  if (!payload || payload.role !== 'admin') return null;
  return payload;
}

export class UnauthorizedError extends Error {
  constructor() { super('UNAUTHORIZED'); this.name = 'UnauthorizedError'; }
}

export async function requireAdmin(): Promise<{ role: string }> {
  const admin = await getAdminFromCookie();
  if (!admin) throw new UnauthorizedError();
  return admin;
}

export const ADMIN_COOKIE = COOKIE_NAME;
export const ADMIN_COOKIE_MAX_AGE = TOKEN_TTL_DAYS * 24 * 60 * 60;
