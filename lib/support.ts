import 'server-only';

// Talks to the n8n "Dil Se – Support (dashboard)" workflow. The songs, emails and song files live in n8n,
// so search and resend go there. Both webhooks check the same key n8n uses for the dashboard (INGEST_SECRET).

const BASE = (process.env.N8N_WEBHOOK_BASE || 'https://dilseshop.app.n8n.cloud/webhook').replace(/\/+$/, '');

export type FoundSong = {
  songId: string;
  status: string;
  email: string;
  name: string;
  recipient: string;
  occasion: string;
  language: string;
  title: string;
  source: string;
  orderId: string;
  createdAt: string;
  downloadUrl: string;
  previewUrl: string;
};

function headers(): Record<string, string> {
  if (!process.env.INGEST_SECRET) throw new Error('INGEST_SECRET is not set');
  return { 'x-dilse-key': process.env.INGEST_SECRET, 'Content-Type': 'application/json' };
}

export async function searchSongs(q: string): Promise<FoundSong[]> {
  const res = await fetch(`${BASE}/dilse/support/songs?q=${encodeURIComponent(q)}`, { headers: headers(), cache: 'no-store' });
  if (!res.ok) throw new Error(`Search failed (${res.status})`);
  const data = await res.json();
  return Array.isArray(data?.songs) ? data.songs : [];
}

export async function resendSong(songId: string, to: string, cardUrl?: string): Promise<{ ok: boolean; to?: string; error?: string }> {
  const res = await fetch(`${BASE}/dilse/support/resend`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({ songId, to, cardUrl: cardUrl || '' }),
    cache: 'no-store',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.ok) return { ok: false, error: data?.error || `Could not send (${res.status})` };
  return { ok: true, to: data.to };
}
