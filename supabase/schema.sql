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
    where u.id = auth.uid() and u.email_confirmed_at is not null) then
    raise exception 'Confirm your email before joining the study group.';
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
commit;
