begin;
set local lock_timeout = '5s';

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

insert into party_rewards.achievements (id,title,description,glyph,tone,reward_id) values
  ('topic-explorer','Topic Explorer','Practice five different topics.','compass','mint','mosaic'),
  ('deep-dive','Deep Dive','Log ten solves in one topic across three practice days.','waves','violet','deep-ocean'),
  ('back-in-the-groove','Back in the Groove','After seven full practice days away, solve on three consecutive days.','sunrise','gold','sunrise');

create or replace function party_rewards.grant_level_cosmetics(member uuid, historical boolean) returns void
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

create or replace function party_rewards.equip_avatar(appearance jsonb) returns jsonb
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

create or replace function party_rewards.grant_achievements(member uuid, is_historical boolean) returns void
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

-- A stale tab can acknowledge only the prestige level it actually displayed.
create or replace function party_rewards.acknowledge_avatar_unlocks(cosmetics text[]) returns void
language sql security definer set search_path = '' as $$
  update party_rewards.member_cosmetics mc set announced = true
  from public.members m
  where m.id = (select auth.uid()) and mc.member_id = m.id and not mc.announced
    and (case when mc.cosmetic_id = 'prestige'
      then 'prestige@' || (m.avatar_appearance->>'prestige_level')
      else mc.cosmetic_id end) = any(cosmetics);
$$;

drop trigger grant_cosmetics_after_log_edit on public.logs;
create trigger grant_cosmetics_after_log_edit
  after update of count, difficulty, day, topic on public.logs for each row
  when (old.count is distinct from new.count or old.difficulty is distinct from new.difficulty
    or old.day is distinct from new.day or old.topic is distinct from new.topic)
  execute function party_rewards.grant_cosmetics_after_log();

-- Existing members receive one summary of newly granted cosmetics and badges.
select party_rewards.grant_level_cosmetics(id, false) from public.members order by id;
select party_rewards.grant_achievements(id, true) from public.members order by id;
commit;
