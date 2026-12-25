'use client';
import { useState, useTransition } from 'react';
import { findSongs, sendAgain, type SearchResult } from '@/app/(dash)/songs/actions';
import type { FoundSong } from '@/lib/support';

const STATUS: Record<string, { label: string; color: string }> = {
  delivered: { label: 'Sent to buyer', color: 'var(--good)' },
  paid: { label: 'Paid, sending', color: 'var(--series-1)' },
  ready: { label: 'Not bought', color: 'var(--ink-3)' },
  writing: { label: 'Being made', color: 'var(--warning)' },
  composing: { label: 'Being made', color: 'var(--warning)' },
  failed: { label: 'Failed', color: 'var(--critical)' },
};

const bought = (s: FoundSong) => s.status === 'paid' || s.status === 'delivered';

function when(iso: string) {
  try {
    return new Date(iso).toLocaleString('en-US', { timeZone: 'America/Vancouver', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  } catch { return ''; }
}

export default function SongSearch() {
  const [q, setQ] = useState('');
  const [res, setRes] = useState<SearchResult | null>(null);
  const [pending, start] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const query = q.trim();
    if (query.length < 3) { setRes({ songs: [], cards: {}, error: 'Type at least 3 characters.' }); return; }
    start(async () => setRes(await findSongs(query)));
  }

  return (
    <div className="ss">
      <form className="ss-form" onSubmit={submit} role="search">
        <label htmlFor="ss-q" className="sr-only">Email or song ID</label>
        <input id="ss-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buyer’s email, or part of it" autoComplete="off" spellCheck={false} />
        <button className="btn primary" type="submit" disabled={pending}>{pending ? 'Searching…' : 'Search'}</button>
      </form>

      {res?.error && <p className="ss-msg bad" role="alert">{res.error}</p>}
      {res && !res.error && res.songs.length === 0 && <p className="ss-msg">No songs found for “{q.trim()}”. Check the spelling, or search for only the part before the @.</p>}
      {res && res.songs.length > 0 && (
        <>
          <p className="ss-msg">{res.songs.length === 30 ? 'Showing the newest 30 songs.' : `${res.songs.length} ${res.songs.length === 1 ? 'song' : 'songs'} found.`}</p>
          <div className="table-scroll">
            <table className="data ss-table">
              <thead><tr><th>Made</th><th>Song for</th><th>Email</th><th>Status</th><th className="r">Actions</th></tr></thead>
              <tbody>
                {res.songs.map((s) => <Row key={s.songId} s={s} card={res.cards[s.songId]} />)}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

function Row({ s, card }: { s: FoundSong; card?: string }) {
  const [open, setOpen] = useState(false);
  const [to, setTo] = useState(s.email);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const st = STATUS[s.status] || { label: s.status || 'Unknown', color: 'var(--ink-3)' };

  function send(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    start(async () => {
      const r = await sendAgain(s.songId, to, card);
      setMsg(r.ok ? { ok: true, text: `Sent to ${r.to || to}.` } : { ok: false, text: r.error || 'Could not send.' });
      if (r.ok) setOpen(false);
    });
  }

  return (
    <>
      <tr>
        <td className="ss-when">{when(s.createdAt)}</td>
        <td>
          <strong>{s.name || '—'}</strong>
          <div className="ss-meta">{[s.recipient, s.language, s.source === 'team' ? 'Team song' : ''].filter(Boolean).join(' · ')}</div>
          {s.title && <div className="ss-meta">{s.title}</div>}
        </td>
        <td className="ss-email">{s.email || '—'}</td>
        <td><span className="status"><i style={{ background: st.color }} aria-hidden />{st.label}</span></td>
        <td className="r">
          <div className="ss-actions">
            {bought(s) && s.downloadUrl && <a className="btn" href={s.downloadUrl} target="_blank" rel="noreferrer">Download</a>}
            {!bought(s) && s.previewUrl && <a className="btn" href={s.previewUrl} target="_blank" rel="noreferrer">Preview</a>}
            {card && <a className="btn" href={card} target="_blank" rel="noreferrer">Lyrics card</a>}
            {bought(s) && <button className="btn primary" type="button" onClick={() => { setOpen(!open); setMsg(null); }} aria-expanded={open}>Resend email</button>}
          </div>
          {msg && <div className={`ss-note ${msg.ok ? 'good' : 'bad'}`} role="status">{msg.text}</div>}
        </td>
      </tr>
      {open && (
        <tr className="ss-resend">
          <td colSpan={5}>
            <form onSubmit={send}>
              <label htmlFor={`to-${s.songId}`}>Send the song email to</label>
              <input id={`to-${s.songId}`} type="email" value={to} onChange={(e) => setTo(e.target.value)} required />
              <button className="btn primary" type="submit" disabled={pending}>{pending ? 'Sending…' : 'Send'}</button>
              <button className="btn" type="button" onClick={() => setOpen(false)}>Cancel</button>
              <span className="ss-hint">Same email as after the purchase: download button and lyrics{card ? ', plus the lyrics card link' : ''}.</span>
            </form>
          </td>
        </tr>
      )}
    </>
  );
}
