'use server';
import { supabaseServer } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { resendSong, searchSongs, type FoundSong } from '@/lib/support';

async function signedIn() {
  const db = await supabaseServer();
  const { data } = await db.auth.getUser();
  return !!data.user;
}

export type SearchResult = { songs: FoundSong[]; cards: Record<string, string>; error?: string };

/** Find songs by the buyer's email (part of it is enough) or by song id. */
export async function findSongs(q: string): Promise<SearchResult> {
  if (!(await signedIn())) return { songs: [], cards: {}, error: 'Please sign in again.' };
  const query = String(q || '').trim();
  if (query.length < 3) return { songs: [], cards: {}, error: 'Type at least 3 characters.' };
  try {
    const songs = await searchSongs(query);
    // Lyrics cards for these songs, so support can send the card link too.
    const ids = songs.map((s) => s.songId);
    const cards: Record<string, string> = {};
    if (ids.length) {
      const { data } = await supabaseAdmin().from('cards').select('id, song_id').in('song_id', ids);
      const page = process.env.CARD_PAGE_URL || 'https://dilsemelody.com/pages/card';
      (data || []).forEach((c: { id: string; song_id: string }) => { cards[c.song_id] = `${page}?id=${c.id}`; });
    }
    return { songs, cards };
  } catch (e) {
    return { songs: [], cards: {}, error: e instanceof Error ? e.message : 'Search failed.' };
  }
}

/** Send the song email again, to the buyer's address or another one. */
export async function sendAgain(songId: string, to: string, cardUrl?: string) {
  if (!(await signedIn())) return { ok: false, error: 'Please sign in again.' };
  if (!/^[A-Za-z0-9]{8,40}$/.test(songId)) return { ok: false, error: 'Unknown song.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(to || '').trim())) return { ok: false, error: 'Enter a valid email address.' };
  try {
    return await resendSong(songId, String(to).trim(), cardUrl);
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Could not send.' };
  }
}
