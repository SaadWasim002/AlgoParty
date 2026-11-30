begin;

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
  with check (member_id = (select auth.uid()) and day = (now() at time zone 'Asia/Kolkata')::date);
create policy own_target_update on public.daily_targets for update to authenticated
  using (member_id = (select auth.uid()) and day = (now() at time zone 'Asia/Kolkata')::date)
  with check (member_id = (select auth.uid()) and day = (now() at time zone 'Asia/Kolkata')::date);

alter table public.logs add column daily_target_slot integer
  check (daily_target_slot is null or (
    daily_target_slot between 1 and 50 and count = 1 and title = '' and topic = ''
    and url = '' and difficulty = ''
  ));
create unique index logs_by_daily_target_slot on public.logs(member_id, day, daily_target_slot)
  where daily_target_slot is not null;
revoke insert on public.logs from authenticated;
grant insert(id, member_id, day, count, title, topic, url, difficulty) on public.logs to authenticated;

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
  if member is null or target_day is distinct from (now() at time zone 'Asia/Kolkata')::date then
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
