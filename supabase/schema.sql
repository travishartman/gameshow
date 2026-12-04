create table if not exists public.rounds (
  id uuid primary key default gen_random_uuid(),
  left_contestant text not null,
  right_contestant text not null,
  left_topic text not null,
  right_topic text not null,
  active_side text not null default 'left',
  started_at timestamptz not null default now(),
  ends_at timestamptz not null,
  closed_at timestamptz,
  status text not null default 'open' check (status in ('open', 'closed')),
  left_votes integer not null default 0 check (left_votes >= 0),
  right_votes integer not null default 0 check (right_votes >= 0)
);

-- migration: adds the "which side is speaking" flag for pre-existing deployments
alter table public.rounds add column if not exists active_side text not null default 'left';
alter table public.rounds drop constraint if exists rounds_active_side_check;
alter table public.rounds add constraint rounds_active_side_check check (active_side in ('left', 'right'));

alter table public.rounds enable row level security;

-- anon needs read access so Supabase Realtime can push row changes to every connected browser
drop policy if exists "anyone can read rounds" on public.rounds;
create policy "anyone can read rounds" on public.rounds for select using (true);

-- holds the announced matchup/topic so every client can render it before voting opens
create table if not exists public.picks (
  id uuid primary key default gen_random_uuid(),
  left_contestant text not null,
  right_contestant text not null,
  left_topic text not null,
  right_topic text not null,
  created_at timestamptz not null default now()
);

alter table public.picks enable row level security;

drop policy if exists "anyone can read picks" on public.picks;
create policy "anyone can read picks" on public.picks for select using (true);

create or replace function public.announce_pick(
  p_left_contestant text,
  p_right_contestant text,
  p_left_topic text,
  p_right_topic text
)
returns public.picks
language plpgsql
security definer
set search_path = public
as $$
declare
  new_pick public.picks;
begin
  insert into public.picks (left_contestant, right_contestant, left_topic, right_topic)
  values (p_left_contestant, p_right_contestant, p_left_topic, p_right_topic)
  returning * into new_pick;

  return new_pick;
end;
$$;

-- old 5-arg signature is replaced by the 6-arg version below (Postgres treats differing
-- parameter lists as distinct overloads, so the old one must be dropped explicitly)
drop function if exists public.start_round(text, text, text, text, integer);

create or replace function public.start_round(
  p_left_contestant text,
  p_right_contestant text,
  p_left_topic text,
  p_right_topic text,
  p_duration_seconds integer default 60,
  p_active_side text default 'left'
)
returns public.rounds
language plpgsql
security definer
set search_path = public
as $$
declare
  new_round public.rounds;
begin
  if p_duration_seconds < 1 or p_duration_seconds > 300 then
    raise exception 'Invalid round duration';
  end if;

  if p_active_side not in ('left', 'right') then
    raise exception 'Invalid active side';
  end if;

  insert into public.rounds (
    left_contestant,
    right_contestant,
    left_topic,
    right_topic,
    active_side,
    ends_at
  ) values (
    p_left_contestant,
    p_right_contestant,
    p_left_topic,
    p_right_topic,
    p_active_side,
    now() + make_interval(secs => p_duration_seconds)
  ) returning * into new_round;

  return new_round;
end;
$$;

create or replace function public.submit_vote(
  p_round_id uuid,
  p_side text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_side not in ('left', 'right') then
    raise exception 'Invalid vote side';
  end if;

  update public.rounds
  set left_votes = case when p_side = 'left' then left_votes + 1 else left_votes end,
      right_votes = case when p_side = 'right' then right_votes + 1 else right_votes end
  where id = p_round_id
    and status = 'open'
    and now() < ends_at;

  if not found then
    raise exception 'Round is closed or does not exist';
  end if;
end;
$$;

create or replace function public.close_round(p_round_id uuid)
returns public.rounds
language plpgsql
security definer
set search_path = public
as $$
declare
  closed_round public.rounds;
begin
  if now() < (select ends_at from public.rounds where id = p_round_id) then
    raise exception 'Round is still open';
  end if;

  update public.rounds
  set status = 'closed', closed_at = now()
  where id = p_round_id
    and status = 'open'
  returning * into closed_round;

  if closed_round.id is null then
    select * into closed_round from public.rounds where id = p_round_id;
  end if;

  return closed_round;
end;
$$;

revoke all on public.rounds from anon, authenticated;
grant select on public.rounds to anon, authenticated;
revoke all on public.picks from anon, authenticated;
grant select on public.picks to anon, authenticated;

grant execute on function public.start_round(text, text, text, text, integer, text) to anon, authenticated;
grant execute on function public.submit_vote(uuid, text) to anon, authenticated;
grant execute on function public.close_round(uuid) to anon, authenticated;
grant execute on function public.announce_pick(text, text, text, text) to anon, authenticated;

comment on function public.submit_vote is 'Atomically records one image click while the server-side round is open.';
comment on function public.announce_pick is 'Broadcasts the host-picked matchup/topic to every connected client via Realtime.';

-- enable Realtime push for both tables (idempotent: skips if already added)
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'rounds'
  ) then
    alter publication supabase_realtime add table public.rounds;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'picks'
  ) then
    alter publication supabase_realtime add table public.picks;
  end if;
end $$;
