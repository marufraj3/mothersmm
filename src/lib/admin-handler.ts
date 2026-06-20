/**
 * Wrap an admin API handler so UnauthorizedError → 401 instead of 500.
 */
import { NextRequest, NextResponse } from 'next/server';
import { UnauthorizedError } from './auth';

export function adminHandler<T extends any[]>(
  fn: (req: NextRequest, ...args: T) => Promise<NextResponse | Response>
) {
  return async function (req: NextRequest, ...args: T): Promise<NextResponse | Response> {
    try {
      return await fn(req, ...args);
    } catch (err: any) {
      if (err instanceof UnauthorizedError || err?.message === 'UNAUTHORIZED') {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
      console.error('[adminHandler]', err);
      return NextResponse.json({ error: err?.message || 'Internal error' }, { status: 500 });
    }
  };
}
