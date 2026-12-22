import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';

// Quiz events from dilsemelody.com. Anonymous: a random per-tab session id, no name, email or story.
export const runtime = 'nodejs';

const EVENTS = new Set([
  'page_view', 'quiz_start', 'step_view', 'email_view', 'quiz_submit',
  'preview_ready', 'preview_play', 'unlock', 'checkout_start', 'song_error',
]);
const PROP_KEYS = ['recipient', 'occasion', 'style', 'language', 'voice', 'wait_ms', 'played_sec', 'value', 'currency', 'reason'];

function allowedOrigin(origin: string | null): string | null {
  if (!origin) return null;
  const list = (process.env.ALLOWED_ORIGINS || 'https://dilsemelody.com').split(',').map((s) => s.trim());
  return list.includes(origin) ? origin : null;
}

function cors(origin: string | null): Record<string, string> {
  const o = allowedOrigin(origin);
  return o
    ? { 'Access-Control-Allow-Origin': o, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', Vary: 'Origin' }
    : {};
}

const str = (v: unknown, max = 80) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);

function device(ua: string): string {
  if (/iPad|Tablet|PlayBook|Silk|(Android(?!.*Mobile))/i.test(ua)) return 'tablet';
  if (/Mobi|iPhone|iPod|Android/i.test(ua)) return 'mobile';
  return 'desktop';
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: cors(req.headers.get('origin')) });
}

export async function POST(req: NextRequest) {
  const origin = req.headers.get('origin');
  const headers = cors(origin);
  if (!allowedOrigin(origin)) return new NextResponse(null, { status: 403 });

  let body: any;
  try {
    const raw = await req.text(); // sendBeacon posts text/plain
    if (raw.length > 8000) return new NextResponse(null, { status: 413, headers });
    body = JSON.parse(raw);
  } catch {
    return new NextResponse(null, { status: 400, headers });
  }

  const list: any[] = Array.isArray(body?.events) ? body.events.slice(0, 20) : [body];
  const ctx = body?.ctx ?? {};
  const sessionId = str(body?.sid ?? ctx.sid, 64);
  if (!sessionId) return new NextResponse(null, { status: 400, headers });

  const ua = req.headers.get('user-agent') || '';
  if (/bot|crawler|spider|headless|lighthouse/i.test(ua)) return new NextResponse(null, { status: 204, headers });

  const rows = list
    .filter((e) => e && EVENTS.has(e.event))
    .map((e) => {
      const props: Record<string, unknown> = {};
      for (const k of PROP_KEYS) {
        const v = e.props?.[k];
        if (typeof v === 'number' && isFinite(v)) props[k] = v;
        else if (typeof v === 'string' && v.trim()) props[k] = v.trim().slice(0, 80);
      }
      return {
        ts: typeof e.t === 'number' && Math.abs(Date.now() - e.t) < 600_000 ? new Date(e.t).toISOString() : new Date().toISOString(),
        session_id: sessionId,
        event: e.event,
        step_key: str(e.step, 24),
        step_index: Number.isInteger(e.index) ? e.index : null,
        song_id: str(e.songId, 40),
        props,
        device: device(ua),
        country: req.headers.get('x-vercel-ip-country') || null,
        shop_lang: str(ctx.lang, 10),
        utm_source: str(ctx.utm_source),
        utm_medium: str(ctx.utm_medium),
        utm_campaign: str(ctx.utm_campaign, 120),
        utm_content: str(ctx.utm_content, 120),
        from_meta_ad: !!ctx.fbclid || /facebook|instagram|meta|^fb$|^ig$/i.test(String(ctx.utm_source || '')),
        is_team: !!ctx.team,
      };
    });

  if (rows.length) {
    const { error } = await supabaseAdmin().from('quiz_events').insert(rows);
    if (error) {
      console.error('track insert failed', error.message);
      return new NextResponse(null, { status: 500, headers });
    }
  }
  return new NextResponse(null, { status: 204, headers });
}
