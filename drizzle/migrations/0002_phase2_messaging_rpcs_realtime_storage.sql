-- Phase 2-5: conversation RPCs, rate limiting, realtime, private storage policies.

-- ===== Realtime (member-gated by RLS on the tables) =====
ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
ALTER PUBLICATION supabase_realtime ADD TABLE public.message_receipts;

-- ===== Private storage bucket policies (bucket 'private-media' created out-of-band) =====
create policy "private media owner select" on storage.objects for select to authenticated
  using (bucket_id = 'private-media' and (owner = auth.uid() or owner_id = auth.uid()::text));
create policy "private media owner insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'private-media' and (owner = auth.uid() or owner_id = auth.uid()::text));
create policy "private media owner update" on storage.objects for update to authenticated
  using (bucket_id = 'private-media' and (owner = auth.uid() or owner_id = auth.uid()::text))
  with check (bucket_id = 'private-media' and (owner = auth.uid() or owner_id = auth.uid()::text));
create policy "private media owner delete" on storage.objects for delete to authenticated
  using (bucket_id = 'private-media' and (owner = auth.uid() or owner_id = auth.uid()::text));

-- ===== Idempotent direct conversation creation (consent + block aware) =====
create or replace function public.create_direct_conversation(_other_user uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  conv uuid;
  low uuid;
  high uuid;
begin
  if me is null then raise exception 'UNAUTHENTICATED'; end if;
  if _other_user is null or _other_user = me then raise exception 'Cannot start a chat with yourself'; end if;
  if not exists (select 1 from public.profiles where id = _other_user and suspended_at is null) then
    raise exception 'That account is not available';
  end if;
  if exists (
    select 1 from public.blocks b
    where (b.blocker_id = me and b.blocked_id = _other_user)
       or (b.blocker_id = _other_user and b.blocked_id = me)
  ) then
    raise exception 'Chat is unavailable between these accounts';
  end if;
  -- Consent gate: accepted chat request either direction, or an existing contact entry either direction.
  if not exists (
    select 1 from public.chat_requests r
    where ((r.requester_id = me and r.recipient_id = _other_user)
        or (r.requester_id = _other_user and r.recipient_id = me))
      and r.state = 'accepted'
  ) and not exists (
    select 1 from public.contacts c
    where (c.owner_id = me and c.contact_user_id = _other_user)
       or (c.owner_id = _other_user and c.contact_user_id = me)
  ) then
    raise exception 'NO_CONSENT';
  end if;
  low := least(me, _other_user);
  high := greatest(me, _other_user);
  select conversation_id into conv from public.direct_conversation_pairs
  where user_low_id = low and user_high_id = high;
  if conv is null then
    insert into public.conversations (kind, created_by) values ('direct', me) returning id into conv;
    insert into public.direct_conversation_pairs (conversation_id, user_low_id, user_high_id) values (conv, low, high);
    insert into public.conversation_members (conversation_id, user_id) values (conv, me), (conv, _other_user);
  end if;
  return conv;
end
$$;

-- ===== Group creation (creator becomes owner; other members inserted server-side) =====
create or replace function public.create_group(_title text, _members uuid[])
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  conv uuid;
  m uuid;
begin
  if me is null then raise exception 'UNAUTHENTICATED'; end if;
  _title := nullif(trim(coalesce(_title, '')), '');
  if _title is null or length(_title) > 80 then raise exception 'Group name must be 1-80 characters'; end if;
  insert into public.conversations (kind, title_ciphertext, created_by)
  values ('group', _title, me) returning id into conv;
  insert into public.conversation_members (conversation_id, user_id, role) values (conv, me, 'owner');
  if _members is not null then
    foreach m in array _members loop
      if m <> me and exists (
        select 1 from public.profiles p where p.id = m and p.suspended_at is null
      ) then
        insert into public.conversation_members (conversation_id, user_id)
        values (conv, m) on conflict do nothing;
      end if;
    end loop;
  end if;
  return conv;
end
$$;

-- ===== Group membership management (owner/admin only) =====
create or replace function public.add_group_member(_conversation_id uuid, _user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'UNAUTHENTICATED'; end if;
  if not exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = _conversation_id and cm.user_id = me
      and cm.role in ('owner','admin') and cm.left_at is null
  ) then
    raise exception 'Only group owners and admins can add members';
  end if;
  if not exists (select 1 from public.profiles where id = _user_id and suspended_at is null) then
    raise exception 'That account is not available';
  end if;
  insert into public.conversation_members (conversation_id, user_id)
  values (_conversation_id, _user_id) on conflict do nothing;
end
$$;

-- ===== Group invites (token hashed client-side, only its sha256 reaches the DB) =====
create or replace function public.create_group_invite(_conversation_id uuid, _token_hash text, _expires_at timestamptz, _max_uses integer)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'UNAUTHENTICATED'; end if;
  if not exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = _conversation_id and cm.user_id = me
      and cm.role in ('owner','admin') and cm.left_at is null
  ) then
    raise exception 'Only group owners and admins can create invites';
  end if;
  if _token_hash is null or length(_token_hash) <> 64 then raise exception 'Invalid token'; end if;
  if _expires_at is null or _expires_at <= now() then raise exception 'Invite must expire in the future'; end if;
  insert into public.conversation_invites (conversation_id, created_by, token_hash, expires_at, max_uses)
  values (_conversation_id, me, _token_hash, _expires_at, coalesce(_max_uses, 0));
end
$$;

create or replace function public.join_group_by_invite(_token text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  conv uuid;
  inv public.conversation_invites%rowtype;
begin
  if me is null then raise exception 'UNAUTHENTICATED'; end if;
  select * into inv from public.conversation_invites
  where token_hash = encode(digest(coalesce(_token, ''), 'sha256'), 'hex')
    and revoked_at is null and expires_at > now()
    and (max_uses = 0 or uses_count < max_uses)
  limit 1;
  if not found then raise exception 'This invite link is invalid or expired'; end if;
  conv := inv.conversation_id;
  if not exists (select 1 from public.conversation_members where conversation_id = conv and user_id = me) then
    insert into public.conversation_members (conversation_id, user_id) values (conv, me);
    update public.conversation_invites set uses_count = uses_count + 1 where id = inv.id;
  end if;
  return conv;
end
$$;

-- ===== Rate limiting (subject hashed; fixed hourly windows) =====
create or replace function public.consume_rate_limit(_scope text, _max bigint)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  h text;
  ws timestamptz := date_trunc('hour', now());
  c bigint;
begin
  if me is null then return false; end if;
  h := encode(digest(_scope || ':' || me::text, 'sha256'), 'hex');
  insert into public.rate_limit_counters (scope, subject_hash, window_start, counter)
  values (_scope, h, ws, 1)
  on conflict (scope, subject_hash, window_start)
  do update set counter = public.rate_limit_counters.counter + 1
  returning counter into c;
  return c <= _max;
end
$$;

revoke execute on function public.create_direct_conversation(uuid) from public, anon;
revoke execute on function public.create_group(text, uuid[]) from public, anon;
revoke execute on function public.add_group_member(uuid, uuid) from public, anon;
revoke execute on function public.create_group_invite(uuid, text, timestamptz, integer) from public, anon;
revoke execute on function public.join_group_by_invite(text) from public, anon;
revoke execute on function public.consume_rate_limit(text, bigint) from public, anon;
grant execute on function public.create_direct_conversation(uuid) to authenticated;
grant execute on function public.create_group(text, uuid[]) to authenticated;
grant execute on function public.add_group_member(uuid, uuid) to authenticated;
grant execute on function public.create_group_invite(uuid, text, timestamptz, integer) to authenticated;
grant execute on function public.join_group_by_invite(text) to authenticated;
grant execute on function public.consume_rate_limit(text, bigint) to authenticated;

-- Disappearing messages need an index for the cleanup lookups.
create index if not exists idx_messages_expires on public.messages (expires_at) where expires_at is not null;
create index if not exists idx_stories_expiry on public.stories (expires_at) where deleted_at is null;
create index if not exists idx_upload_sessions_owner on public.upload_sessions (owner_id);
create index if not exists idx_attachments_message on public.message_attachments (message_id);
create index if not exists idx_receipts_message on public.message_receipts (message_id);
create index if not exists idx_members_conversation on public.conversation_members (conversation_id);
create index if not exists idx_direct_pairs_other on public.direct_conversation_pairs (user_low_id, user_high_id);
create index if not exists idx_media_owner_state on public.media_objects (owner_id, upload_state);