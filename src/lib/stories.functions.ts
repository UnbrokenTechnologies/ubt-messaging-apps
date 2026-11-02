import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type StoryCard = {
  id: string;
  ownerId: string;
  ownerName: string | null;
  kind: "photo" | "text" | "video";
  caption: string | null;
  mediaObjectId: string | null;
  durationLimitSeconds: number | null;
  createdAt: string;
  expiresAt: string;
  mine: boolean;
  viewers: string[];
  viewerCount: number;
};

export type PublishStoryInput = {
  kind: "photo" | "text" | "video";
  caption?: string;
  mediaObjectId?: string;
  durationLimitSeconds?: number;
  audienceMode: "all_contacts" | "except" | "only";
  hiddenFrom?: string[];
  visibleTo?: string[];
};

// Spec: story video durations are server-enforced to exactly 10, 20 or 30 seconds.
export const STORY_DURATIONS = [10, 20, 30] as const;

export const publishStory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: PublishStoryInput) => input)
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    if (!["photo", "text", "video"].includes(data.kind)) {
      return { ok: false as const, error: "Unsupported story type." };
    }
    const caption = (data.caption ?? "").trim();
    if (data.kind === "text" && (caption.length === 0 || caption.length > 500)) {
      return { ok: false as const, error: "Text stories need 1-500 characters." };
    }
    if (data.kind !== "text" && !data.mediaObjectId) {
      return { ok: false as const, error: "Choose a photo or video first." };
    }
    let duration: number | null = null;
    if (data.kind === "video") {
      duration = data.durationLimitSeconds ?? 0;
      if (!(STORY_DURATIONS as readonly number[]).includes(duration)) {
        return { ok: false as const, error: "Story length must be 10, 20 or 30 seconds." };
      }
    }
    if (!["all_contacts", "except", "only"].includes(data.audienceMode)) {
      return { ok: false as const, error: "Unsupported audience." };
    }
    if (data.mediaObjectId) {
      const { data: media } = await supabase
        .from("media_objects")
        .select("id, upload_state, media_kind")
        .eq("id", data.mediaObjectId)
        .eq("owner_id", userId)
        .maybeSingle();
      if (!media || media["upload_state"] !== "finalized") {
        return { ok: false as const, error: "That media is not ready." };
      }
    }
    if (data.audienceMode === "only" && (data.visibleTo ?? []).length === 0) {
      return { ok: false as const, error: "Pick at least one contact for this audience." };
    }

    const { data: story, error } = await supabase
      .from("stories")
      .insert({
        owner_id: userId,
        media_object_id: data.mediaObjectId ?? null,
        encrypted_caption: caption || null,
        kind: data.kind,
        duration_limit_seconds: duration,
        audience_mode: data.audience_mode,
        audience_mode: data.audienceMode,
      })
      .select("id")
      .single();
    if (error) {
      if (error.message.includes("audience_mode")) {
        return { ok: false as const, error: "Unsupported audience." };
      }
      return { ok: false as const, error: error.message };
    }
    const storyId = story!["id"] as string;

    const rows: { story_id: string; viewer_id: string; allowed: boolean }[] = [];
    if (data.audienceMode === "except") {
      for (const v of data.hiddenFrom ?? []) rows.push({ story_id: storyId, viewer_id: v, allowed: false });
    } else if (data.audienceMode === "only") {
      for (const v of data.visibleTo ?? []) rows.push({ story_id: storyId, viewer_id: v, allowed: true });
    }
    if (rows.length > 0) {
      const { error: audError } = await supabase.from("story_audience").insert(rows);
      if (audError) return { ok: false as const, error: audError.message };
    }
    return { ok: true as const, storyId };
  });

export const listStories = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: stories, error } = await supabase
      .from("stories")
      .select("id, owner_id, media_object_id, encrypted_caption, kind, duration_limit_seconds, created_at, expires_at")
      .is("deleted_at", null)
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new Error(error.message);
    const rows = (stories ?? []) as {
      id: string;
      owner_id: string;
      media_object_id: string | null;
      encrypted_caption: string | null;
      kind: string;
      duration_limit_seconds: number | null;
      created_at: string;
      expires_at: string;
    }[];
    const ownerIds = [...new Set(rows.map((r) => r.owner_id))];
    const nameMap = new Map<string, string | null>();
    if (ownerIds.length > 0) {
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, username, display_name")
        .in("id", ownerIds);
      for (const p of (profiles ?? []) as { id: string; username: string | null; display_name: string | null }[]) {
        nameMap.set(p.id, p.display_name ?? p.username);
      }
    }
    const storyIds = rows.map((r) => r.id);
    const viewerMap = new Map<string, string[]>();
    if (storyIds.length > 0) {
      const { data: views } = await supabase
        .from("story_views")
        .select("story_id, viewer_id")
        .in("story_id", storyIds);
      for (const v of (views ?? []) as { story_id: string; viewer_id: string }[]) {
        const list = viewerMap.get(v.story_id) ?? [];
        list.push(v.viewer_id);
        viewerMap.set(v.story_id, list);
      }
    }
    const cards: StoryCard[] = rows.map((r) => ({
      id: r.id,
      ownerId: r.owner_id,
      ownerName: nameMap.get(r.owner_id) ?? null,
      kind: r.kind as StoryCard["kind"],
      caption: r.encrypted_caption,
      mediaObjectId: r.media_object_id,
      durationLimitSeconds: r.duration_limit_seconds,
      createdAt: r.created_at,
      expiresAt: r.expires_at,
      mine: r.owner_id === userId,
      viewers: viewerMap.get(r.id) ?? [],
      viewerCount: (viewerMap.get(r.id) ?? []).length,
    }));
    return cards;
  });

export const viewStory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { storyId: string }) => input)
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    // RLS checks can_view_story (contacts + audience + expiry) on insert.
    const { error } = await supabase
      .from("story_views")
      .upsert(
        { story_id: data.storyId, viewer_id: userId },
        { onConflict: "story_id,viewer_id", ignoreDuplicates: true },
      );
    if (error) return { ok: false as const, error: error.message };
    return { ok: true as const };
  });

export const deleteStory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { storyId: string }) => input)
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase
      .from("stories")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", data.storyId)
      .eq("owner_id", userId);
    if (error) return { ok: false as const, error: error.message };
    return { ok: true as const };
  });
