# Roadmap — Kestrel secure messenger (spec: docs/spec/)

Spec source: uploaded `secure_messenger_project.zip` → `docs/spec/` (LOVABLE_MASTER_PROMPT.md, SECURITY_AND_WORKFLOWS.md, DATABASE_SCHEMA.sql).
Delivery rule from the spec: stop for user approval after each phase.

## Phase 1 — Foundation (current)
- [x] Enable Lovable Cloud; email one-time-code sign-in
- [x] Full schema migration (identity, messaging, media, stories, admin/safety) with RLS + grants
- [x] Security-definer helpers: has_role, has_any_admin_role, is_conversation_member, can_access_media, can_view_story
- [x] Admin RBAC catalog seeded (super_admin, security_admin, support_admin, moderator, auditor) + permissions
- [x] Signup bootstrap: profile, preferences, storage quota
- [x] Landing page, /auth email-OTP flow, authenticated shell (inbox, profile & privacy, admin console)
- [x] E2EE disclosure enforced in copy (never claim E2EE until audited implementation)
- [x] Route + rule tests (src/test/phase1-rules.test.ts)
- [x] RLS negative/positive probes against live DB (member visibility, non-member denial, insert denial, audit restriction, no admin message policy) — passed
- [ ] First super_admin grant — needs the user to sign up once, then tell me the email

## Phase 2 — 1:1 messaging (awaiting approval of Phase 1)
- Conversation creation RPC (idempotent, direct pair uniqueness), chat request → accept flow
- Device key registry UI (generate identity key + signed prekey client-side)
- Message send/receive with ciphertext, realtime, delivery/read receipts
- E2EE decision: audited Signal-protocol integration or explicit NOT IMPLEMENTED marking

## Phase 3 — Groups, media, voice notes, quotas
- Group creation/invites/roles; chunked uploads; MIME allowlists; quota reservation RPCs

## Phase 4 — Stories
- Duration choices 10/20/30 (server-enforced), audience modes, view receipts, 24h expiry cleanup

## Phase 5 — Admin tooling & PWA
- Audited admin endpoints (policy editing, suspension, reports queue, audit logs), push notifications, PWA install

## Phase 6 — Audit & launch
- Security review, load tests, backup/restore drill, privacy policy/terms/AUP/vulnerability disclosure, deployment

## Open items
- First super_admin: grant after the user signs up (tell me the email or sign in once)
- E2EE launch gate: cannot be satisfied inside this stack alone; disclose in Phase 2 review
