begin;

set local lock_timeout = '5s';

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
  ), qualified (id) as (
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
  after update of count, difficulty, day on public.logs for each row
  when (old.count is distinct from new.count or old.difficulty is distinct from new.difficulty
    or old.day is distinct from new.day)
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
