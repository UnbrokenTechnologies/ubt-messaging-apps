-- Atomic quota counter for upload finalization (owner-only, called with the caller's JWT).
create or replace function public.increment_quota(_bytes bigint)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'UNAUTHENTICATED'; end if;
  if _bytes < 0 or _bytes > 2147483647 then raise exception 'Invalid size'; end if;
  update public.storage_quotas
  set used_bytes = used_bytes + _bytes
  where user_id = me;
end
$$;
revoke execute on function public.increment_quota(bigint) from public, anon;
grant execute on function public.increment_quota(bigint) to authenticated;