import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { CARD_COLUMNS, cardCors, toPublicCard } from '@/lib/card-public';

// Public read of one lyrics card for the card page on dilsemelody.com.
// The id is a 16-character random token, so only people with the link can open it.
export const runtime = 'nodejs';

export function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: cardCors(req.headers.get('origin')) });
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const headers = cardCors(req.headers.get('origin'));
  const { id } = await params;
  if (!/^[A-Za-z0-9]{12,32}$/.test(id || '')) {
    return NextResponse.json({ error: 'not found' }, { status: 404, headers });
  }
  const { data, error } = await supabaseAdmin().from('cards').select(CARD_COLUMNS).eq('id', id).maybeSingle();
  if (error) return NextResponse.json({ error: 'server error' }, { status: 500, headers });
  if (!data) return NextResponse.json({ error: 'not found' }, { status: 404, headers });

  // Opened counter is best effort and never blocks the card.
  supabaseAdmin().rpc('card_opened', { p_id: id }).then(() => {}, () => {});

  return NextResponse.json(toPublicCard(data), {
    headers: { ...headers, 'Cache-Control': 'public, max-age=60, s-maxage=300' },
  });
}
