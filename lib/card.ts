// Builds the lyric lines of a lyrics card and the second each line starts at.
// Suno's word timestamps follow the lyrics it sang (often in native script);
// the card shows the romanized lyrics, which have the same lines in the same order.

export type CardLine = { t: number; text: string } | { gap: true };
export type AlignedWord = { word?: string; startS?: number; endS?: number };

const TAG = /^\s*\[[^\]]*\]\s*$/;

/** Lyrics without section tags; a blank line or a tag between lines becomes a gap. */
export function lyricLines(lyrics: string): Array<string | null> {
  const out: Array<string | null> = [];
  String(lyrics || '').replace(/\r/g, '').split('\n').forEach((raw) => {
    const line = raw.trim();
    if (!line || TAG.test(line)) {
      if (out.length && out[out.length - 1] !== null) out.push(null);
      return;
    }
    out.push(line);
  });
  while (out.length && out[out.length - 1] === null) out.pop();
  return out;
}

/** Start and end second of every sung line, read from Suno's aligned words. */
export function sungLines(words: AlignedWord[]): Array<{ start: number; end: number }> {
  // Join all words first: Suno sometimes splits a tag over two words ("sada\n\n[" + "Outro]").
  let full = '';
  const startAt: number[] = [], endAt: number[] = [];
  for (const w of words || []) {
    const text = String(w?.word ?? '');
    const start = Number(w?.startS);
    if (!Number.isFinite(start)) continue;
    const end = Number.isFinite(Number(w?.endS)) ? Number(w?.endS) : start;
    full += text;
    for (let k = 0; k < text.length; k++) { startAt.push(start); endAt.push(end); }
  }
  // A section tag always ends a line; keep the string length so offsets still match.
  full = full.replace(/\[[^\]]*\]/g, (m) => '\n' + ' '.repeat(m.length - 1));
  const lines: Array<{ start: number; end: number }> = [];
  let pos = 0;
  for (const line of full.split('\n')) {
    const a = line.search(/\S/);
    if (a !== -1) {
      const b = line.length - line.trimEnd().length;
      lines.push({ start: startAt[pos + a], end: endAt[pos + line.length - 1 - b] });
    }
    pos += line.length + 1;
  }
  return lines;
}

/** Lines for the card, each with the second it starts. Falls back to an even spread when the counts differ. */
export function buildCardLines(lyrics: string, words: AlignedWord[], duration: number): CardLine[] {
  const shown = lyricLines(lyrics);
  const texts = shown.filter((l): l is string => l !== null);
  if (!texts.length) return [];
  const sung = sungLines(words);
  let times: number[];
  if (sung.length === texts.length) {
    times = sung.map((s) => s.start);
  } else {
    const first = sung[0]?.start ?? Math.max(0, duration * 0.06);
    const last = sung[sung.length - 1]?.end ?? duration * 0.94;
    const total = texts.reduce((n, t) => n + t.length, 0) || 1;
    let acc = 0;
    times = texts.map((t) => { const at = first + (last - first) * (acc / total); acc += t.length; return at; });
  }
  let prev = 0, i = 0;
  return shown.map((text) => {
    if (text === null) return { gap: true as const };
    const t = Math.max(prev, Math.round(times[i++] * 100) / 100);
    prev = t;
    return { t, text };
  });
}

/** Short random id for the card link: 16 letters and digits. */
export function cardId(): string {
  const abc = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => abc[b % abc.length]).join('');
}
