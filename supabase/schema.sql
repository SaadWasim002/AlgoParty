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

-- The catalog and inventory are private. Members see their own collection through the wardrobe RPC.
create schema party_rewards;
revoke all on schema party_rewards from public, anon, authenticated;
grant usage on schema party_rewards to authenticated;

create table party_rewards.avatar_cosmetics (
  id text primary key,
  slot text not null check (slot in ('color', 'ring', 'accessory')),
  label text not null,
  -- Null is reserved for rewards that only appear after discovery.
  minimum_level integer check (minimum_level >= 1)
);

insert into party_rewards.avatar_cosmetics (id, slot, label, minimum_level) values
  ('lavender', 'color', 'Lavender', 1),
  ('mint', 'color', 'Mint', 1),
  ('peach', 'color', 'Peach', 1),
  ('sky', 'color', 'Sky', 1),
  ('plum', 'color', 'Plum', 2),
  ('plain', 'ring', 'Plain', 1),
  ('outline', 'ring', 'Outline', 1),
  ('violet', 'ring', 'Violet double ring', 3),
  ('aurora', 'ring', 'Aurora ring', 10),
  ('none', 'accessory', 'None', 1),
  ('beanie', 'accessory', 'Charcoal beanie', 1),
  ('wizard', 'accessory', 'Wizard hat', 5),
  ('headphones', 'accessory', 'Study headphones', 15);

insert into party_rewards.avatar_cosmetics (id, slot, label, minimum_level) values
  ('pine','color','Pine',4),
  ('terracotta','color','Terracotta',6),
  ('sandstone','ring','Sandstone ring',7),
  ('trail-cap','accessory','Trail cap',8),
  ('honey','color','Honey',9),
  ('glacier','color','Glacier',11),
  ('ripple','ring','Ripple ring',12),
  ('earmuffs','accessory','Knit earmuffs',13),
  ('midnight-teal','color','Midnight teal',14),
  ('pearl','color','Pearl',16),
  ('compass','ring','Compass ring',17),
  ('beret','accessory','Scholar''s beret',18),
  ('twilight-blue','color','Twilight blue',19),
  ('crown','accessory','Citadel crown',20),
  ('prestige','ring','Prestige ring',21),
  ('mosaic','ring','Mosaic ring',null),
  ('deep-ocean','color','Deep Ocean',null),
  ('sunrise','ring','Sunrise ring',null);

create table party_rewards.member_cosmetics (
  member_id uuid references public.members(id) on delete cascade,
  cosmetic_id text references party_rewards.avatar_cosmetics(id),
  announced boolean not null default false,
  primary key (member_id, cosmetic_id)
);

alter table party_rewards.avatar_cosmetics enable row level security;
alter table party_rewards.member_cosmetics enable row level security;
revoke all on party_rewards.avatar_cosmetics, party_rewards.member_cosmetics from public, anon, authenticated;

alter table public.members add column avatar_appearance jsonb not null
  default '{"color":"lavender","ring":"plain","accessory":"none"}';

-- Match lib/progression.mjs. The first transition costs 50 XP and each
-- additional transition costs 10 XP more, up to 150 XP per level.
create function party_rewards.xp_for_level(target_level integer) returns bigint
language sql immutable strict set search_path = '' as $$
  select coalesce(sum(50 + 10 * step), 0)
    + 150::bigint * greatest(target_level - 12, 0)
  from generate_series(0, least(target_level - 2, 10)) as step;
$$;

create function party_rewards.grant_level_cosmetics(member uuid, historical boolean) returns void
language plpgsql set search_path = '' as $$
declare
  xp bigint;
  prestige_level integer;
begin
  -- Concurrent writes for one member must see earlier committed solves.
  perform pg_advisory_xact_lock(hashtextextended(member::text, 76129));
  select coalesce(sum(l.count * case l.difficulty
    when 'Hard' then 30 when 'Medium' then 15 else 10 end), 0)
    into xp from public.logs l where l.member_id = member;
  -- An owned milestone is also evidence of a past level if logs were corrected.
  select greatest(xp, coalesce(max(party_rewards.xp_for_level(c.minimum_level)), 0))
    into xp from party_rewards.member_cosmetics mc
    join party_rewards.avatar_cosmetics c on c.id = mc.cosmetic_id
    where mc.member_id = member and c.minimum_level is not null;

  insert into party_rewards.member_cosmetics (member_id, cosmetic_id, announced)
    select member, c.id, historical
    from party_rewards.avatar_cosmetics c
    where c.minimum_level > 1 and party_rewards.xp_for_level(c.minimum_level) <= xp
    on conflict (member_id, cosmetic_id) do nothing;
  if xp >= party_rewards.xp_for_level(21) then
    prestige_level := 21 + (xp - party_rewards.xp_for_level(21)) / 150;
    update public.members
      set avatar_appearance = avatar_appearance || jsonb_build_object('prestige_level', prestige_level)
      where id = member and coalesce((avatar_appearance->>'prestige_level')::integer, 0) < prestige_level;
    if found then
      update party_rewards.member_cosmetics set announced = historical
        where member_id = member and cosmetic_id = 'prestige';
    end if;
  end if;
end;
$$;

create function party_rewards.grant_cosmetics_after_log() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform party_rewards.grant_level_cosmetics(new.member_id, false);
  return null;
end;
$$;

create trigger grant_cosmetics_after_log_insert
  after insert on public.logs for each row
  execute function party_rewards.grant_cosmetics_after_log();

create trigger grant_cosmetics_after_log_edit
  after update of count, difficulty on public.logs for each row
  when (old.count is distinct from new.count or old.difficulty is distinct from new.difficulty)
  execute function party_rewards.grant_cosmetics_after_log();

select party_rewards.grant_level_cosmetics(id, true) from public.members order by id;

create function party_rewards.read_avatar_wardrobe()
returns table (id text, slot text, label text, minimum_level integer, owned boolean, pending boolean)
language sql stable security definer set search_path = '' as $$
  select c.id, c.slot, c.label, c.minimum_level,
    c.minimum_level is not distinct from 1 or owned.cosmetic_id is not null,
    coalesce(not owned.announced, false)
  from party_rewards.avatar_cosmetics c
  left join party_rewards.member_cosmetics owned on owned.cosmetic_id = c.id
    and owned.member_id = (select auth.uid())
  where (select public.is_member())
    and (c.minimum_level is not null or owned.cosmetic_id is not null)
  order by c.minimum_level nulls last, c.label;
$$;

create function party_rewards.equip_avatar(appearance jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  member uuid := auth.uid();
  valid_slots integer;
  saved jsonb;
begin
  if not public.is_member() then
    raise exception 'Sign in as a party member to customize your avatar.';
  end if;

  select count(*) into valid_slots
    from party_rewards.avatar_cosmetics c
    where c.id = appearance ->> c.slot and (
      c.minimum_level = 1 or exists (
        select 1 from party_rewards.member_cosmetics mc
        where mc.member_id = member and mc.cosmetic_id = c.id
      )
    );

  if valid_slots <> 3 then
    raise exception 'Choose an unlocked item in each avatar category.';
  end if;

  update public.members
    set avatar_appearance = avatar_appearance || jsonb_build_object(
      'color', appearance ->> 'color',
      'ring', appearance ->> 'ring',
      'accessory', appearance ->> 'accessory'
    )
    where id = member
    returning avatar_appearance into saved;
  return saved;
end;
$$;

create function party_rewards.acknowledge_avatar_unlocks(cosmetics text[]) returns void
language sql security definer set search_path = '' as $$
  update party_rewards.member_cosmetics mc set announced = true
  from public.members m
  where m.id = (select auth.uid()) and mc.member_id = m.id and not mc.announced
    and (case when mc.cosmetic_id = 'prestige'
      then 'prestige@' || (m.avatar_appearance->>'prestige_level')
      else mc.cosmetic_id end) = any(cosmetics);
$$;

create function public.avatar_wardrobe()
returns table (id text, slot text, label text, minimum_level integer, owned boolean, pending boolean)
language sql stable security invoker set search_path = '' as $$
  select * from party_rewards.read_avatar_wardrobe();
$$;

create function public.save_avatar(appearance jsonb) returns jsonb
language sql security invoker set search_path = '' as $$
  select party_rewards.equip_avatar(appearance);
$$;

create function public.acknowledge_avatar_unlocks(cosmetics text[]) returns void
language sql security invoker set search_path = '' as $$
  select party_rewards.acknowledge_avatar_unlocks(cosmetics);
$$;

revoke all on function party_rewards.xp_for_level(integer), party_rewards.grant_level_cosmetics(uuid, boolean),
  party_rewards.grant_cosmetics_after_log(), party_rewards.read_avatar_wardrobe(),
  party_rewards.equip_avatar(jsonb), party_rewards.acknowledge_avatar_unlocks(text[])
  from public, anon, authenticated;
grant execute on function party_rewards.read_avatar_wardrobe(), party_rewards.equip_avatar(jsonb),
  party_rewards.acknowledge_avatar_unlocks(text[]) to authenticated;

revoke all on function public.avatar_wardrobe(), public.save_avatar(jsonb),
  public.acknowledge_avatar_unlocks(text[]) from public, anon, authenticated;
grant execute on function public.avatar_wardrobe(), public.save_avatar(jsonb),
  public.acknowledge_avatar_unlocks(text[]) to authenticated;
insert into party_rewards.avatar_cosmetics (id, slot, label) values
  ('tricolor', 'ring', 'Three-color ring'),
  ('gold-trim', 'ring', 'Gold-trim ring'),
  ('ember-beanie', 'accessory', 'Flame beanie'),
  ('laurel', 'accessory', 'Laurel');

create table party_rewards.achievements (
  id text primary key,
  title text not null,
  description text not null,
  glyph text not null,
  tone text not null,
  reward_id text unique references party_rewards.avatar_cosmetics(id)
);

insert into party_rewards.achievements (id, title, description, glyph, tone, reward_id) values
  ('first-steps', 'First Steps', 'Log your first solve at any difficulty.', 'footprints', 'violet', null),
  ('hat-trick', 'Hat Trick', 'Solve an Easy, a Medium, and a Hard on the same practice day.', 'layers', 'mint', 'tricolor'),
  ('on-a-roll', 'On a Roll', 'Solve on seven consecutive practice days.', 'flame', 'peach', 'ember-beanie'),
  ('boss-battle', 'Boss Battle', 'Log five Hard solves across your practice history.', 'swords', 'rose', 'gold-trim'),
  ('century-club', 'Century Club', 'Log 100 total solves.', 'laurel', 'gold', 'laurel');

insert into party_rewards.achievements (id,title,description,glyph,tone,reward_id) values
  ('topic-explorer','Topic Explorer','Practice five different topics.','compass','mint','mosaic'),
  ('deep-dive','Deep Dive','Log ten solves in one topic across three practice days.','waves','violet','deep-ocean'),
  ('back-in-the-groove','Back in the Groove','After seven full practice days away, solve on three consecutive days.','sunrise','gold','sunrise');

create table party_rewards.member_achievements (
  member_id uuid references public.members(id) on delete cascade,
  achievement_id text references party_rewards.achievements(id),
  earned_at timestamptz not null default statement_timestamp(),
  historical boolean not null default false,
  acknowledged_at timestamptz,
  featured boolean not null default false,
  primary key (member_id, achievement_id)
);

create unique index one_featured_achievement_per_member
  on party_rewards.member_achievements (member_id) where featured;

alter table party_rewards.achievements enable row level security;
alter table party_rewards.member_achievements enable row level security;
revoke all on party_rewards.achievements, party_rewards.member_achievements from public, anon, authenticated;

create function party_rewards.grant_achievements(member uuid, is_historical boolean) returns void
language sql volatile set search_path = '' as $$
  with practice_days as (
    select day, sum(count) as solves,
      sum(count) filter (where difficulty = 'Hard') as hard_solves,
      count(distinct difficulty) filter (where difficulty in ('Easy', 'Medium', 'Hard')) = 3 as all_difficulties
    from public.logs
    where member_id = member
    group by day
  ), totals as (
    select sum(solves) as solves, sum(hard_solves) as hard_solves,
      bool_or(all_difficulties) as mixed_day
    from practice_days
  ), runs as (
    select day - (row_number() over (order by day))::integer as run
    from practice_days
  ), topics as (
    select lower(btrim(topic)) as topic, sum(count) as solves, count(distinct day) as days
    from public.logs where member_id = member and btrim(topic) <> ''
    group by lower(btrim(topic))
  ), returns as (
    select day, lag(day) over w as previous_day, lead(day, 2) over w as third_day
    from practice_days window w as (order by day)
  ), qualified (id) as (
    select 'topic-explorer' where (select count(*) from topics) >= 5
    union all
    select 'deep-dive' where exists (select 1 from topics where solves >= 10 and days >= 3)
    union all
    select 'back-in-the-groove' where exists (
      select 1 from returns where day - previous_day >= 8 and third_day - day = 2)
    union all
    select 'first-steps' from totals where solves >= 1
    union all
    select 'hat-trick' from totals where mixed_day
    union all
    select 'on-a-roll' where exists (select 1 from runs group by run having count(*) >= 7)
    union all
    select 'boss-battle' from totals where hard_solves >= 5
    union all
    select 'century-club' from totals where solves >= 100
  ), awarded as (
    insert into party_rewards.member_achievements (member_id, achievement_id, historical)
      select member, id, is_historical from qualified
      on conflict (member_id, achievement_id) do nothing
      returning achievement_id
  )
  insert into party_rewards.member_cosmetics (member_id, cosmetic_id, announced)
    select member, a.reward_id, true
    from awarded join party_rewards.achievements a on a.id = awarded.achievement_id
    where a.reward_id is not null
    on conflict (member_id, cosmetic_id) do nothing;
$$;

-- Level grants already take the per-member transaction lock. Evaluate both
-- kinds of reward in the same write so a committed solve can be retried safely.
create or replace function party_rewards.grant_cosmetics_after_log() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform party_rewards.grant_level_cosmetics(new.member_id, false);
  perform party_rewards.grant_achievements(new.member_id, false);
  return null;
end;
$$;

drop trigger grant_cosmetics_after_log_edit on public.logs;
create trigger grant_cosmetics_after_log_edit
  after update of count, difficulty, day, topic on public.logs for each row
  when (old.count is distinct from new.count or old.difficulty is distinct from new.difficulty
    or old.day is distinct from new.day or old.topic is distinct from new.topic)
  execute function party_rewards.grant_cosmetics_after_log();

select party_rewards.grant_achievements(id, true) from public.members order by id;

create function party_rewards.read_achievements(profile_id uuid)
returns table (
  id text, title text, description text, glyph text, tone text, reward_label text,
  featured boolean, pending boolean, historical boolean
)
language sql stable security definer set search_path = '' as $$
  select a.id, a.title, a.description, a.glyph, a.tone, c.label, ma.featured,
    ma.member_id = (select auth.uid()) and ma.acknowledged_at is null,
    ma.member_id = (select auth.uid()) and ma.historical
  from party_rewards.member_achievements ma
  join party_rewards.achievements a on a.id = ma.achievement_id
  left join party_rewards.avatar_cosmetics c on c.id = a.reward_id
  where ma.member_id = profile_id and (select public.is_member())
  order by ma.earned_at desc, a.title;
$$;

create function party_rewards.feature_achievement(badge_id text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  member uuid := auth.uid();
begin
  if not public.is_member() then
    raise exception 'Sign in as a party member to feature an achievement.';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(member::text, 76129));
  if badge_id is not null and not exists (
    select 1 from party_rewards.member_achievements
    where member_id = member and achievement_id = badge_id
  ) then
    raise exception 'Choose an achievement you have earned.';
  end if;
  update party_rewards.member_achievements
    set featured = false
    where member_id = member and featured and achievement_id is distinct from badge_id;
  update party_rewards.member_achievements
    set featured = true
    where member_id = member and achievement_id = badge_id and not featured;
end;
$$;

create function party_rewards.acknowledge_achievements(badge_ids text[], showcase_id text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if showcase_id is not null then
    perform party_rewards.feature_achievement(showcase_id);
  end if;
  update party_rewards.member_achievements
    set acknowledged_at = statement_timestamp()
    where member_id = (select auth.uid()) and achievement_id = any(badge_ids)
      and acknowledged_at is null;
end;
$$;

create function public.profile_achievements(profile_id uuid)
returns table (
  id text, title text, description text, glyph text, tone text, reward_label text,
  featured boolean, pending boolean, historical boolean
)
language sql stable security invoker set search_path = '' as $$
  select * from party_rewards.read_achievements(profile_id);
$$;

create function public.feature_achievement(badge_id text) returns void
language sql security invoker set search_path = '' as $$
  select party_rewards.feature_achievement(badge_id);
$$;

create function public.acknowledge_achievements(badge_ids text[], showcase_id text default null) returns void
language sql security invoker set search_path = '' as $$
  select party_rewards.acknowledge_achievements(badge_ids, showcase_id);
$$;

revoke all on function party_rewards.grant_achievements(uuid, boolean),
  party_rewards.read_achievements(uuid), party_rewards.feature_achievement(text),
  party_rewards.acknowledge_achievements(text[], text)
  from public, anon, authenticated;
grant execute on function party_rewards.read_achievements(uuid),
  party_rewards.feature_achievement(text), party_rewards.acknowledge_achievements(text[], text)
  to authenticated;

revoke all on function public.profile_achievements(uuid), public.feature_achievement(text),
  public.acknowledge_achievements(text[], text) from public, anon, authenticated;
grant execute on function public.profile_achievements(uuid), public.feature_achievement(text),
  public.acknowledge_achievements(text[], text) to authenticated;
commit;
