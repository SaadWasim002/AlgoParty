alter table public.members add column leetcode_url text not null default '';
alter table public.members add constraint members_leetcode_url_check check (
  leetcode_url = '' or (
    length(leetcode_url) <= 200 and
    leetcode_url ~ '^https://leetcode[.]com/u/[A-Za-z0-9_-]+/$'
  )
);
grant update(name,leetcode_url) on public.members to authenticated;
create policy own_profile_update on public.members for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
