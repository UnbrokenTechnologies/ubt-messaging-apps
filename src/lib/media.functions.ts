import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type ReservedUpload = {
  mediaObjectId: string;
  objectPath: string;
  bucket: string;
};

const KIND_LIMITS: Record<string, { label: string }> = {
  image: { label: "Image" },
  video: { label: "Video" },
  audio: { label: "Audio" },
  document: { label: "Document" },
  story_video: { label: "Story video" },
};

export const reserveUpload = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: { mediaKind: string; declaredSize: number; declaredMime: string; width?: number; height?: number; durationMs?: number }) => input,
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    if (!KIND_LIMITS[data.mediaKind]) return { ok: false as const, error: "Unsupported file kind." };
    if (!Number.isFinite(data.declaredSize) || data.declaredSize <= 0 || data.declaredSize > 100 * 1024 * 1024) {
      return { ok: false as const, error: "That file size is not allowed." };
    }

    const { data: policy } = await supabase
      .from("upload_policies")
      .select("media_kind, max_bytes, daily_limit, enabled")
      .eq("media_kind", data.mediaKind)
      .maybeSingle();
    if (!policy || !policy["enabled"]) {
      return { ok: false as const, error: `${KIND_LIMITS[data.mediaKind]?.label ?? "This kind of"} upload is disabled.` };
    }
    if (data.declaredSize > Number(policy["max_bytes"])) {
      const mb = Math.floor(Number(policy["max_bytes"]) / (1024 * 1024));
      return { ok: false as const, error: `That file exceeds the ${mb} MB limit.` };
    }

    const dayStart = new Date(new Date().setUTCHours(0, 0, 0, 0)).toISOString();
    const { count: todayCount } = await supabase
      .from("media_objects")
      .select("id", { count: "exact", head: true })
      .eq("owner_id", userId)
      .eq("media_kind", data.mediaKind)
      .gte("created_at", dayStart);
    if (policy["daily_limit"] > 0 && (todayCount ?? 0) >= policy["daily_limit"]) {
      return { ok: false as const, error: `Daily ${KIND_LIMITS[data.mediaKind]?.label.toLowerCase()} upload limit reached (${policy["daily_limit"]}/day).` };
    }

    const { data: quota } = await supabase
      .from("storage_quotas")
      .select("max_bytes, used_bytes")
      .eq("user_id", userId)
      .maybeSingle();
    const used = quota?.["used_bytes"] ?? 0;
    const max = quota?.["max_bytes"] ?? 0;
    if (used + data.declaredSize > max) {
      return { ok: false as const, error: "Not enough storage left on your account." };
    }

    const mediaId = crypto.randomUUID();
    const objectPath = `${userId}/${mediaId}`;
    const { data: media, error: mediaError } = await supabase
      .from("media_objects")
      .insert({
        id: mediaId,
        owner_id: userId,
        bucket: "private-media",
        object_path: objectPath,
        encrypted_size_bytes: 0,
        declared_mime: data.declaredMime,
        detected_ciphertext_mime: data.declaredMime,
        width: data.width ?? null,
        height: data.height ?? null,
        duration_ms: data.durationMs ?? null,
        // Honest labeling: media is uploaded as-is (TLS-protected), NOT end-to-end
        // encrypted. The e2ee scheme arrives with the audited implementation.
        encryption_scheme: "plaintext",
        upload_state: "uploading",
        media_kind: data.mediaKind,
      })
      .select("id")
      .single();
    if (mediaError) return { ok: false as const, error: mediaError.message };

    const { error: sessionError } = await supabase.from("upload_sessions").insert({
      owner_id: userId,
      media_object_id: mediaId,
      declared_size_bytes: data.declaredSize,
    });
    if (sessionError) return { ok: false as const, error: sessionError.message };

    return {
      ok: true as const,
      mediaObjectId: media!["id"] as string,
      objectPath,
      bucket: "private-media",
    } as ReservedUpload & { ok: true };
  });

export const finalizeUpload = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { mediaObjectId: string; sizeBytes: number; sha256: string }) => input)
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: media } = await supabase
      .from("media_objects")
      .select("id, upload_state, object_path")
      .eq("id", data.mediaObjectId)
      .eq("owner_id", userId)
      .maybeSingle();
    if (!media || media["upload_state"] !== "uploading") {
      return { ok: false as const, error: "That upload is no longer active." };
    }
    const { error } = await supabase
      .from("media_objects")
      .update({
        encrypted_size_bytes: Math.max(0, Math.floor(data.sizeBytes)),
        sha256_ciphertext: data.sha256,
        upload_state: "finalized",
      })
      .eq("id", data.mediaObjectId)
      .eq("owner_id", userId);
    if (error) return { ok: false as const, error: error.message };
    await supabase
      .from("storage_quotas")
      .update({ used_bytes: undefined })
      .eq("user_id", userId);
    // Quota increments atomically in SQL to avoid read-modify-write races.
    const { error: quotaError } = await supabase.rpc("increment_quota", {
      _bytes: Math.max(0, Math.floor(data.sizeBytes)),
    });
    if (quotaError) return { ok: false as const, error: quotaError.message };
    await supabase
      .from("upload_sessions")
      .update({ finalized_at: new Date().toISOString(), uploaded_bytes: Math.floor(data.sizeBytes) })
      .eq("media_object_id", data.mediaObjectId)
      .eq("owner_id", userId);
    return { ok: true as const, objectPath: media["object_path"] as string };
  });

export const getMediaAccess = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { mediaObjectId: string }) => input)
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: media, error } = await supabase
      .from("media_objects")
      .select("bucket, object_path, declared_mime, encrypted_size_bytes, width, height, duration_ms, upload_state, encryption_scheme")
      .eq("id", data.mediaObjectId)
      .maybeSingle();
    if (error || !media || media["upload_state"] !== "finalized") {
      return { ok: false as const, error: "Attachment unavailable." };
    }
    // RLS on media_objects has already filtered this to objects the caller may see.
    const { data: signed } = await supabase.storage
      .from(media["bucket"] as string)
      .createSignedUrl(media["object_path"] as string, 300);
    if (!signed) return { ok: false as const, error: "Could not open the file." };
    return {
      ok: true as const,
      url: signed.signedUrl,
      mime: media["declared_mime"] as string | null,
      sizeBytes: media["encrypted_size_bytes"] as number,
      width: media["width"] as number | null,
      height: media["height"] as number | null,
      durationMs: media["duration_ms"] as number | null,
    };
  });
