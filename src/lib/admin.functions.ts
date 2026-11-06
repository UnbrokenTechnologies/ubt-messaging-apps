import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type AdminRoleCode = "super_admin" | "security_admin" | "support_admin" | "moderator" | "auditor";

export type FeatureFlag = { key: string; enabled: boolean; rollout_percent: number };
export type UploadPolicy = {
  media_kind: string;
  max_bytes: number;
  daily_limit: number;
  enabled: boolean;
};

export type AdminUserRow = {
  id: string;
  username: string | null;
  display_name: string | null;
  created_at: string;
  suspended_at: string | null;
};

export type AdminReportRow = {
  id: string;
  reason: string;
  state: string;
  created_at: string;
  reporterId: string;
  reportedUserId: string;
  reporterName: string | null;
  reportedName: string | null;
};

export type AdminAuditRow = {
  id: string;
  actor_id: string | null;
  action: string;
  target_type: string | null;
  target_id: string | null;
  redacted_details: Record<string, string | number | boolean | null>;
  created_at: string;
};

// Admin writes go through these audited server functions only. Every handler
// re-verifies the caller's role server-side, then appends an immutable audit
// event. Admins never read message ciphertext: no function touches messages.
async function hasAnyRole(context: { supabase: any; userId: string }, roles: AdminRoleCode[]) {
  for (const role of roles) {
    const { data } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: role });
    if (data) return true;
  }
  return false;
}

async function writeAudit(
  supabase: any,
  actorId: string,
  action: string,
  targetType: string,
  targetId: string,
  details: Record<string, unknown> = {},
) {
  await supabase.from("admin_audit_events").insert({
    actor_id: actorId,
    action,
    target_type: targetType,
    target_id: targetId,
    redacted_details: details,
  });
}

const POLICY_ROLES: AdminRoleCode[] = ["super_admin", "security_admin"];
const SUSPEND_ROLES: AdminRoleCode[] = ["super_admin", "security_admin", "support_admin"];
const REPORT_ROLES: AdminRoleCode[] = ["super_admin", "support_admin", "moderator"];

export const adminGetOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: isAdmin } = await supabase.rpc("has_any_admin_role", { _user_id: userId });
    if (!isAdmin) return { isAdmin: false as const };

    const [profiles, reports, flags, policies, suspended, openReports] = await Promise.all([
      supabase.from("profiles").select("id", { count: "exact", head: true }),
      supabase.from("reports").select("id", { count: "exact", head: true }).eq("state", "open"),
      supabase.from("feature_flags").select("key, enabled, rollout_percent"),
      supabase.from("upload_policies").select("media_kind, max_bytes, daily_limit, enabled"),
      supabase.from("profiles").select("id", { count: "exact", head: true }).not("suspended_at", "is", null),
      supabase.from("reports").select("id", { count: "exact", head: true }).eq("state", "reviewing"),
    ]);

    return {
      isAdmin: true as const,
      stats: {
        users: profiles.count ?? 0,
        openReports: reports.count ?? 0,
        suspendedUsers: suspended.count ?? 0,
        reviewingReports: openReports.count ?? 0,
      },
      featureFlags: (flags.data ?? []) as FeatureFlag[],
      uploadPolicies: (policies.data ?? []) as UploadPolicy[],
    };
  });

export const adminListUsers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { query?: string }) => input)
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    if (!(await hasAnyRole(context, ["super_admin", "security_admin", "support_admin", "moderator", "auditor"]))) {
      return { ok: false as const, error: "Forbidden", users: [] };
    }
    let q = supabase
      .from("profiles")
      .select("id, username, display_name, created_at, suspended_at")
      .order("created_at", { ascending: false })
      .limit(50);
    const query = (data.query ?? "").replace(/[%_,]/g, " ").trim().toLowerCase();
    if (query.length >= 2) {
      q = q.or(`username.ilike.%${query}%,display_name.ilike.%${query}%`);
    }
    const { data: rows, error } = await q;
    if (error) return { ok: false as const, error: error.message, users: [] };
    return {
      ok: true as const,
      users: (rows ?? []).filter((u: any) => u.id !== userId) as AdminUserRow[],
    };
  });

export const adminListReports = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { state?: "open" | "reviewing" | "resolved" | "dismissed" }) => input)
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    if (!(await hasAnyRole(context, REPORT_ROLES))) return { ok: false as const, error: "Forbidden", reports: [] };
    let q = supabase
      .from("reports")
      .select("id, reporter_id, reported_user_id, reason, state, created_at")
      .order("created_at", { ascending: false })
      .limit(50);
    if (data.state) q = q.eq("state", data.state);
    const { data: rows, error } = await q;
    if (error) return { ok: false as const, error: error.message, reports: [] };
    const base = (rows ?? []) as {
      id: string;
      reporter_id: string;
      reported_user_id: string;
      reason: string;
      state: string;
      created_at: string;
    }[];
    const ids = [...new Set(base.flatMap((r) => [r.reporter_id, r.reported_user_id]))];
    const nameMap = new Map<string, string | null>();
    if (ids.length > 0) {
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, username, display_name")
        .in("id", ids);
      for (const p of (profiles ?? []) as { id: string; username: string | null; display_name: string | null }[]) {
        nameMap.set(p.id, p.display_name ?? p.username);
      }
    }
    return {
      ok: true as const,
      reports: base.map((r) => ({
        id: r.id,
        reason: r.reason,
        state: r.state,
        created_at: r.created_at,
        reporterId: r.reporter_id,
        reportedUserId: r.reported_user_id,
        reporterName: nameMap.get(r.reporter_id) ?? null,
        reportedName: nameMap.get(r.reported_user_id) ?? null,
      })) as AdminReportRow[],
    };
  });

async function applySuspension(
  context: { supabase: any; userId: string },
  targetUserId: string,
  reason: string,
  reportId: string | null,
) {
  const { supabase } = context;
  const { data: targetRoles } = await supabase
    .from("user_roles")
    .select("role_id, roles(code)")
    .eq("user_id", targetUserId)
    .is("revoked_at", null);
  const roleCodes = ((targetRoles ?? []) as { roles: { code: string } | null }[])
    .map((r) => r.roles?.code)
    .filter(Boolean);
  if (roleCodes.includes("super_admin")) {
    return { ok: false as const, error: "Super admins cannot be suspended here." };
  }
  const { error } = await supabase
    .from("profiles")
    .update({ suspended_at: new Date().toISOString() })
    .eq("id", targetUserId);
  if (error) return { ok: false as const, error: error.message };
  await supabase.from("moderation_actions").insert({
    report_id: reportId,
    target_user_id: targetUserId,
    actor_id: context.userId,
    action: "suspend",
    reason: reason.slice(0, 500),
  });
  await supabase.from("security_events").insert({
    user_id: targetUserId,
    category: "account_suspended",
    severity: "warning",
    redacted_context: { by: "admin_console" },
  });
  // Revoke the account's active auth sessions (best-effort; profile gate applies regardless).
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.auth.admin.updateUserById(targetUserId, { ban_duration: "876000h" });
  } catch {
    // Session revocation is best-effort; suspension is already recorded.
  }
  return { ok: true as const };
}

export const adminSuspendUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string; reason: string }) => input)
  .handler(async ({ data, context }) => {
    if (!(await hasAnyRole(context, SUSPEND_ROLES))) return { ok: false as const, error: "Forbidden" };
    const reason = data.reason.trim();
    if (reason.length < 3) return { ok: false as const, error: "Give a short reason (kept in the audit log)." };
    const result = await applySuspension(context, data.userId, reason, null);
    if (result.ok) {
      await writeAudit(context.supabase, context.userId, "user.suspend", "user", data.userId, { reasonLength: reason.length });
    }
    return result;
  });

export const adminReinstateUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string }) => input)
  .handler(async ({ data, context }) => {
    if (!(await hasAnyRole(context, SUSPEND_ROLES))) return { ok: false as const, error: "Forbidden" };
    const { error } = await context.supabase
      .from("profiles")
      .update({ suspended_at: null })
      .eq("id", data.userId);
    if (error) return { ok: false as const, error: error.message };
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await supabaseAdmin.auth.admin.updateUserById(data.userId, { ban_duration: "none" });
    } catch {
      // Best-effort.
    }
    await context.supabase.from("moderation_actions").insert({
      target_user_id: data.userId,
      actor_id: context.userId,
      action: "reinstate",
    });
    await writeAudit(context.supabase, context.userId, "user.reinstate", "user", data.userId, {});
    return { ok: true as const };
  });

export const adminResolveReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { reportId: string; outcome: "resolved" | "dismissed"; suspend: boolean; note: string }) => input)
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    if (!(await hasAnyRole(context, REPORT_ROLES))) return { ok: false as const, error: "Forbidden" };
    const { data: report } = await supabase
      .from("reports")
      .select("id, reported_user_id, state")
      .eq("id", data.reportId)
      .maybeSingle();
    if (!report || report["state"] === "resolved" || report["state"] === "dismissed") {
      return { ok: false as const, error: "That report is already closed." };
    }
    let suspendError: string | null = null;
    if (data.suspend) {
      const targetId = report["reported_user_id"] as string;
      const result = await applySuspension(context, targetId, data.note || "Report action", data.reportId);
      if (!result.ok) suspendError = result.error;
    }
    const { error } = await supabase
      .from("reports")
      .update({ state: data.outcome, resolved_at: new Date().toISOString() })
      .eq("id", data.reportId);
    if (error) return { ok: false as const, error: error.message };
    await writeAudit(supabase, userId, `report.${data.outcome}`, "report", data.reportId, {
      suspend: data.suspend,
      suspendError,
      noteLength: data.note.length,
    });
    if (suspendError) return { ok: false as const, error: `Report closed, but suspension failed: ${suspendError}` };
    return { ok: true as const };
  });

export const adminSetFeatureFlag = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { key: string; enabled: boolean }) => input)
  .handler(async ({ data, context }) => {
    if (!(await hasAnyRole(context, POLICY_ROLES))) return { ok: false as const, error: "Forbidden" };
    // Safety: the E2EE flag must never be turned on from the console while the
    // protocol is unaudited. The app copy depends on it staying off.
    if (data.key === "e2ee" && data.enabled) {
      return { ok: false as const, error: "End-to-end encryption cannot be enabled until an audited implementation is integrated." };
    }
    const { error } = await context.supabase
      .from("feature_flags")
      .update({ enabled: data.enabled, updated_at: new Date().toISOString() })
      .eq("key", data.key);
    if (error) return { ok: false as const, error: error.message };
    await writeAudit(context.supabase, context.userId, "flag.update", "feature_flag", data.key, { enabled: data.enabled });
    return { ok: true as const };
  });

export const adminSetUploadPolicy = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { mediaKind: string; maxBytes: number; dailyLimit: number; enabled: boolean }) => input)
  .handler(async ({ data, context }) => {
    if (!(await hasAnyRole(context, POLICY_ROLES))) return { ok: false as const, error: "Forbidden" };
    if (!Number.isFinite(data.maxBytes) || data.maxBytes < 1024 || data.maxBytes > 104857600) {
      return { ok: false as const, error: "Max size must be between 1 KB and 100 MB." };
    }
    if (!Number.isFinite(data.dailyLimit) || data.dailyLimit < 0 || data.dailyLimit > 10000) {
      return { ok: false as const, error: "Daily limit must be 0-10000 (0 = unlimited)." };
    }
    const { error } = await context.supabase
      .from("upload_policies")
      .update({
        max_bytes: Math.floor(data.maxBytes),
        daily_limit: Math.floor(data.dailyLimit),
        enabled: data.enabled,
        updated_by: context.userId,
        updated_at: new Date().toISOString(),
      })
      .eq("media_kind", data.mediaKind);
    if (error) return { ok: false as const, error: error.message };
    await writeAudit(context.supabase, context.userId, "policy.update", "upload_policy", data.mediaKind, {
      maxBytes: Math.floor(data.maxBytes),
      dailyLimit: Math.floor(data.dailyLimit),
      enabled: data.enabled,
    });
    return { ok: true as const };
  });

export const adminListAuditEvents = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    if (!(await hasAnyRole(context, ["super_admin", "security_admin", "auditor"]))) {
      return { ok: false as const, error: "Forbidden", events: [] };
    }
    const { data: rows, error } = await context.supabase
      .from("admin_audit_events")
      .select("id, actor_id, action, target_type, target_id, redacted_details, created_at")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) return { ok: false as const, error: error.message, events: [] };
    return { ok: true as const, events: (rows ?? []) as AdminAuditRow[] };
  });

export const adminGrantRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string; role: AdminRoleCode }) => input)
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    if (!(await hasAnyRole(context, ["super_admin"]))) return { ok: false as const, error: "Forbidden" };
    const { data: role } = await supabase.from("roles").select("id").eq("code", data.role).maybeSingle();
    if (!role) return { ok: false as const, error: "Unknown role." };
    const { error } = await supabase.from("user_roles").upsert(
      { user_id: data.userId, role_id: role["id"] as string, granted_by: userId, revoked_at: null },
      { onConflict: "user_id,role_id" },
    );
    if (error) return { ok: false as const, error: error.message };
    await writeAudit(supabase, userId, "role.grant", "user", data.userId, { role: data.role });
    return { ok: true as const };
  });

export const adminRevokeRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string; role: AdminRoleCode }) => input)
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    if (!(await hasAnyRole(context, ["super_admin"]))) return { ok: false as const, error: "Forbidden" };
    if (data.userId === userId) return { ok: false as const, error: "You cannot revoke your own roles." };
    const { data: role } = await supabase.from("roles").select("id").eq("code", data.role).maybeSingle();
    if (!role) return { ok: false as const, error: "Unknown role." };
    const { error } = await supabase
      .from("user_roles")
      .update({ revoked_at: new Date().toISOString() })
      .eq("user_id", data.userId)
      .eq("role_id", role["id"] as string)
      .is("revoked_at", null);
    if (error) return { ok: false as const, error: error.message };
    await writeAudit(supabase, userId, "role.revoke", "user", data.userId, { role: data.role });
    return { ok: true as const };
  });

export const adminListUserRoles = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string }) => input)
  .handler(async ({ data, context }) => {
    if (!(await hasAnyRole(context, ["super_admin"]))) return { ok: false as const, roles: [] };
    const { data: rows } = await context.supabase
      .from("user_roles")
      .select("role_id, revoked_at, roles(code)")
      .eq("user_id", data.userId);
    const roles = ((rows ?? []) as { revoked_at: string | null; roles: { code: string } | null }[])
      .filter((r) => r.revoked_at === null && r.roles?.code)
      .map((r) => r.roles!.code as AdminRoleCode);
    return { ok: true as const, roles };
  });
