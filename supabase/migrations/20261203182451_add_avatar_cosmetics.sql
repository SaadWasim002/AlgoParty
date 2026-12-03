begin;

set local lock_timeout = '5s';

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
begin
  -- Concurrent writes for one member must see earlier committed solves.
  perform pg_advisory_xact_lock(hashtextextended(member::text, 76129));
  select coalesce(sum(l.count * case l.difficulty
    when 'Hard' then 30 when 'Medium' then 15 else 10 end), 0)
    into xp from public.logs l where l.member_id = member;
  insert into party_rewards.member_cosmetics (member_id, cosmetic_id, announced)
    select member, c.id, historical
    from party_rewards.avatar_cosmetics c
    where c.minimum_level > 1 and party_rewards.xp_for_level(c.minimum_level) <= xp
    on conflict (member_id, cosmetic_id) do nothing;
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
    set avatar_appearance = jsonb_build_object(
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
  update party_rewards.member_cosmetics set announced = true
    where member_id = (select auth.uid()) and cosmetic_id = any(cosmetics)
      and not announced;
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
commit;
