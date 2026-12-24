import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { buildCardLines, cardId } from '@/lib/card';

// Creates the lyrics card for a paid song. Called by the n8n delivery workflow.
// Header: x-dilse-key: <INGEST_SECRET>
// Body: { songId, orderId, recipient, fromName, title, language, audioUrl, duration,
//         lyrics, alignedWords?, letter?: { coverLine, opening, body, signature, things[], closing } }
// Returns { id, url }. Calling it again for the same song and order returns the same card.
export const runtime = 'nodejs';

const s = (v: unknown, max = 300) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);
const CARD_PAGE = process.env.CARD_PAGE_URL || 'https://dilsemelody.com/pages/card';

export async function POST(req: NextRequest) {
  if (!process.env.INGEST_SECRET || req.headers.get('x-dilse-key') !== process.env.INGEST_SECRET) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
  let b: any;
  try { b = await req.json(); } catch { return NextResponse.json({ error: 'bad json' }, { status: 400 }); }

  const songId = s(b?.songId, 40);
  const orderId = s(String(b?.orderId ?? ''), 40) ?? '';
  const audioUrl = s(b?.audioUrl, 500);
  if (!songId || !audioUrl || !/^https:\/\//.test(audioUrl)) {
    return NextResponse.json({ error: 'songId and an https audioUrl are needed' }, { status: 400 });
  }

  const db = supabaseAdmin();
  const found = await db.from('cards').select('id').eq('song_id', songId).eq('order_id', orderId).maybeSingle();
  if (found.error) return NextResponse.json({ error: found.error.message }, { status: 500 });
  if (found.data) return NextResponse.json({ id: found.data.id, url: `${CARD_PAGE}?id=${found.data.id}`, existing: true });

  const recipient = s(b.recipient, 80) ?? 'you';
  const duration = Number(b.duration) > 0 ? Number(b.duration) : 180;
  const words = Array.isArray(b.alignedWords) ? b.alignedWords : [];
  const L = b.letter && typeof b.letter === 'object' ? b.letter : {};
  const things = (Array.isArray(L.things) ? L.things : []).map((t: unknown) => s(t, 140)).filter(Boolean).slice(0, 3);

  const row = {
    id: cardId(),
    song_id: songId,
    order_id: orderId,
    recipient,
    from_name: s(b.fromName, 80),
    title: s(b.title, 120),
    language: s(b.language, 40),
    cover_line: s(L.coverLine, 120),
    opening: s(L.opening, 120),
    letter: s(L.body, 1500),
    signature: s(L.signature, 80),
    things,
    closing: s(L.closing, 200),
    audio_url: audioUrl,
    duration,
    lines: buildCardLines(String(b.lyrics || ''), words, duration),
    synced: words.length > 0,
  };
  const { error } = await db.from('cards').insert(row);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ id: row.id, url: `${CARD_PAGE}?id=${row.id}` });
}
