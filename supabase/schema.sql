-- Dil Se dashboard: database schema.
-- Run once in Supabase: SQL Editor -> New query -> paste this file -> Run.
-- Safe to run again: everything is "create or replace" / "if not exists".
--
-- Reporting days follow the shop time zone (British Columbia).

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Quiz events (sent by the quiz on dilsemelody.com through /api/track)
-- ---------------------------------------------------------------------------
create table if not exists public.quiz_events (
  id            bigint generated always as identity primary key,
  ts            timestamptz not null default now(),
  session_id    text not null,
  event         text not null,          -- page_view, quiz_start, step_view, email_view, quiz_submit,
                                         -- preview_ready, preview_play, unlock, checkout_start, song_error
  step_key      text,                   -- who, nick, occ, ... for step_view
  step_index    int,
  song_id       text,
  props         jsonb not null default '{}'::jsonb,  -- recipient, occasion, style, language, voice, wait_ms ...
  device        text,                   -- mobile | tablet | desktop
  country       text,
  shop_lang     text,
  utm_source    text,
  utm_medium    text,
  utm_campaign  text,
  utm_content   text,
  from_meta_ad  boolean not null default false,
  is_team       boolean not null default false
);
create index if not exists quiz_events_ts_idx on public.quiz_events (ts);
create index if not exists quiz_events_session_idx on public.quiz_events (session_id);
create index if not exists quiz_events_song_idx on public.quiz_events (song_id) where song_id is not null;
create index if not exists quiz_events_event_ts_idx on public.quiz_events (event, ts);

-- ---------------------------------------------------------------------------
-- Songs (status updates sent by the n8n song engine through /api/ingest/song)
-- ---------------------------------------------------------------------------
create table if not exists public.songs (
  song_id       text primary key,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  status        text not null default 'writing',   -- writing | composing | ready | failed | delivered
  source        text not null default 'shop',      -- shop | team
  language      text,
  style         text,
  recipient     text,
  occasion      text,
  voice         text,
  error         text,
  ready_at      timestamptz,
  duration_sec  numeric,
  order_id      text
);
create index if not exists songs_created_idx on public.songs (created_at);

-- ---------------------------------------------------------------------------
-- Shopify orders (webhook + sync from the Shopify Admin API)
-- ---------------------------------------------------------------------------
create table if not exists public.orders (
  id              text primary key,        -- Shopify order id
  name            text,                    -- #1001
  created_at      timestamptz not null,
  financial_status text,
  total_usd       numeric not null default 0,  -- shop currency (USD)
  refunded_usd    numeric not null default 0,
  presentment_currency text,
  presentment_total numeric,
  country         text,
  song_id         text,
  discount_codes  text[],
  utm_source      text,
  utm_medium      text,
  utm_campaign    text,
  utm_content     text,
  cancelled       boolean not null default false,
  test            boolean not null default false,
  synced_at       timestamptz not null default now()
);
create index if not exists orders_created_idx on public.orders (created_at);
create index if not exists orders_song_idx on public.orders (song_id);

-- ---------------------------------------------------------------------------
-- Meta ad spend (entered by hand in the dashboard, USD)
-- A daily default that applies from a start date, plus per-day corrections.
-- ---------------------------------------------------------------------------
create table if not exists public.ad_spend_defaults (
  id          bigint generated always as identity primary key,
  valid_from  date not null unique,
  amount_usd  numeric not null check (amount_usd >= 0),
  created_by  text,
  created_at  timestamptz not null default now()
);

create table if not exists public.ad_spend_days (
  day         date primary key,
  amount_usd  numeric not null check (amount_usd >= 0),
  note        text,
  updated_by  text,
  updated_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Row level security: signed-in team members can read everything and edit ad spend.
-- Events, songs and orders are written only by the server (service role).
-- ---------------------------------------------------------------------------
alter table public.quiz_events       enable row level security;
alter table public.songs             enable row level security;
alter table public.orders            enable row level security;
alter table public.ad_spend_defaults enable row level security;
alter table public.ad_spend_days     enable row level security;

drop policy if exists "team reads events" on public.quiz_events;
create policy "team reads events" on public.quiz_events for select to authenticated using (true);
drop policy if exists "team reads songs" on public.songs;
create policy "team reads songs" on public.songs for select to authenticated using (true);
drop policy if exists "team reads orders" on public.orders;
create policy "team reads orders" on public.orders for select to authenticated using (true);

drop policy if exists "team manages spend defaults" on public.ad_spend_defaults;
create policy "team manages spend defaults" on public.ad_spend_defaults for all to authenticated using (true) with check (true);
drop policy if exists "team manages spend days" on public.ad_spend_days;
create policy "team manages spend days" on public.ad_spend_days for all to authenticated using (true) with check (true);

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.shop_day(t timestamptz) returns date
language sql immutable as $$ select (t at time zone 'America/Vancouver')::date $$;

create or replace function public.shop_range_start(d date) returns timestamptz
language sql immutable as $$ select (d::timestamp at time zone 'America/Vancouver') $$;

-- Ad spend per day: a correction wins, otherwise the latest default that started on or before the day.
create or replace function public.dash_spend_days(p_from date, p_to date)
returns table(day date, amount_usd numeric, kind text)
language sql stable security invoker as $$
  select d::date as day,
         coalesce(o.amount_usd, df.amount_usd, 0) as amount_usd,
         case when o.day is not null then 'override' when df.amount_usd is not null then 'default' else 'none' end as kind
  from generate_series(p_from, p_to, interval '1 day') d
  left join public.ad_spend_days o on o.day = d::date
  left join lateral (
    select amount_usd from public.ad_spend_defaults x
    where x.valid_from <= d::date order by x.valid_from desc limit 1
  ) df on true
  order by 1
$$;

-- Orders that count as sales: not cancelled, not test, not team.
create or replace view public.sales as
  select o.*, public.shop_day(o.created_at) as day, (o.total_usd - o.refunded_usd) as net_usd
  from public.orders o
  left join public.songs s on s.song_id = o.song_id
  where not o.cancelled and not o.test and coalesce(s.source, 'shop') <> 'team';
alter view public.sales set (security_invoker = on);

-- Customer quiz events only (team page excluded).
create or replace view public.events as
  select e.*, public.shop_day(e.ts) as day from public.quiz_events e where not e.is_team;
alter view public.events set (security_invoker = on);

-- ---------------------------------------------------------------------------
-- Daily series for the overview
-- ---------------------------------------------------------------------------
create or replace function public.dash_daily(p_from date, p_to date)
returns table(day date, revenue numeric, purchases int, starts int, submits int, spend numeric)
language sql stable security invoker as $$
  with days as (select d::date as day from generate_series(p_from, p_to, interval '1 day') d),
  s as (select day, sum(net_usd) rev, count(*)::int n from public.sales where day between p_from and p_to group by 1),
  e as (
    select day,
      count(distinct session_id) filter (where event = 'quiz_start')::int starts,
      count(distinct session_id) filter (where event = 'quiz_submit')::int submits
    from public.events where day between p_from and p_to group by 1
  )
  select days.day, coalesce(s.rev, 0), coalesce(s.n, 0), coalesce(e.starts, 0), coalesce(e.submits, 0), sp.amount_usd
  from days
  left join s on s.day = days.day
  left join e on e.day = days.day
  left join public.dash_spend_days(p_from, p_to) sp on sp.day = days.day
  order by 1
$$;

-- ---------------------------------------------------------------------------
-- Funnel: distinct quiz sessions that reached each point, plus the median time spent on each question.
-- Purchases are orders whose song came from a quiz session in the range.
-- ---------------------------------------------------------------------------
create or replace function public.dash_funnel(p_from date, p_to date)
returns table(stage text, sessions int, median_sec numeric)
language sql stable security invoker as $$
  with ev as (select * from public.events where day between p_from and p_to),
  steps as (
    select session_id, step_key, ts,
           lead(ts) over (partition by session_id order by ts) as next_ts
    from ev where event in ('step_view', 'email_view', 'quiz_submit')
  ),
  step_time as (
    select step_key, percentile_cont(0.5) within group (order by extract(epoch from next_ts - ts)) as med
    from steps where step_key is not null and next_ts is not null and next_ts - ts < interval '30 minutes'
    group by 1
  ),
  counts as (
    select 'page_view' as stage, count(distinct session_id)::int n from ev where event = 'page_view'
    union all select 'quiz_start', count(distinct session_id)::int from ev where event = 'quiz_start'
    union all select 'step:' || step_key, count(distinct session_id)::int from ev where event = 'step_view' and step_key is not null group by step_key
    union all select 'email_view', count(distinct session_id)::int from ev where event = 'email_view'
    union all select 'quiz_submit', count(distinct session_id)::int from ev where event = 'quiz_submit'
    union all select 'preview_ready', count(distinct session_id)::int from ev where event = 'preview_ready'
    union all select 'preview_play', count(distinct session_id)::int from ev where event = 'preview_play'
    union all select 'unlock', count(distinct session_id)::int from ev where event = 'unlock'
    union all select 'checkout_start', count(distinct session_id)::int from ev where event = 'checkout_start'
    union all select 'purchase', count(distinct e.session_id)::int
      from ev e join public.sales s on s.song_id = e.song_id
      where e.event = 'quiz_submit'
  )
  select c.stage, c.n,
         case when c.stage like 'step:%' then round(st.med::numeric, 0) end
  from counts c
  left join step_time st on 'step:' || st.step_key = c.stage
$$;

-- ---------------------------------------------------------------------------
-- Breakdown: which answers / traffic sources convert.
-- p_dim: recipient | occasion | style | language | voice | device | country | campaign
-- ---------------------------------------------------------------------------
create or replace function public.dash_breakdown(p_dim text, p_from date, p_to date)
returns table(value text, starts int, submits int, purchases int, revenue numeric)
language sql stable security invoker as $$
  with ev as (select * from public.events where day between p_from and p_to),
  sess as (
    select session_id,
      max(case p_dim
            when 'device' then device
            when 'country' then country
            when 'campaign' then coalesce(utm_campaign, case when from_meta_ad then 'Meta (no campaign tag)' end, 'No ad / direct')
            else props ->> p_dim end) as v,
      bool_or(event = 'quiz_start') started,
      bool_or(event = 'quiz_submit') submitted,
      max(song_id) filter (where event = 'quiz_submit') as song_id
    from ev group by 1
  )
  select coalesce(nullif(trim(sess.v), ''), 'Unknown') as value,
         count(*) filter (where started)::int,
         count(*) filter (where submitted)::int,
         count(s.id)::int,
         coalesce(sum(s.net_usd), 0)
  from sess left join public.sales s on s.song_id = sess.song_id
  group by 1
  having count(*) filter (where started or submitted) > 0
  order by 3 desc, 2 desc
$$;

-- ---------------------------------------------------------------------------
-- Songs: daily counts, wait time, failure reasons (customer songs only)
-- ---------------------------------------------------------------------------
create or replace function public.dash_songs_daily(p_from date, p_to date)
returns table(day date, created int, ready int, failed int, median_ready_sec numeric)
language sql stable security invoker as $$
  with days as (select d::date as day from generate_series(p_from, p_to, interval '1 day') d),
  s as (
    select public.shop_day(created_at) as day,
      count(*)::int created,
      count(*) filter (where status in ('ready', 'delivered'))::int ready,
      count(*) filter (where status = 'failed')::int failed,
      percentile_cont(0.5) within group (order by extract(epoch from ready_at - created_at)) filter (where ready_at is not null) med
    from public.songs where source <> 'team' and public.shop_day(created_at) between p_from and p_to
    group by 1
  )
  select days.day, coalesce(s.created, 0), coalesce(s.ready, 0), coalesce(s.failed, 0), round(s.med::numeric, 0)
  from days left join s on s.day = days.day order by 1
$$;

create or replace function public.dash_song_errors(p_from date, p_to date)
returns table(reason text, songs int, last_seen timestamptz)
language sql stable security invoker as $$
  select left(regexp_replace(coalesce(error, 'Unknown'), '\s+', ' ', 'g'), 140), count(*)::int, max(updated_at)
  from public.songs
  where status = 'failed' and source <> 'team' and public.shop_day(created_at) between p_from and p_to
  group by 1 order by 2 desc limit 20
$$;

grant execute on function public.dash_spend_days(date, date) to authenticated;
grant execute on function public.dash_daily(date, date) to authenticated;
grant execute on function public.dash_funnel(date, date) to authenticated;
grant execute on function public.dash_breakdown(text, date, date) to authenticated;
grant execute on function public.dash_songs_daily(date, date) to authenticated;
grant execute on function public.dash_song_errors(date, date) to authenticated;
grant select on public.sales, public.events to authenticated;
