-- Secure Messenger — Phase 1 schema (spec archive: DATABASE_SCHEMA.sql). Part A: tables, grants, helpers.

create extension if not exists pgcrypto;

-- ===== Enum types =====
create type public.admin_role_code as enum ('super_admin','security_admin','support_admin','moderator','auditor');
create type public.conversation_kind as enum ('direct','group');
create type public.upload_state as enum ('pending','uploading','finalized','failed','expired');
create type public.report_state as enum ('open','reviewing','resolved','dismissed');
create type public.chat_request_state as enum ('pending','accepted','declined');

-- ===== Roles & permissions catalog =====
create table public.roles (
  id uuid primary key default gen_random_uuid(),
  code public.admin_role_code unique not null,
  description text not null default ''
);
create table public.permissions (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  description text not null default ''
);
create table public.role_permissions (
  role_id uuid references public.roles(id) on delete cascade not null,
  permission_id uuid references public.permissions(id) on delete cascade not null,
  primary key (role_id, permission_id)
);
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role_id uuid references public.roles(id) on delete cascade not null,
  granted_by uuid references auth.users(id) on delete set null,
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  unique (user_id, role_id)
);
GRANT SELECT ON public.roles TO authenticated;
GRANT ALL ON public.roles TO service_role;
GRANT SELECT ON public.permissions TO authenticated;
GRANT ALL ON public.permissions TO service_role;
GRANT SELECT ON public.role_permissions TO authenticated;
GRANT ALL ON public.role_permissions TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- ===== Identity =====
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique,
  display_name text,
  avatar_object_id uuid,
  bio text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  suspended_at timestamptz
);
create table public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  last_seen_visibility text not null default 'contacts' check (last_seen_visibility in ('everyone','contacts','nobody')),
  read_receipts_enabled boolean not null default true,
  story_receipts_enabled boolean not null default true,
  default_story_audience text not null default 'all_contacts' check (default_story_audience in ('all_contacts','except','only')),
  notification_preferences jsonb not null default '{}'::jsonb
);
create table public.devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  device_label text not null default 'Browser device',
  identity_public_key text not null,
  signed_prekey text not null,
  signed_prekey_signature text not null,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  revoked_at timestamptz
);
create table public.device_one_time_prekeys (
  id uuid primary key default gen_random_uuid(),
  device_id uuid references public.devices(id) on delete cascade not null,
  key_id text not null,
  public_key text not null,
  consumed_at timestamptz,
  unique (device_id, key_id)
);
create table public.device_verifications (
  id uuid primary key default gen_random_uuid(),
  verifier_device_id uuid references public.devices(id) on delete cascade not null,
  verified_device_id uuid references public.devices(id) on delete cascade not null,
  verified_at timestamptz not null default now()
);
create table public.sessions_audit (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  device_id uuid references public.devices(id) on delete set null,
  event_type text not null,
  ip_hash text,
  created_at timestamptz not null default now()
);
create table public.contacts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete cascade not null,
  contact_user_id uuid references auth.users(id) on delete cascade not null,
  alias text,
  created_at timestamptz not null default now(),
  unique (owner_id, contact_user_id),
  check (owner_id <> contact_user_id)
);
create table public.blocks (
  blocker_id uuid references auth.users(id) on delete cascade not null,
  blocked_id uuid references auth.users(id) on delete cascade not null,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create table public.chat_requests (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid references auth.users(id) on delete cascade not null,
  recipient_id uuid references auth.users(id) on delete cascade not null,
  state public.chat_request_state not null default 'pending',
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  unique (requester_id, recipient_id),
  check (requester_id <> recipient_id)
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.user_preferences TO authenticated;
GRANT ALL ON public.user_preferences TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.devices TO authenticated;
GRANT ALL ON public.devices TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.device_one_time_prekeys TO authenticated;
GRANT ALL ON public.device_one_time_prekeys TO service_role;
GRANT SELECT, INSERT ON public.device_verifications TO authenticated;
GRANT ALL ON public.device_verifications TO service_role;
GRANT SELECT ON public.sessions_audit TO authenticated;
GRANT ALL ON public.sessions_audit TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.contacts TO authenticated;
GRANT ALL ON public.contacts TO service_role;
GRANT SELECT, INSERT, DELETE ON public.blocks TO authenticated;
GRANT ALL ON public.blocks TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.chat_requests TO authenticated;
GRANT ALL ON public.chat_requests TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.device_one_time_prekeys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.device_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sessions_audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_requests ENABLE ROW LEVEL SECURITY;

-- ===== Messaging =====
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  kind public.conversation_kind not null,
  title_ciphertext text,
  avatar_object_id uuid,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.direct_conversation_pairs (
  conversation_id uuid primary key references public.conversations(id) on delete cascade,
  user_low_id uuid references auth.users(id) on delete cascade not null,
  user_high_id uuid references auth.users(id) on delete cascade not null,
  unique (user_low_id, user_high_id),
  check (user_low_id < user_high_id)
);
create table public.conversation_members (
  conversation_id uuid references public.conversations(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  role text not null default 'member' check (role in ('owner','admin','member')),
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  muted_until timestamptz,
  archived_at timestamptz,
  last_read_message_id uuid,
  primary key (conversation_id, user_id)
);
create table public.conversation_invites (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid references public.conversations(id) on delete cascade not null,
  created_by uuid references auth.users(id) on delete set null not null,
  token_hash text unique not null,
  expires_at timestamptz not null,
  max_uses integer not null default 0,
  uses_count integer not null default 0,
  revoked_at timestamptz
);
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid references public.conversations(id) on delete cascade not null,
  sender_id uuid references auth.users(id) on delete set null,
  sender_device_id uuid references public.devices(id) on delete set null,
  client_nonce text not null,
  kind text not null default 'text',
  ciphertext text not null,
  protocol_version text not null default '1',
  reply_to_id uuid references public.messages(id) on delete set null,
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  deleted_at timestamptz,
  expires_at timestamptz,
  unique (sender_device_id, client_nonce)
);
create table public.message_recipient_envelopes (
  message_id uuid references public.messages(id) on delete cascade not null,
  recipient_device_id uuid references public.devices(id) on delete cascade not null,
  encrypted_key_envelope text not null,
  primary key (message_id, recipient_device_id)
);
create table public.message_receipts (
  message_id uuid references public.messages(id) on delete cascade not null,
  recipient_user_id uuid references auth.users(id) on delete cascade not null,
  delivered_at timestamptz,
  read_at timestamptz,
  primary key (message_id, recipient_user_id)
);
create table public.message_reactions (
  message_id uuid references public.messages(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  reaction_ciphertext text not null,
  created_at timestamptz not null default now(),
  primary key (message_id, user_id)
);
create table public.message_pins (
  conversation_id uuid references public.conversations(id) on delete cascade not null,
  message_id uuid references public.messages(id) on delete cascade not null,
  pinned_by uuid references auth.users(id) on delete set null,
  pinned_at timestamptz not null default now(),
  primary key (conversation_id, message_id)
);
create table public.message_tombstones (
  message_id uuid references public.messages(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  hidden_at timestamptz not null default now(),
  primary key (message_id, user_id)
);
GRANT SELECT, INSERT, UPDATE ON public.conversations TO authenticated;
GRANT ALL ON public.conversations TO service_role;
GRANT SELECT ON public.direct_conversation_pairs TO authenticated;
GRANT ALL ON public.direct_conversation_pairs TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.conversation_members TO authenticated;
GRANT ALL ON public.conversation_members TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.conversation_invites TO authenticated;
GRANT ALL ON public.conversation_invites TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.messages TO authenticated;
GRANT ALL ON public.messages TO service_role;
GRANT SELECT, INSERT ON public.message_recipient_envelopes TO authenticated;
GRANT ALL ON public.message_recipient_envelopes TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.message_receipts TO authenticated;
GRANT ALL ON public.message_receipts TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.message_reactions TO authenticated;
GRANT ALL ON public.message_reactions TO service_role;
GRANT SELECT, INSERT, DELETE ON public.message_pins TO authenticated;
GRANT ALL ON public.message_pins TO service_role;
GRANT SELECT, INSERT ON public.message_tombstones TO authenticated;
GRANT ALL ON public.message_tombstones TO service_role;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.direct_conversation_pairs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_recipient_envelopes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_pins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_tombstones ENABLE ROW LEVEL SECURITY;

-- ===== Media =====
create table public.media_objects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete cascade not null,
  bucket text not null default 'private-media',
  object_path text unique not null,
  encrypted_size_bytes bigint not null default 0,
  declared_mime text,
  detected_ciphertext_mime text,
  sha256_ciphertext text,
  width integer,
  height integer,
  duration_ms integer,
  encryption_scheme text not null default 'e2ee-v1',
  upload_state public.upload_state not null default 'pending',
  created_at timestamptz not null default now(),
  expires_at timestamptz
);
create table public.message_attachments (
  message_id uuid references public.messages(id) on delete cascade not null,
  media_object_id uuid references public.media_objects(id) on delete cascade not null,
  ordinal integer not null default 0,
  encrypted_metadata jsonb not null default '{}'::jsonb,
  primary key (message_id, media_object_id)
);
create table public.upload_sessions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete cascade not null,
  media_object_id uuid references public.media_objects(id) on delete cascade not null,
  declared_size_bytes bigint not null default 0,
  uploaded_bytes bigint not null default 0,
  expires_at timestamptz not null default now() + interval '1 hour',
  finalized_at timestamptz
);
create table public.upload_policies (
  id uuid primary key default gen_random_uuid(),
  media_kind text unique not null,
  role_scope text not null default 'all',
  mime_allowlist jsonb not null default '[]'::jsonb,
  max_bytes bigint not null,
  daily_limit integer not null default 0,
  enabled boolean not null default true,
  updated_by uuid,
  updated_at timestamptz not null default now()
);
create table public.storage_quotas (
  user_id uuid primary key references auth.users(id) on delete cascade,
  max_bytes bigint not null default 1073741824,
  used_bytes bigint not null default 0,
  reset_at timestamptz
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.media_objects TO authenticated;
GRANT ALL ON public.media_objects TO service_role;
GRANT SELECT, INSERT ON public.message_attachments TO authenticated;
GRANT ALL ON public.message_attachments TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.upload_sessions TO authenticated;
GRANT ALL ON public.upload_sessions TO service_role;
GRANT SELECT ON public.upload_policies TO authenticated;
GRANT ALL ON public.upload_policies TO service_role;
GRANT SELECT ON public.storage_quotas TO authenticated;
GRANT ALL ON public.storage_quotas TO service_role;
ALTER TABLE public.media_objects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.upload_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.upload_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.storage_quotas ENABLE ROW LEVEL SECURITY;

-- ===== Status / stories =====
create table public.stories (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete cascade not null,
  media_object_id uuid references public.media_objects(id) on delete set null,
  encrypted_caption text,
  kind text not null default 'text' check (kind in ('photo','text','video')),
  duration_limit_seconds integer check (duration_limit_seconds in (10,20,30)),
  audience_mode text not null default 'all_contacts' check (audience_mode in ('all_contacts','except','only')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '24 hours',
  deleted_at timestamptz
);
create table public.story_audience (
  story_id uuid references public.stories(id) on delete cascade not null,
  viewer_id uuid references auth.users(id) on delete cascade not null,
  allowed boolean not null default true,
  primary key (story_id, viewer_id)
);
create table public.story_views (
  story_id uuid references public.stories(id) on delete cascade not null,
  viewer_id uuid references auth.users(id) on delete cascade not null,
  viewed_at timestamptz not null default now(),
  primary key (story_id, viewer_id)
);
create table public.story_replies (
  id uuid primary key default gen_random_uuid(),
  story_id uuid references public.stories(id) on delete cascade not null,
  message_id uuid references public.messages(id) on delete cascade not null,
  created_at timestamptz not null default now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.stories TO authenticated;
GRANT ALL ON public.stories TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.story_audience TO authenticated;
GRANT ALL ON public.story_audience TO service_role;
GRANT SELECT, INSERT ON public.story_views TO authenticated;
GRANT ALL ON public.story_views TO service_role;
GRANT SELECT, INSERT ON public.story_replies TO authenticated;
GRANT ALL ON public.story_replies TO service_role;
ALTER TABLE public.stories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.story_audience ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.story_views ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.story_replies ENABLE ROW LEVEL SECURITY;

-- ===== Admin & safety =====
create table public.app_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);
create table public.feature_flags (
  key text primary key,
  enabled boolean not null default false,
  rollout_percent integer not null default 0 check (rollout_percent between 0 and 100),
  updated_at timestamptz not null default now()
);
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references auth.users(id) on delete set null not null,
  reported_user_id uuid references auth.users(id) on delete set null not null,
  conversation_id uuid references public.conversations(id) on delete set null,
  reason text not null,
  state public.report_state not null default 'open',
  submitted_evidence_object_id uuid references public.media_objects(id) on delete set null,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create table public.moderation_actions (
  id uuid primary key default gen_random_uuid(),
  report_id uuid references public.reports(id) on delete set null,
  target_user_id uuid references auth.users(id) on delete set null not null,
  actor_id uuid references auth.users(id) on delete set null not null,
  action text not null,
  reason text,
  created_at timestamptz not null default now()
);
create table public.appeals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  moderation_action_id uuid references public.moderation_actions(id) on delete cascade not null,
  reason text not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);
create table public.admin_audit_events (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  target_type text,
  target_id text,
  request_id text,
  ip_hash text,
  redacted_details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create table public.security_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  category text not null,
  severity text not null default 'info' check (severity in ('info','warning','critical')),
  redacted_context jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create table public.rate_limit_counters (
  scope text not null,
  subject_hash text not null,
  window_start timestamptz not null,
  counter bigint not null default 0,
  primary key (scope, subject_hash, window_start)
);
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  device_id uuid references public.devices(id) on delete set null,
  endpoint_ciphertext text not null,
  keys_ciphertext text not null,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);
GRANT SELECT ON public.app_settings TO authenticated;
GRANT ALL ON public.app_settings TO service_role;
GRANT SELECT ON public.feature_flags TO authenticated;
GRANT ALL ON public.feature_flags TO service_role;
GRANT SELECT, INSERT ON public.reports TO authenticated;
GRANT ALL ON public.reports TO service_role;
GRANT SELECT ON public.moderation_actions TO authenticated;
GRANT ALL ON public.moderation_actions TO service_role;
GRANT SELECT, INSERT ON public.appeals TO authenticated;
GRANT ALL ON public.appeals TO service_role;
GRANT SELECT ON public.admin_audit_events TO authenticated;
GRANT ALL ON public.admin_audit_events TO service_role;
GRANT SELECT ON public.security_events TO authenticated;
GRANT ALL ON public.security_events TO service_role;
GRANT ALL ON public.rate_limit_counters TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.push_subscriptions TO authenticated;
GRANT ALL ON public.push_subscriptions TO service_role;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feature_flags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.moderation_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appeals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.security_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rate_limit_counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

-- ===== Security-definer helpers (fixed search_path, no recursion) =====
create or replace function public.has_role(_user_id uuid, _role public.admin_role_code)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    where ur.user_id = _user_id and r.code = _role and ur.revoked_at is null
  )
$$;

create or replace function public.has_any_admin_role(_user_id uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_roles ur
    where ur.user_id = _user_id and ur.revoked_at is null
  )
$$;

create or replace function public.is_conversation_member(_conversation_id uuid, _user_id uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.conversation_members
    where conversation_id = _conversation_id and user_id = _user_id and left_at is null
  )
$$;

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
      )
  )
$$;

create or replace function public.can_view_story(_story_id uuid, _user_id uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.stories s
    where s.id = _story_id
      and s.deleted_at is null
      and s.expires_at > now()
      and (
        s.owner_id = _user_id
        or (
          exists (
            select 1 from public.contacts c
            where c.owner_id = s.owner_id and c.contact_user_id = _user_id
          )
          and not exists (
            select 1 from public.story_audience sa
            where sa.story_id = s.id and sa.viewer_id = _user_id and sa.allowed = false
          )
          and (
            s.audience_mode = 'all_contacts'
            or exists (
              select 1 from public.story_audience sa
              where sa.story_id = s.id and sa.viewer_id = _user_id and sa.allowed = true
            )
          )
        )
      )
  )
$$;

revoke execute on function public.has_role(uuid, public.admin_role_code) from public, anon;
revoke execute on function public.has_any_admin_role(uuid) from public, anon;
revoke execute on function public.is_conversation_member(uuid, uuid) from public, anon;
revoke execute on function public.can_access_media(uuid, uuid) from public, anon;
revoke execute on function public.can_view_story(uuid, uuid) from public, anon;
grant execute on function public.has_role(uuid, public.admin_role_code) to authenticated;
grant execute on function public.has_any_admin_role(uuid) to authenticated;
grant execute on function public.is_conversation_member(uuid, uuid) to authenticated;
grant execute on function public.can_access_media(uuid, uuid) to authenticated;
grant execute on function public.can_view_story(uuid, uuid) to authenticated;

-- ===== Indexes =====
create index if not exists idx_messages_conversation_keyset on public.messages (conversation_id, created_at desc, id desc);
create index if not exists idx_conversation_members_user on public.conversation_members (user_id);
create index if not exists idx_conversation_invites_conversation on public.conversation_invites (conversation_id);
create index if not exists idx_stories_owner_expiry on public.stories (owner_id, expires_at);
create index if not exists idx_reports_state on public.reports (state, created_at);
create index if not exists idx_contacts_contact on public.contacts (contact_user_id);
create index if not exists idx_blocks_blocked on public.blocks (blocked_id);
create index if not exists idx_chat_requests_recipient on public.chat_requests (recipient_id, state);
create index if not exists idx_conversations_updated on public.conversations (updated_at desc);
create index if not exists idx_devices_user on public.devices (user_id);
create index if not exists idx_audit_events_created on public.admin_audit_events (created_at desc);
