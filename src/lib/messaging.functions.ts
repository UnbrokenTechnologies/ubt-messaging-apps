import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type MessageAttachment = {
  mediaObjectId: string;
  mime: string | null;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  durationMs: number | null;
};

export type ChatMessage = {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string | null;
  kind: string;
  content: string;
  createdAt: string;
  editedAt: string | null;
  deletedAt: string | null;
  expiresAt: string | null;
  replyTo: { id: string; preview: string } | null;
  delivered: boolean;
  read: boolean;
  attachments: MessageAttachment[];
};

export type MessagePage = {
  messages: ChatMessage[];
  hasMore: boolean;
};

const PAGE_SIZE = 40;

async function assertMember(supabase: import("@supabase/supabase-js").SupabaseClient, conversationId: string, userId: string) {
  const { data } = await supabase.rpc("is_conversation_member", {
    _conversation_id: conversationId,
    _user_id: userId,
  });
  if (!data) throw new Error("You are not part of this conversation.");
}

async function displayNameMap(
  supabase: import("@supabase/supabase-js").SupabaseClient,
  senderIds: string[],
): Promise<Map<string, string | null>> {
  const map = new Map<string, string | null>();
  if (senderIds.length === 0) return map;
  const { data } = await supabase
    .from("profiles")
    .select("id, username, display_name")
    .in("id", senderIds);
  for (const p of (data ?? []) as { id: string; username: string | null; display_name: string | null }[]) {
    map.set(p.id, p.display_name ?? p.username);
  }
  return map;
}

export const listMessages = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { conversationId: string; before?: string }) => input)
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await assertMember(supabase, data.conversationId, userId);

    let query = supabase
      .from("messages")
      .select(
        "id, conversation_id, sender_id, kind, ciphertext, created_at, edited_at, deleted_at, expires_at, reply_to_id, message_receipts(recipient_user_id, delivered_at, read_at), message_attachments(media_object_id, media_objects(declared_mime, encrypted_size_bytes, width, height, duration_ms))",
      )
      .eq("conversation_id", data.conversationId)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(PAGE_SIZE);
    if (data.before) query = query.lt("created_at", data.before);
    const { data: rows, error } = await query;
    if (error) throw new Error(error.message);

    type Row = {
      id: string;
      conversation_id: string;
      sender_id: string | null;
      kind: string;
      ciphertext: string;
      created_at: string;
      edited_at: string | null;
      deleted_at: string | null;
      expires_at: string | null;
      reply_to_id: string | null;
      message_receipts: { recipient_user_id: string; delivered_at: string | null; read_at: string | null }[];
      message_attachments: {
        media_object_id: string;
        media_objects: {
          declared_mime: string | null;
          encrypted_size_bytes: number;
          width: number | null;
          height: number | null;
          duration_ms: number | null;
        } | null;
      }[];
    };

    const typed = (rows ?? []) as unknown as Row[];
    const senderMap = await displayNameMap(supabase, typed.map((r) => r.sender_id).filter((v): v is string => v !== null));

    // Resolve reply previews.
    const replyIds = typed.map((r) => r.reply_to_id).filter((v): v is string => v !== null);
    const replyMap = new Map<string, string>();
    if (replyIds.length > 0) {
      const { data: replyRows } = await supabase
        .from("messages")
        .select("id, ciphertext")
        .in("id", replyIds);
      for (const r of (replyRows ?? []) as { id: string; ciphertext: string }[]) replyMap.set(r.id, r.ciphertext.slice(0, 80));
    }

    const messages: ChatMessage[] = typed
      .map((r) => {
        const senderId = r.sender_id ?? "";
        const receipts = r.message_receipts ?? [];
        return {
          id: r.id,
          conversationId: r.conversation_id,
          senderId,
          senderName: senderMap.get(senderId) ?? null,
          kind: r.kind,
          content: r.deleted_at ? "" : r.ciphertext,
          createdAt: r.created_at,
          editedAt: r.edited_at,
          deletedAt: r.deleted_at,
          expiresAt: r.expires_at,
          replyTo: r.reply_to_id ? { id: r.reply_to_id, preview: replyMap.get(r.reply_to_id) ?? "" } : null,
          delivered: receipts.some((x) => x.delivered_at !== null),
          read: receipts.some((x) => x.read_at !== null),
          attachments: (r.message_attachments ?? []).map((a) => ({
            mediaObjectId: a.media_object_id,
            mime: a.media_objects?.declared_mime ?? null,
            sizeBytes: a.media_objects?.encrypted_size_bytes ?? 0,
            width: a.media_objects?.width ?? null,
            height: a.media_objects?.height ?? null,
            durationMs: a.media_objects?.duration_ms ?? null,
          })),
        };
      })
      .reverse();

    return { messages, hasMore: typed.length === PAGE_SIZE } as MessagePage;
  });

export const sendMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      conversationId: string;
      content: string;
      clientNonce: string;
      replyToId?: string;
      attachmentMediaObjectId?: string;
      expiresInHours?: number;
    }) => input,
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    const limited = await supabase.rpc("consume_rate_limit", { _scope: "send_message", _max: 300 });
    if (limited.error || limited.data === false) {
      return { ok: false as const, error: "You're sending messages too quickly. Take a short break." };
    }

    await assertMember(supabase, data.conversationId, userId);

    // Blocks apply to direct conversations, both directions.
    const { data: pair } = await supabase
      .from("direct_conversation_pairs")
      .select("user_low_id, user_high_id")
      .eq("conversation_id", data.conversationId)
      .maybeSingle();
    if (pair) {
      const other = pair["user_low_id"] === userId ? (pair["user_high_id"] as string) : (pair["user_low_id"] as string);
      const { data: blockedRows } = await supabase
        .from("blocks")
        .select("blocker_id")
        .or(
          `and(blocker_id.eq.${userId},blocked_id.eq.${other}),and(blocker_id.eq.${other},blocked_id.eq.${userId})`,
        );
      if ((blockedRows ?? []).length > 0) {
        return { ok: false as const, error: "Messaging is unavailable between these accounts." };
      }
    }

    const isMedia = Boolean(data.attachmentMediaObjectId);
    const kind = isMedia ? "media" : "text";
    const content = data.content.trim();
    if (!isMedia && (content.length === 0 || content.length > 4000)) {
      return { ok: false as const, error: "Message must be 1-4000 characters." };
    }
    if (isMedia && content.length > 1000) {
      return { ok: false as const, error: "Caption must be at most 1000 characters." };
    }
    if (data.attachmentMediaObjectId) {
      const { data: media } = await supabase
        .from("media_objects")
        .select("id, upload_state")
        .eq("id", data.attachmentMediaObjectId)
        .eq("owner_id", userId)
        .maybeSingle();
      if (!media || media["upload_state"] !== "finalized") {
        return { ok: false as const, error: "That attachment is not ready." };
      }
    }

    const expiresAt = data.expiresInHours
      ? new Date(Date.now() + data.expiresInHours * 3600 * 1000).toISOString()
      : null;

    const { data: inserted, error } = await supabase
      .from("messages")
      .insert({
        conversation_id: data.conversationId,
        sender_id: userId,
        client_nonce: data.clientNonce,
        kind,
        ciphertext: content,
        reply_to_id: data.replyToId ?? null,
        expires_at: expiresAt,
      })
      .select("id, created_at")
      .single();
    if (error) return { ok: false as const, error: error.message };

    if (data.attachmentMediaObjectId) {
      const { error: attachError } = await supabase.from("message_attachments").insert({
        message_id: inserted!["id"] as string,
        media_object_id: data.attachmentMediaObjectId,
        ordinal: 0,
      });
      if (attachError) return { ok: false as const, error: attachError.message };
    }

    await supabase.from("conversations").update({ updated_at: new Date().toISOString() }).eq("id", data.conversationId);

    return { ok: true as const, messageId: inserted!["id"] as string, createdAt: inserted!["created_at"] as string };
  });

export const markConversationRead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { conversationId: string }) => input)
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await assertMember(supabase, data.conversationId, userId);

    const { data: incoming } = await supabase
      .from("messages")
      .select("id")
      .eq("conversation_id", data.conversationId)
      .neq("sender_id", userId)
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(200);
    const ids = ((incoming ?? []) as { id: string }[]).map((m) => m.id);
    let marked = 0;
    if (ids.length > 0) {
      const { data: receipts } = await supabase
        .from("message_receipts")
        .select("message_id")
        .eq("recipient_user_id", userId)
        .in("message_id", ids)
        .not("read_at", "is", null);
      const readIds = new Set(((receipts ?? []) as { message_id: string }[]).map((r) => r.message_id));
      const missing = ids.filter((id) => !readIds.has(id));
      if (missing.length > 0) {
        const { error } = await supabase.from("message_receipts").upsert(
          missing.map((id) => ({
            message_id: id,
            recipient_user_id: userId,
            delivered_at: new Date().toISOString(),
            read_at: new Date().toISOString(),
          })),
          { onConflict: "message_id,recipient_user_id" },
        );
        if (!error) marked = missing.length;
      }
    }
    const latest = ids[0];
    if (latest) {
      await supabase
        .from("conversation_members")
        .update({ last_read_message_id: latest })
        .eq("conversation_id", data.conversationId)
        .eq("user_id", userId);
    }
    return { ok: true as const, marked };
  });

export const editMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { messageId: string; content: string }) => input)
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const content = data.content.trim();
    if (content.length === 0 || content.length > 4000) {
      return { ok: false as const, error: "Message must be 1-4000 characters." };
    }
    const { error } = await supabase
      .from("messages")
      .update({ ciphertext: content, edited_at: new Date().toISOString() })
      .eq("id", data.messageId)
      .eq("sender_id", userId)
      .is("deleted_at", null);
    if (error) return { ok: false as const, error: error.message };
    return { ok: true as const };
  });

export const deleteMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { messageId: string }) => input)
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase
      .from("messages")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", data.messageId)
      .eq("sender_id", userId);
    if (error) return { ok: false as const, error: error.message };
    return { ok: true as const };
  });

export const reactToMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { messageId: string; emoji: string | null }) => input)
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    if (data.emoji === null) {
      const { error } = await supabase.from("message_reactions").delete().eq("message_id", data.messageId).eq("user_id", userId);
      if (error) return { ok: false as const, error: error.message };
      return { ok: true as const };
    }
    const { error } = await supabase
      .from("message_reactions")
      .upsert(
        { message_id: data.messageId, user_id: userId, reaction_ciphertext: data.emoji.slice(0, 16) },
        { onConflict: "message_id,user_id" },
      );
    if (error) return { ok: false as const, error: error.message };
    return { ok: true as const };
  });

export const listReactions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { messageIds: string[] }) => input)
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    if (data.messageIds.length === 0) return [] as { message_id: string; user_id: string; reaction_ciphertext: string }[];
    const { data: rows, error } = await supabase
      .from("message_reactions")
      .select("message_id, user_id, reaction_ciphertext")
      .in("message_id", data.messageIds);
    if (error) throw new Error(error.message);
    return (rows ?? []) as { message_id: string; user_id: string; reaction_ciphertext: string }[];
  });
