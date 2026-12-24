import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';

// Public read of one lyrics card for the card page on dilsemelody.com.
// The id is a 16-character random token, so only people with the link can open it.
export const runtime = 'nodejs';

function cors(origin: string | null): Record<string, string> {
  const list = (process.env.ALLOWED_ORIGINS || 'https://dilsemelody.com').split(',').map((v) => v.trim());
  const o = origin && list.includes(origin) ? origin : null;
  return o ? { 'Access-Control-Allow-Origin': o, 'Access-Control-Allow-Methods': 'GET, OPTIONS', Vary: 'Origin' } : {};
}

export function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: cors(req.headers.get('origin')) });
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const headers = cors(req.headers.get('origin'));
  const { id } = await params;
  if (!/^[A-Za-z0-9]{12,32}$/.test(id || '')) {
    return NextResponse.json({ error: 'not found' }, { status: 404, headers });
  }
  const { data, error } = await supabaseAdmin()
    .from('cards')
    .select('recipient, from_name, title, language, cover_line, opening, letter, signature, things, closing, audio_url, duration, lines, synced')
    .eq('id', id)
    .maybeSingle();
  if (error) return NextResponse.json({ error: 'server error' }, { status: 500, headers });
  if (!data) return NextResponse.json({ error: 'not found' }, { status: 404, headers });

  // Opened counter is best effort and never blocks the card.
  supabaseAdmin().rpc('card_opened', { p_id: id }).then(() => {}, () => {});

  return NextResponse.json(
    {
      recipient: data.recipient,
      fromName: data.from_name,
      title: data.title,
      language: data.language,
      coverLine: data.cover_line,
      opening: data.opening,
      letter: data.letter,
      signature: data.signature,
      things: data.things || [],
      closing: data.closing,
      audioUrl: data.audio_url,
      duration: Number(data.duration),
      lines: data.lines || [],
      synced: !!data.synced,
    },
    { headers: { ...headers, 'Cache-Control': 'public, max-age=60, s-maxage=300' } },
  );
}
