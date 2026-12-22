import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';

// Song status updates from the n8n song engine. Header: x-dilse-key: <INGEST_SECRET>
// Body: { songId, status, source?, language?, answers?, error?, durationSec?, orderId?, createdAt? }
// or { songs: [ ...same... ] } for a backfill.
export const runtime = 'nodejs';

const STATUSES = new Set(['writing', 'composing', 'ready', 'failed', 'delivered']);
const s = (v: unknown, max = 200) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);

function parseAnswers(a: unknown): Record<string, unknown> {
  if (!a) return {};
  if (typeof a === 'string') { try { return JSON.parse(a); } catch { return {}; } }
  return typeof a === 'object' ? (a as Record<string, unknown>) : {};
}

function toRow(b: any) {
  const songId = s(b.songId ?? b.song_id, 40);
  if (!songId) return null;
  const status = STATUSES.has(b.status) ? b.status : null;
  const a = parseAnswers(b.answers);
  const row: Record<string, unknown> = { song_id: songId, updated_at: new Date().toISOString() };
  if (status) row.status = status;
  if (b.createdAt || b.created_at) row.created_at = b.createdAt ?? b.created_at;
  if (b.source === 'team' || b.source === 'shop') row.source = b.source;
  const lang = s(b.language) ?? s(a.singingLanguage); if (lang) row.language = lang;
  const style = s(a.songStyle); if (style) row.style = style;
  const rec = s(a.recipient); if (rec) row.recipient = rec;
  const occ = s(a.occasion); if (occ) row.occasion = occ;
  const voice = s(a.voice); if (voice) row.voice = voice;
  if (status === 'failed') row.error = s(b.error, 500) ?? 'Unknown error';
  if (status === 'ready') row.ready_at = b.readyAt ?? new Date().toISOString();
  if (typeof b.durationSec === 'number') row.duration_sec = b.durationSec;
  if (b.orderId) row.order_id = String(b.orderId);
  return row;
}

export async function POST(req: NextRequest) {
  if (!process.env.INGEST_SECRET || req.headers.get('x-dilse-key') !== process.env.INGEST_SECRET) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'bad json' }, { status: 400 }); }

  const rows = (Array.isArray(body?.songs) ? body.songs : [body]).map(toRow).filter(Boolean) as Record<string, unknown>[];
  if (!rows.length) return NextResponse.json({ error: 'no songId' }, { status: 400 });

  const db = supabaseAdmin();
  // Upsert one by one so a partial update never blanks columns another update already set.
  for (const row of rows) {
    const { error } = await db.from('songs').upsert(row, { onConflict: 'song_id' });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true, saved: rows.length });
}
