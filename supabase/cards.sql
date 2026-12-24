-- Lyrics cards. Run once in Supabase: SQL Editor → paste → Run.
-- Only the server (service role) reads and writes this table; the public card API hands out one card by its id.

create table if not exists public.cards (
  id          text primary key,
  song_id     text not null,
  order_id    text not null default '',
  recipient   text not null,
  from_name   text,
  title       text,
  language    text,
  cover_line  text,
  opening     text,
  letter      text,
  signature   text,
  things      jsonb not null default '[]',
  closing     text,
  audio_url   text not null,
  duration    numeric not null,
  lines       jsonb not null default '[]',
  synced      boolean not null default false,
  opens       int not null default 0,
  first_opened_at timestamptz,
  created_at  timestamptz not null default now(),
  unique (song_id, order_id)
);

alter table public.cards enable row level security;
-- No policies: the anon and authenticated roles cannot read cards directly.

create or replace function public.card_opened(p_id text)
returns void language sql security definer set search_path = public as $$
  update public.cards set opens = opens + 1, first_opened_at = coalesce(first_opened_at, now()) where id = p_id
$$;
revoke all on function public.card_opened(text) from public, anon, authenticated;
