begin;

-- Older logs have a practice date but no recorded creation time.
alter table public.logs add column created_at timestamptz;
alter table public.logs alter column created_at set default clock_timestamp();

-- Cached versions of the editor send the whole log when saving an edit.
-- Accept that field in updates while keeping its server-assigned value.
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

commit;
