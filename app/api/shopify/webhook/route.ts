import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { verifyShopifyHmac, webhookToRow } from '@/lib/shopify';

// Shopify order webhooks (order creation, payment, update, cancellation). Signed with SHOPIFY_WEBHOOK_SECRET.
export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const raw = await req.text();
  if (!verifyShopifyHmac(raw, req.headers.get('x-shopify-hmac-sha256'))) {
    return NextResponse.json({ error: 'invalid signature' }, { status: 401 });
  }
  let order: any;
  try { order = JSON.parse(raw); } catch { return NextResponse.json({ error: 'bad json' }, { status: 400 }); }
  if (!order?.id) return NextResponse.json({ ok: true });

  const { error } = await supabaseAdmin().from('orders').upsert(webhookToRow(order), { onConflict: 'id' });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
