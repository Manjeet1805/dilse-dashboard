import { NextRequest, NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabase/server';
import { syncOrders } from '@/lib/shopify';

// "Sync orders" button in the dashboard. Signed-in users only. ?days=365 imports older orders once.
export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const { data } = await (await supabaseServer()).auth.getUser();
  if (!data.user) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });
  const days = Math.min(730, Math.max(1, Number(req.nextUrl.searchParams.get('days')) || 7));
  try {
    const saved = await syncOrders(new Date(Date.now() - days * 86400000).toISOString());
    return NextResponse.json({ ok: true, saved });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
