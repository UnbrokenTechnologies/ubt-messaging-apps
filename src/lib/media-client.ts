// Browser-side upload helper: reserve server quota, upload the raw file to the
// private bucket, then finalize with a checksum. Files are transmitted over
// TLS and stored as-is; the app does NOT claim end-to-end encryption yet.
import { supabase } from "@/integrations/supabase/client";
import { reserveUpload, finalizeUpload } from "@/lib/media.functions";

export const MEDIA_KIND_BY_MIME = (file: File): "image" | "video" | "audio" | "document" | null => {
  const mime = file.type || "";
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("video/")) return "video";
  if (mime.startsWith("audio/")) return "audio";
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (["pdf", "txt", "md", "csv", "doc", "docx", "xls", "xlsx", "json"].includes(ext)) return "document";
  return null;
};

export async function uploadMediaFile(
  file: File,
  kind: "image" | "video" | "audio" | "document",
  opts: { width?: number; height?: number; durationMs?: number } = {},
): Promise<{ ok: true; mediaObjectId: string } | { ok: false; error: string }> {
  const allowed = await supabase.from("upload_policies").select("media_kind, mime_allowlist, enabled").eq("media_kind", kind).maybeSingle();
  const allow = (allowed.data as { mime_allowlist: string[] | null; enabled: boolean } | null);
  if (!allow || !allow.enabled) return { ok: false, error: "That file type is disabled." };
  if (allow.mime_allowlist && allow.mime_allowlist.length > 0 && !allow.mime_allowlist.includes(file.type)) {
    return { ok: false, error: "This file format is not allowed." };
  }

  const reserved = await reserveUpload({
    data: {
      mediaKind: kind,
      declaredSize: file.size,
      declaredMime: file.type || "application/octet-stream",
      ...opts,
    },
  });
  if (!reserved.ok) return reserved;

  const { error: uploadError } = await supabase.storage
    .from(reserved.bucket)
    .upload(reserved.objectPath, file, { upsert: false });
  if (uploadError) return { ok: false, error: `Upload failed: ${uploadError.message}` };

  const buf = await file.arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", buf);
  const sha256 = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");

  const finalized = await finalizeUpload({
    data: { mediaObjectId: reserved.mediaObjectId, sizeBytes: file.size, sha256 },
  });
  if (!finalized.ok) return finalized;
  return { ok: true, mediaObjectId: reserved.mediaObjectId };
}
