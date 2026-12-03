begin;

-- One private study group per project. Only the operator can issue invitations.
create table public.invites (
  email text primary key check (email = lower(trim(email)))
);
-- Set invite_required to true when the group returns to invite-only registration.
create table public.registration_settings (
  id boolean primary key default true check (id),
  invite_required boolean not null default false
);
insert into public.registration_settings (id, invite_required) values (true, false);
alter table public.registration_settings enable row level security;
revoke all on public.registration_settings from public, anon, authenticated;
create table public.members (
  id uuid primary key references auth.users on delete cascade,
  name text not null check (length(trim(name)) between 1 and 40),
  leetcode_url text not null default '' check (
    leetcode_url = '' or (
      length(leetcode_url) <= 200 and
      leetcode_url ~ '^https://leetcode[.]com/u/[A-Za-z0-9_-]+/$'
    )
  )
);
create table public.logs (
  id uuid primary key,
  member_id uuid not null references public.members on delete cascade,
  day date not null check (day <= (now() at time zone 'Asia/Kolkata')::date),
  count integer not null check (count between 1 and 500),
  title text not null default '' check (length(title) <= 160),
  topic text not null default '' check (length(topic) <= 60),
  url text not null default '' check (url = '' or (url ~ '^https?://' and count = 1)),
  difficulty text not null default '' check (difficulty in ('','Easy','Medium','Hard'))
);
create unique index one_named_solve on public.logs(member_id,url) where url <> '';
create index logs_by_member_day on public.logs(member_id,day);
alter table public.invites enable row level security;
alter table public.members enable row level security;
alter table public.logs enable row level security;

create function public.is_member() returns boolean language sql stable security definer
set search_path = '' as $$
  select exists(select 1 from public.members where id = (select auth.uid()));
$$;
create function public.join_party(display_name text) returns void language plpgsql security definer
set search_path = '' as $$
begin
  if not exists (select 1 from auth.users u
    where u.id = auth.uid() and u.email is not null) then
    raise exception 'Sign in with your email to join the study group.';
  end if;
  -- Existing members can keep signing in after registration becomes invite-only.
  if exists (select 1 from public.members where id = auth.uid()) then
    return;
  end if;
  if (select invite_required from public.registration_settings where id = true)
    and not exists (select 1 from auth.users u join public.invites i on i.email = lower(u.email)
      where u.id = auth.uid()) then
    raise exception 'An invitation is required to join the study group.';
  end if;
  insert into public.members(id,name) values(auth.uid(),trim(display_name)) on conflict (id) do nothing;
end;
$$;
revoke all on public.invites, public.members, public.logs from public, anon, authenticated;
revoke all on function public.is_member(), public.join_party(text) from public, anon;
grant execute on function public.is_member(), public.join_party(text) to authenticated;
grant select on public.members, public.logs to authenticated;
grant update(name,leetcode_url) on public.members to authenticated;
grant insert, delete on public.logs to authenticated;
grant update(day,count,title,topic,url,difficulty) on public.logs to authenticated;
create policy party_profiles on public.members for select to authenticated using (public.is_member());
create policy own_profile_update on public.members for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy party_logs on public.logs for select to authenticated using (public.is_member());
create policy own_insert on public.logs for insert to authenticated with check (member_id = auth.uid());
create policy own_update on public.logs for update to authenticated using (member_id = auth.uid()) with check (member_id = auth.uid());
create policy own_delete on public.logs for delete to authenticated using (member_id = auth.uid());

-- Attach details to one unnamed solve. Row locking keeps simultaneous edits consistent.
create function public.describe_solve(source_id uuid, new_id uuid, problem_name text,
  problem_url text, problem_topic text, problem_difficulty text) returns void
language plpgsql security invoker set search_path = '' as $$
declare original public.logs;
begin
  select * into strict original from public.logs where id = source_id
    and member_id = auth.uid() and title = '' and url = '' for update;
  if trim(problem_name) = '' and trim(problem_url) = '' then
    raise exception 'Enter a problem name or URL.';
  end if;
  if original.count = 1 then
    update public.logs set title = problem_name, url = problem_url, topic = problem_topic,
      difficulty = problem_difficulty where id = source_id;
  else
    update public.logs set count = count - 1 where id = source_id;
    insert into public.logs(id,member_id,day,count,title,url,topic,difficulty)
      values(new_id,auth.uid(),original.day,1,problem_name,problem_url,problem_topic,problem_difficulty);
  end if;
end;
$$;
revoke all on function public.describe_solve(uuid,uuid,text,text,text,text) from public, anon;
grant execute on function public.describe_solve(uuid,uuid,text,text,text,text) to authenticated;

alter table public.members add column neetcode_username text not null default ''
  check (neetcode_username ~ '^[A-Za-z0-9_.-]{0,80}$');
grant update(neetcode_username) on public.members to authenticated;

create table public.daily_targets (
  member_id uuid not null references public.members on delete cascade,
  day date not null,
  target_count integer not null check (target_count between 1 and 50),
  primary key (member_id, day)
);
alter table public.daily_targets enable row level security;
revoke all on public.daily_targets from public, anon, authenticated;
grant select, insert on public.daily_targets to authenticated;
grant update(target_count) on public.daily_targets to authenticated;
create policy party_targets on public.daily_targets for select to authenticated
  using (public.is_member());
create policy own_target_insert on public.daily_targets for insert to authenticated
  with check (member_id = (select auth.uid()) and day = (select (now() at time zone 'UTC')::date));
create policy own_target_update on public.daily_targets for update to authenticated
  using (member_id = (select auth.uid()) and day = (select (now() at time zone 'UTC')::date))
  with check (member_id = (select auth.uid()) and day = (select (now() at time zone 'UTC')::date));

alter table public.logs add column daily_target_slot integer
  check (daily_target_slot is null or (
    daily_target_slot between 1 and 50 and count = 1 and title = '' and topic = ''
    and url = '' and difficulty = ''
  ));
create unique index logs_by_daily_target_slot on public.logs(member_id, day, daily_target_slot)
  where daily_target_slot is not null;
revoke insert on public.logs from authenticated;
grant insert(id, member_id, day, count, title, topic, url, difficulty) on public.logs to authenticated;

alter table public.logs add column created_at timestamptz default clock_timestamp();

-- Older editors send the timestamp back when saving an edit.
create function public.preserve_log_created_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.created_at := old.created_at;
  return new;
end;
$$;
revoke all on function public.preserve_log_created_at() from public, anon, authenticated;
create trigger preserve_log_created_at before update of created_at on public.logs
  for each row when (old.created_at is distinct from new.created_at)
  execute function public.preserve_log_created_at();
grant update(created_at) on public.logs to authenticated;

-- Editing a checklist solve in the practice log turns it into a regular solve.
create function public.detach_daily_target_slot() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.daily_target_slot is not null and
    (new.day, new.count, new.title, new.topic, new.url, new.difficulty) is distinct from
    (old.day, old.count, old.title, old.topic, old.url, old.difficulty) then
    new.daily_target_slot := null;
  end if;
  return new;
end;
$$;
revoke all on function public.detach_daily_target_slot() from public, anon, authenticated;
create trigger detach_daily_target_slot before update on public.logs
  for each row execute function public.detach_daily_target_slot();

create function public.save_daily_target(target_day date, goal integer)
returns public.daily_targets language sql security invoker set search_path = '' as $$
  insert into public.daily_targets (member_id, day, target_count)
  values (auth.uid(), target_day, goal)
  on conflict (member_id, day) do update set target_count = excluded.target_count
  returning *;
$$;

create function public.set_daily_target_check(
  target_day date, slot integer, solve_id uuid, completed boolean
) returns public.logs language plpgsql security definer set search_path = '' as $$
declare
  member uuid := auth.uid();
  goal integer;
  result public.logs;
begin
  if member is null or target_day is distinct from (now() at time zone 'UTC')::date then
    raise exception 'Only today''s checklist can be changed.';
  end if;

  select target_count into goal from public.daily_targets
    where member_id = member and day = target_day for update;
  if goal is null or slot is null or slot < 1 or slot > goal
    or solve_id is null or completed is null then
    raise exception 'Refresh your daily target and try again.';
  end if;

  if completed then
    insert into public.logs (id, member_id, day, count, daily_target_slot)
      values (solve_id, member, target_day, 1, slot)
      on conflict do nothing
      returning * into result;
    if result.id is null then
      select * into result from public.logs
        where member_id = member and day = target_day and daily_target_slot = slot;
      if result.id is null then
        raise exception 'Refresh your daily target and try again.';
      end if;
    end if;
  else
    delete from public.logs
      where id = solve_id and member_id = member and day = target_day and daily_target_slot = slot
      returning * into result;
    if result.id is null then
      raise exception 'This solve has changed. Review the updated checklist.';
    end if;
  end if;
  return result;
end;
$$;

revoke all on function public.save_daily_target(date, integer),
  public.set_daily_target_check(date, integer, uuid, boolean) from public, anon;
grant execute on function public.save_daily_target(date, integer),
  public.set_daily_target_check(date, integer, uuid, boolean) to authenticated;

commit;
