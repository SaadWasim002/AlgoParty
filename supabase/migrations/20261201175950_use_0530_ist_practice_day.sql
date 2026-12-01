begin;

-- Midnight UTC is 5:30 AM IST.
alter policy own_target_insert on public.daily_targets
  with check (member_id = (select auth.uid()) and day = (select (now() at time zone 'UTC')::date));
alter policy own_target_update on public.daily_targets
  using (member_id = (select auth.uid()) and day = (select (now() at time zone 'UTC')::date))
  with check (member_id = (select auth.uid()) and day = (select (now() at time zone 'UTC')::date));

create or replace function public.set_daily_target_check(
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

commit;
