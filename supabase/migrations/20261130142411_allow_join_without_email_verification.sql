create or replace function public.join_party(display_name text) returns void language plpgsql security definer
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
