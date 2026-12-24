import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { CARD_COLUMNS, cardCors, toPublicCard } from '@/lib/card-public';

// Lyrics card by song id, for the button on the thank-you page.
// The card is made after payment (right away with priority delivery, otherwise with the song),
// so until then this answers { pending: true } and the card page asks again.
export const runtime = 'nodejs';

export function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: cardCors(req.headers.get('origin')) });
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ songId: string }> }) {
  const headers = cardCors(req.headers.get('origin'));
  const { songId } = await params;
  if (!/^[A-Za-z0-9]{8,40}$/.test(songId || '')) {
    return NextResponse.json({ error: 'not found' }, { status: 404, headers });
  }
  const { data, error } = await supabaseAdmin()
    .from('cards')
    .select('id, ' + CARD_COLUMNS)
    .eq('song_id', songId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) return NextResponse.json({ error: 'server error' }, { status: 500, headers });
  if (!data) return NextResponse.json({ pending: true }, { headers: { ...headers, 'Cache-Control': 'no-store' } });

  supabaseAdmin().rpc('card_opened', { p_id: (data as any).id }).then(() => {}, () => {});
  return NextResponse.json(toPublicCard(data), { headers: { ...headers, 'Cache-Control': 'no-store' } });
}
