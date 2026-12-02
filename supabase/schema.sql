create table if not exists public.rounds (
  id uuid primary key default gen_random_uuid(),
  left_contestant text not null,
  right_contestant text not null,
  left_topic text not null,
  right_topic text not null,
  started_at timestamptz not null default now(),
  ends_at timestamptz not null,
  closed_at timestamptz,
  status text not null default 'open' check (status in ('open', 'closed')),
  left_votes integer not null default 0 check (left_votes >= 0),
  right_votes integer not null default 0 check (right_votes >= 0)
);

alter table public.rounds enable row level security;

create or replace function public.start_round(
  p_left_contestant text,
  p_right_contestant text,
  p_left_topic text,
  p_right_topic text,
  p_duration_seconds integer default 60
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

  insert into public.rounds (
    left_contestant,
    right_contestant,
    left_topic,
    right_topic,
    ends_at
  ) values (
    p_left_contestant,
    p_right_contestant,
    p_left_topic,
    p_right_topic,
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
grant execute on function public.start_round(text, text, text, text, integer) to anon, authenticated;
grant execute on function public.submit_vote(uuid, text) to anon, authenticated;
grant execute on function public.close_round(uuid) to anon, authenticated;

comment on function public.submit_vote is 'Atomically records one image click while the server-side round is open.';
