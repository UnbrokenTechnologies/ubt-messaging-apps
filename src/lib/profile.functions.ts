import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { USERNAME_PATTERN, normalizeUsername } from "@/lib/validation";

type LastSeenVisibility = "everyone" | "contacts" | "nobody";
type StoryAudience = "all_contacts" | "except" | "only";

export const getMyProfile = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const [profileRes, prefsRes, adminRes] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
      supabase.from("user_preferences").select("*").eq("user_id", userId).maybeSingle(),
      supabase.rpc("has_any_admin_role", { _user_id: userId }),
    ]);
    if (profileRes.error) throw new Error(profileRes.error.message);
    return {
      profile: profileRes.data,
      preferences: prefsRes.data,
      isAdmin: Boolean(adminRes.data),
    };
  });

export const updateMyProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: { username?: string; displayName?: string; bio?: string }) => input,
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    const { data: current } = await supabase
      .from("profiles")
      .select("suspended_at")
      .eq("id", userId)
      .maybeSingle();
    if (current && current["suspended_at"]) {
      return { ok: false as const, error: "This account is suspended. Contact support to appeal." };
    }

    const patch: {
      username?: string;
      display_name?: string;
      bio?: string;
    } = {};
    if (data.username !== undefined) {
      const username = normalizeUsername(data.username);
      if (!USERNAME_PATTERN.test(username)) {
        return {
          ok: false as const,
          error: "Usernames are 3-24 characters: lowercase letters, numbers and underscores.",
        };
      }
      patch.username = username;
    }
    if (data.displayName !== undefined) patch.display_name = data.displayName.trim().slice(0, 60);
    if (data.bio !== undefined) patch.bio = data.bio.trim().slice(0, 280);

    if (Object.keys(patch).length === 0) return { ok: true as const, profile: null };

    const { error, data: updated } = await supabase
      .from("profiles")
      .update(patch)
      .eq("id", userId)
      .select()
      .maybeSingle();
    if (error) {
      if (error.code === "23505") return { ok: false as const, error: "That username is taken." };
      return { ok: false as const, error: error.message };
    }
    return { ok: true as const, profile: updated };
  });

export const updateMyPreferences = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      readReceipts?: boolean;
      storyReceipts?: boolean;
      lastSeenVisibility?: LastSeenVisibility;
      defaultStoryAudience?: StoryAudience;
    }) => input,
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const patch: {
      read_receipts_enabled?: boolean;
      story_receipts_enabled?: boolean;
      last_seen_visibility?: LastSeenVisibility;
      default_story_audience?: StoryAudience;
    } = {};
    if (data.readReceipts !== undefined) patch.read_receipts_enabled = data.readReceipts;
    if (data.storyReceipts !== undefined) patch.story_receipts_enabled = data.storyReceipts;
    if (data.lastSeenVisibility !== undefined) patch.last_seen_visibility = data.lastSeenVisibility;
    if (data.defaultStoryAudience !== undefined)
      patch.default_story_audience = data.defaultStoryAudience;

    const { error, data: updated } = await supabase
      .from("user_preferences")
      .upsert({ user_id: userId, ...patch }, { onConflict: "user_id" })
      .select()
      .maybeSingle();
    if (error) return { ok: false as const, error: error.message };
    return { ok: true as const, preferences: updated };
  });
