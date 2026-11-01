-- Secure Messenger — Phase 1, Part B: RLS policies, triggers, seeds.

-- Roles & permissions catalog
CREATE POLICY "roles readable by authenticated" ON public.roles FOR SELECT TO authenticated USING (true);
CREATE POLICY "permissions readable by authenticated" ON public.permissions FOR SELECT TO authenticated USING (true);
CREATE POLICY "role permissions readable by authenticated" ON public.role_permissions FOR SELECT TO authenticated USING (true);
CREATE POLICY "users read own role rows" ON public.user_roles FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "service manages user_roles" ON public.user_roles FOR ALL TO service_role USING (true) WITH CHECK (true);

-- Identity
CREATE POLICY "profiles self insert" ON public.profiles FOR INSERT TO authenticated WITH CHECK (id = auth.uid());
CREATE POLICY "profiles public metadata readable" ON public.profiles FOR SELECT TO authenticated USING (true);
CREATE POLICY "profiles self update" ON public.profiles FOR UPDATE TO authenticated USING (id = auth.uid()) WITH CHECK (id = auth.uid());
CREATE POLICY "preferences owner all" ON public.user_preferences FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "devices owner select" ON public.devices FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "devices owner insert" ON public.devices FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "devices owner update" ON public.devices FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "one-time prekeys public keys readable" ON public.device_one_time_prekeys FOR SELECT TO authenticated USING (true);
CREATE POLICY "one-time prekeys device owner insert" ON public.device_one_time_prekeys FOR INSERT TO authenticated WITH CHECK (
  exists (select 1 from public.devices d where d.id = device_id and d.user_id = auth.uid())
);
CREATE POLICY "one-time prekeys device owner update" ON public.device_one_time_prekeys FOR UPDATE TO authenticated USING (
  exists (select 1 from public.devices d where d.id = device_id and d.user_id = auth.uid())
) WITH CHECK (
  exists (select 1 from public.devices d where d.id = device_id and d.user_id = auth.uid())
);
CREATE POLICY "verifications participants" ON public.device_verifications FOR SELECT TO authenticated USING (
  exists (select 1 from public.devices d where (d.id = verifier_device_id or d.id = verified_device_id) and d.user_id = auth.uid())
);
CREATE POLICY "verifications verifier insert" ON public.device_verifications FOR INSERT TO authenticated WITH CHECK (
  exists (select 1 from public.devices d where d.id = verifier_device_id and d.user_id = auth.uid())
);
CREATE POLICY "sessions audit owner read" ON public.sessions_audit FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "contacts owner all" ON public.contacts FOR ALL TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());
CREATE POLICY "blocks owner all" ON public.blocks FOR ALL TO authenticated USING (blocker_id = auth.uid()) WITH CHECK (blocker_id = auth.uid());
CREATE POLICY "chat requests participants read" ON public.chat_requests FOR SELECT TO authenticated USING (requester_id = auth.uid() or recipient_id = auth.uid());
CREATE POLICY "chat requests requester insert" ON public.chat_requests FOR INSERT TO authenticated WITH CHECK (requester_id = auth.uid());
CREATE POLICY "chat requests recipient decides" ON public.chat_requests FOR UPDATE TO authenticated USING (recipient_id = auth.uid()) WITH CHECK (recipient_id = auth.uid());

-- Messaging
CREATE POLICY "conversations members read" ON public.conversations FOR SELECT TO authenticated USING (public.is_conversation_member(id, auth.uid()));
CREATE POLICY "conversations creator insert" ON public.conversations FOR INSERT TO authenticated WITH CHECK (created_by = auth.uid());
CREATE POLICY "direct pairs participants read" ON public.direct_conversation_pairs FOR SELECT TO authenticated USING (user_low_id = auth.uid() or user_high_id = auth.uid());
CREATE POLICY "members visible to members" ON public.conversation_members FOR SELECT TO authenticated USING (public.is_conversation_member(conversation_id, auth.uid()));
CREATE POLICY "members join self" ON public.conversation_members FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "members manage own row" ON public.conversation_members FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "members leave own row" ON public.conversation_members FOR DELETE TO authenticated USING (user_id = auth.uid());
CREATE POLICY "invites visible to members" ON public.conversation_invites FOR SELECT TO authenticated USING (
  created_by = auth.uid() or public.is_conversation_member(conversation_id, auth.uid())
);
CREATE POLICY "invites members create" ON public.conversation_invites FOR INSERT TO authenticated WITH CHECK (public.is_conversation_member(conversation_id, auth.uid()));
CREATE POLICY "invites creator manages" ON public.conversation_invites FOR UPDATE TO authenticated USING (created_by = auth.uid()) WITH CHECK (created_by = auth.uid());
CREATE POLICY "messages members read" ON public.messages FOR SELECT TO authenticated USING (public.is_conversation_member(conversation_id, auth.uid()));
CREATE POLICY "messages sender insert" ON public.messages FOR INSERT TO authenticated WITH CHECK (
  sender_id = auth.uid() and public.is_conversation_member(conversation_id, auth.uid())
);
CREATE POLICY "messages sender update" ON public.messages FOR UPDATE TO authenticated USING (sender_id = auth.uid()) WITH CHECK (sender_id = auth.uid());
CREATE POLICY "envelopes device owner read" ON public.message_recipient_envelopes FOR SELECT TO authenticated USING (
  exists (select 1 from public.devices d where d.id = recipient_device_id and d.user_id = auth.uid())
);
CREATE POLICY "envelopes sender insert" ON public.message_recipient_envelopes FOR INSERT TO authenticated WITH CHECK (
  exists (select 1 from public.messages m where m.id = message_id and m.sender_id = auth.uid())
);
CREATE POLICY "receipts participants read" ON public.message_receipts FOR SELECT TO authenticated USING (
  recipient_user_id = auth.uid()
  or exists (select 1 from public.messages m where m.id = message_id and m.sender_id = auth.uid())
);
CREATE POLICY "receipts recipient write" ON public.message_receipts FOR INSERT TO authenticated WITH CHECK (recipient_user_id = auth.uid());
CREATE POLICY "receipts recipient update" ON public.message_receipts FOR UPDATE TO authenticated USING (recipient_user_id = auth.uid()) WITH CHECK (recipient_user_id = auth.uid());
CREATE POLICY "reactions members read" ON public.message_reactions FOR SELECT TO authenticated USING (
  exists (select 1 from public.messages m where m.id = message_id and public.is_conversation_member(m.conversation_id, auth.uid()))
);
CREATE POLICY "reactions author write" ON public.message_reactions FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "pins members read" ON public.message_pins FOR SELECT TO authenticated USING (public.is_conversation_member(conversation_id, auth.uid()));
CREATE POLICY "pins members write" ON public.message_pins FOR INSERT TO authenticated WITH CHECK (public.is_conversation_member(conversation_id, auth.uid()));
CREATE POLICY "pins members remove" ON public.message_pins FOR DELETE TO authenticated USING (public.is_conversation_member(conversation_id, auth.uid()));
CREATE POLICY "tombstones owner all" ON public.message_tombstones FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- Media
CREATE POLICY "media accessible to owner or conversation members" ON public.media_objects FOR SELECT TO authenticated USING (public.can_access_media(id, auth.uid()));
CREATE POLICY "media owner insert" ON public.media_objects FOR INSERT TO authenticated WITH CHECK (owner_id = auth.uid());
CREATE POLICY "media owner update" ON public.media_objects FOR UPDATE TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());
CREATE POLICY "media owner delete" ON public.media_objects FOR DELETE TO authenticated USING (owner_id = auth.uid());
CREATE POLICY "attachments members read" ON public.message_attachments FOR SELECT TO authenticated USING (
  exists (select 1 from public.messages m where m.id = message_id and public.is_conversation_member(m.conversation_id, auth.uid()))
);
CREATE POLICY "attachments sender insert" ON public.message_attachments FOR INSERT TO authenticated WITH CHECK (
  exists (select 1 from public.messages m where m.id = message_id and m.sender_id = auth.uid())
);
CREATE POLICY "upload sessions owner all" ON public.upload_sessions FOR ALL TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());
CREATE POLICY "upload policies readable" ON public.upload_policies FOR SELECT TO authenticated USING (true);
CREATE POLICY "quotas owner read" ON public.storage_quotas FOR SELECT TO authenticated USING (user_id = auth.uid());

-- Stories
CREATE POLICY "stories owner all" ON public.stories FOR ALL TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());
CREATE POLICY "stories visible to allowed viewers" ON public.stories FOR SELECT TO authenticated USING (public.can_view_story(id, auth.uid()));
CREATE POLICY "story audience owner manages" ON public.story_audience FOR ALL TO authenticated USING (
  exists (select 1 from public.stories s where s.id = story_id and s.owner_id = auth.uid())
) WITH CHECK (
  exists (select 1 from public.stories s where s.id = story_id and s.owner_id = auth.uid())
);
CREATE POLICY "story audience viewer read" ON public.story_audience FOR SELECT TO authenticated USING (viewer_id = auth.uid());
CREATE POLICY "story views insert by viewer" ON public.story_views FOR INSERT TO authenticated WITH CHECK (viewer_id = auth.uid() and public.can_view_story(story_id, auth.uid()));
CREATE POLICY "story views owner or viewer read" ON public.story_views FOR SELECT TO authenticated USING (
  viewer_id = auth.uid() or exists (select 1 from public.stories s where s.id = story_id and s.owner_id = auth.uid())
);
CREATE POLICY "story replies owner read" ON public.story_replies FOR SELECT TO authenticated USING (
  exists (select 1 from public.stories s where s.id = story_id and s.owner_id = auth.uid())
  or exists (
    select 1
    from public.messages m
    where m.id = message_id and m.sender_id = auth.uid()
  )
);
CREATE POLICY "story replies sender insert" ON public.story_replies FOR INSERT TO authenticated WITH CHECK (
  exists (select 1 from public.messages m where m.id = message_id and m.sender_id = auth.uid())
);

-- Admin & safety
CREATE POLICY "app settings readable" ON public.app_settings FOR SELECT TO authenticated USING (true);
CREATE POLICY "feature flags readable" ON public.feature_flags FOR SELECT TO authenticated USING (true);
CREATE POLICY "reports reporter or admin reads" ON public.reports FOR SELECT TO authenticated USING (reporter_id = auth.uid() or public.has_any_admin_role(auth.uid()));
CREATE POLICY "reports reporter submits" ON public.reports FOR INSERT TO authenticated WITH CHECK (reporter_id = auth.uid());
CREATE POLICY "moderation actions admins read" ON public.moderation_actions FOR SELECT TO authenticated USING (public.has_any_admin_role(auth.uid()));
CREATE POLICY "appeals owner or admin read" ON public.appeals FOR SELECT TO authenticated USING (user_id = auth.uid() or public.has_any_admin_role(auth.uid()));
CREATE POLICY "appeals owner submits" ON public.appeals FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "audit events restricted" ON public.admin_audit_events FOR SELECT TO authenticated USING (
  public.has_role(auth.uid(), 'super_admin') or public.has_role(auth.uid(), 'security_admin') or public.has_role(auth.uid(), 'auditor')
);
CREATE POLICY "security events admins read" ON public.security_events FOR SELECT TO authenticated USING (public.has_any_admin_role(auth.uid()));
CREATE POLICY "push subscriptions owner all" ON public.push_subscriptions FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- ===== Signup bootstrap: profile, preferences, quota =====
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  insert into public.user_preferences (user_id) values (new.id) on conflict (user_id) do nothing;
  insert into public.storage_quotas (user_id, max_bytes) values (new.id, 1073741824) on conflict (user_id) do nothing;
  return new;
end
$$;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end
$$;
create trigger profiles_touch_updated_at before update on public.profiles
  for each row execute function public.touch_updated_at();
create trigger conversations_touch_updated_at before update on public.conversations
  for each row execute function public.touch_updated_at();

-- ===== Seed data (configuration, not user records) =====
insert into public.roles (code, description) values
  ('super_admin','Full administrative control including role grants'),
  ('security_admin','Security policies, audit access, incidents'),
  ('support_admin','Account support, appeals, reports'),
  ('moderator','Review reports and apply moderation actions'),
  ('auditor','Read-only audit and metrics access')
on conflict (code) do nothing;

insert into public.permissions (code, description) values
  ('users.read','View user accounts and metadata'),
  ('users.suspend','Suspend or reinstate user accounts'),
  ('reports.review','Review and resolve abuse reports'),
  ('policies.write','Change media and story policies'),
  ('settings.write','Change application settings and feature flags'),
  ('audit.read','Read immutable audit events'),
  ('roles.grant','Grant or revoke admin roles')
on conflict (code) do nothing;

insert into public.role_permissions (role_id, permission_id)
select r.id, p.id from public.roles r, public.permissions p where r.code = 'super_admin'
on conflict do nothing;
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id from public.roles r join public.permissions p on p.code in ('users.read','policies.write','settings.write','audit.read') where r.code = 'security_admin'
on conflict do nothing;
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id from public.roles r join public.permissions p on p.code in ('users.read','users.suspend','reports.review') where r.code = 'support_admin'
on conflict do nothing;
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id from public.roles r join public.permissions p on p.code in ('users.read','reports.review') where r.code = 'moderator'
on conflict do nothing;
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id from public.roles r join public.permissions p on p.code in ('users.read','audit.read') where r.code = 'auditor'
on conflict do nothing;

insert into public.app_settings (key, value) values
  ('media_policy_defaults', '{"images_max_bytes":10485760,"videos_max_bytes":104857600,"documents_max_bytes":26214400,"audio_max_bytes":26214400,"story_video_max_bytes":31457280}'),
  ('story_duration_options', '[10,20,30]'),
  ('e2ee_status', '{"implemented":false,"disclosure":"Messages are transport-protected. End-to-end encryption is not yet enabled and the app must not claim otherwise."}')
on conflict (key) do nothing;

insert into public.feature_flags (key, enabled) values
  ('stories', true),
  ('e2ee', false),
  ('voice_notes', false),
  ('push_notifications', false),
  ('disappearing_messages', true)
on conflict (key) do nothing;

insert into public.upload_policies (media_kind, role_scope, mime_allowlist, max_bytes, daily_limit, enabled)
select * from (values
  ('image','all','["image/png","image/jpeg","image/webp","image/gif"]'::jsonb, 10485760::bigint, 200, true),
  ('video','all','["video/mp4","video/webm"]'::jsonb, 104857600::bigint, 20, true),
  ('audio','all','["audio/webm","audio/ogg","audio/mpeg","audio/mp4"]'::jsonb, 26214400::bigint, 100, true),
  ('document','all','["application/pdf","text/plain"]'::jsonb, 26214400::bigint, 50, true),
  ('story_video','all','["video/mp4","video/webm"]'::jsonb, 31457280::bigint, 30, true)
) as v(media_kind, role_scope, mime_allowlist, max_bytes, daily_limit, enabled)
where not exists (select 1 from public.upload_policies)
;
