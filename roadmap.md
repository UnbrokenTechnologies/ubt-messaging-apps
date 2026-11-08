# Roadmap — Kestrel secure messenger (spec: docs/spec/)

## Phase 1 — Foundation
- [x] Auth (email code), schema + RLS, RBAC catalog, app shell, rule tests
- [ ] First super_admin grant — needs the user's sign-up email

## Phase 2 — 1:1 messaging
- [x] Contact requests → accept (mutual consent), blocking, user search
- [x] Idempotent direct-conversation RPC with consent + block checks
- [x] Send/edit/delete/reply/react, delivery + read receipts, realtime refresh, vanishing messages
- [x] Per-browser device key registry (public keys only), device revoke
- [ ] E2EE: blocked — needs an audited Signal-protocol implementation; disclosure stays on

## Phase 3 — Groups, media, quotas
- [x] Group create/add members/leave, hashed invite codes
- [x] Private bucket, quota reservation → upload → checksum finalize, per-kind size/daily limits
- [ ] Voice-note recorder UI (audio file upload already works)

## Phase 4 — Stories
- [x] Text/photo/video, 10/20/30s server-enforced, 24h expiry, all/except/only audience, view counts

## Phase 5 — Admin & PWA
- [x] Audited admin endpoints: suspend/reinstate, report resolve, policy edit, flags, role grant/revoke, audit log
- [x] Installable home-screen app (manifest + icons)
- [ ] Push notifications — needs a push provider decision

## Phase 6 — Audit & launch
- [ ] Independent security review, load tests, backup drill, legal pages — outside this build environment
