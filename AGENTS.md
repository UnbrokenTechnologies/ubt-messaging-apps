<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

# Kestrel — secure messenger (project rules)

- Spec source of truth lives in `docs/spec/` (uploaded by the user). Delivery is phased with an approval gate after each phase; the live task list is `roadmap.md`.
- **E2EE launch gate:** never claim end-to-end encryption anywhere in the app until an audited Signal-protocol implementation is integrated (`e2ee` feature flag stays false; landing/auth copy keeps the "not yet enabled" disclosure — enforced by `src/test/phase1-rules.test.ts`).
- Roles live only in `public.roles` + `public.user_roles`; all privilege checks go through the security-definer helpers `has_role` / `has_any_admin_role` / `is_conversation_member`. Never store roles on profiles, never write permissive `USING (true)` policies on private data, never give the admin console a path to message plaintext.
- Schema changes only through the Lovable database migration tool (files land in `drizzle/migrations/`, types regenerate automatically). No Supabase Edge Functions: app-internal logic uses `createServerFn`; client-imported `*.functions.ts` files live under `src/lib/` (the template blocks `src/server/**` from client bundles); admin privileged operations verify the caller's role first, then dynamically import `@/integrations/supabase/client.server` inside the handler.
- Admin writes are restricted to audited server-only endpoints (Phase 5); until then the admin console is read-only.
- Brand name "Kestrel" is a placeholder chosen during Phase 1; user-facing copy must keep the encryption disclosure honest.
