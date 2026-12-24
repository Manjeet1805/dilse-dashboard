// What the public card page may see of a card, and the CORS headers for dilsemelody.com.

export const CARD_COLUMNS =
  'recipient, from_name, title, language, cover_line, opening, letter, signature, things, closing, audio_url, duration, lines, synced';

export function cardCors(origin: string | null): Record<string, string> {
  const list = (process.env.ALLOWED_ORIGINS || 'https://dilsemelody.com').split(',').map((v) => v.trim());
  const o = origin && list.includes(origin) ? origin : null;
  return o ? { 'Access-Control-Allow-Origin': o, 'Access-Control-Allow-Methods': 'GET, OPTIONS', Vary: 'Origin' } : {};
}

export function toPublicCard(d: any) {
  return {
    recipient: d.recipient,
    fromName: d.from_name,
    title: d.title,
    language: d.language,
    coverLine: d.cover_line,
    opening: d.opening,
    letter: d.letter,
    signature: d.signature,
    things: d.things || [],
    closing: d.closing,
    audioUrl: d.audio_url,
    duration: Number(d.duration),
    lines: d.lines || [],
    synced: !!d.synced,
  };
}
