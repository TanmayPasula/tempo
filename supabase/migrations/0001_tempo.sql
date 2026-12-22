-- Tempo: one private row per player per kind of data, plus a daily coach allowance.
create table public.player_state (
  user_id uuid not null references auth.users (id) on delete cascade,
  key text not null check (key in ('games','reviews','deck','gut','seconds','puzzles','lessons','chats','profile','todo','plans','dailies')),
  value jsonb not null,
  updated_ms bigint not null,
  primary key (user_id, key),
  check (pg_column_size(value) < 4000000)
);
alter table public.player_state enable row level security;
revoke all on public.player_state from anon;
grant select, insert, update, delete on public.player_state to authenticated;
create policy "own rows: read"   on public.player_state for select to authenticated using ((select auth.uid()) = user_id);
create policy "own rows: insert" on public.player_state for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own rows: update" on public.player_state for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own rows: delete" on public.player_state for delete to authenticated using ((select auth.uid()) = user_id);

-- Coach calls per player per day. Players cannot read or edit it; only the Edge Function (service role) can.
create table public.coach_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null default current_date,
  calls int not null default 0,
  primary key (user_id, day)
);
alter table public.coach_usage enable row level security;
revoke all on public.coach_usage from anon, authenticated;

-- Adds one call and returns the new count, in a single atomic step.
create function public.coach_take(p_user uuid) returns int
language sql security invoker set search_path = '' as $$
  insert into public.coach_usage as u (user_id, day, calls) values (p_user, current_date, 1)
  on conflict (user_id, day) do update set calls = u.calls + 1
  returning calls;
$$;
revoke execute on function public.coach_take(uuid) from public, anon, authenticated;
grant execute on function public.coach_take(uuid) to service_role;
grant select, insert, update on public.coach_usage to service_role;

-- Lets a signed-in player erase their own account; their rows go with it.
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
