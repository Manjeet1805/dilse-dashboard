import { NextRequest, NextResponse } from 'next/server';
import { syncOrders } from '@/lib/shopify';

// Daily safety net (vercel.json): re-reads the last 3 days of orders, including refunds and ad attribution.
export const runtime = 'nodejs';
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  if (!process.env.CRON_SECRET || req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
  try {
    const since = new Date(Date.now() - 3 * 86400000).toISOString();
    const saved = await syncOrders(since);
    return NextResponse.json({ ok: true, saved });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
