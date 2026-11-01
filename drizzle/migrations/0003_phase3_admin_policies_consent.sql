-- Phase 3-5 follow-up: media kind tracking, member/owner write policies, consent RPC, admin write policies.

alter table public.media_objects add column if not exists media_kind text;

-- Conversation members keep updated_at fresh on activity.
create policy "members touch conversation" on public.conversations for update to authenticated
  using (public.is_conversation_member(id, auth.uid()));

-- Owners manage their own quota counter at finalize time.
create policy "quota owner update" on public.storage_quotas for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Story media is accessible to allowed story viewers.
create or replace function public.can_access_media(_media_object_id uuid, _user_id uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.media_objects mo
    where mo.id = _media_object_id
      and (
        mo.owner_id = _user_id
        or exists (
          select 1
          from public.message_attachments ma
          join public.messages m on m.id = ma.message_id
          where ma.media_object_id = mo.id
            and public.is_conversation_member(m.conversation_id, _user_id)
        )
        or exists (
          select 1 from public.stories s
          where s.media_object_id = mo.id
            and public.can_view_story(s.id, _user_id)
        )
      )
  )
$$;

-- Accepting a chat request records mutual consent (contact rows both sides).
create or replace function public.accept_chat_request(_request_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  r public.chat_requests%rowtype;
begin
  if me is null then raise exception 'UNAUTHENTICATED'; end if;
  select * into r from public.chat_requests where id = _request_id;
  if not found or r.recipient_id <> me or r.state <> 'pending' then
    raise exception 'That request is no longer pending';
  end if;
  update public.chat_requests set state = 'accepted', decided_at = now() where id = _request_id;
  insert into public.contacts (owner_id, contact_user_id) values (me, r.requester_id) on conflict do nothing;
  insert into public.contacts (owner_id, contact_user_id) values (r.requester_id, me) on conflict do nothing;
end
$$;
revoke execute on function public.accept_chat_request(uuid) from public, anon;
grant execute on function public.accept_chat_request(uuid) to authenticated;

-- ===== Admin write policies (least privilege, verified again inside audited server functions) =====
create policy "admins update feature flags" on public.feature_flags for update to authenticated
  using (public.has_role(auth.uid(), 'super_admin') or public.has_role(auth.uid(), 'security_admin'))
  with check (public.has_role(auth.uid(), 'super_admin') or public.has_role(auth.uid(), 'security_admin'));
create policy "admins update upload policies" on public.upload_policies for update to authenticated
  using (public.has_role(auth.uid(), 'super_admin') or public.has_role(auth.uid(), 'security_admin'))
  with check (public.has_role(auth.uid(), 'super_admin') or public.has_role(auth.uid(), 'security_admin'));
create policy "admins suspend profiles" on public.profiles for update to authenticated
  using (
    public.has_role(auth.uid(), 'super_admin')
    or public.has_role(auth.uid(), 'security_admin')
    or public.has_role(auth.uid(), 'support_admin')
  );
create policy "admins update reports" on public.reports for update to authenticated
  using (
    public.has_role(auth.uid(), 'super_admin')
    or public.has_role(auth.uid(), 'support_admin')
    or public.has_role(auth.uid(), 'moderator')
  );
create policy "admins record moderation actions" on public.moderation_actions for insert to authenticated
  with check (
    actor_id = auth.uid()
    and (
      public.has_role(auth.uid(), 'super_admin')
      or public.has_role(auth.uid(), 'security_admin')
      or public.has_role(auth.uid(), 'support_admin')
      or public.has_role(auth.uid(), 'moderator')
    )
  );
create policy "admins review appeals" on public.appeals for update to authenticated
  using (
    public.has_role(auth.uid(), 'super_admin')
    or public.has_role(auth.uid(), 'support_admin')
  );
create policy "super admin manages user roles" on public.user_roles for all to authenticated
  using (public.has_role(auth.uid(), 'super_admin'))
  with check (public.has_role(auth.uid(), 'super_admin'));