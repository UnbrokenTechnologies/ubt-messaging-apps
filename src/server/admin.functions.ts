import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type FeatureFlag = { key: string; enabled: boolean; rollout_percent: number };
export type UploadPolicy = {
  media_kind: string;
  max_bytes: number;
  daily_limit: number;
  enabled: boolean;
};

export const adminGetOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: isAdmin } = await supabase.rpc("has_any_admin_role", { _user_id: userId });
    if (!isAdmin) return { isAdmin: false as const };

    const [profiles, reports, flags, policies] = await Promise.all([
      supabase.from("profiles").select("id", { count: "exact", head: true }),
      supabase.from("reports").select("id", { count: "exact", head: true }).eq("state", "open"),
      supabase.from("feature_flags").select("key, enabled, rollout_percent"),
      supabase.from("upload_policies").select("media_kind, max_bytes, daily_limit, enabled"),
    ]);

    return {
      isAdmin: true as const,
      stats: { users: profiles.count ?? 0, openReports: reports.count ?? 0 },
      featureFlags: (flags.data ?? []) as FeatureFlag[],
      uploadPolicies: (policies.data ?? []) as UploadPolicy[],
    };
  });
