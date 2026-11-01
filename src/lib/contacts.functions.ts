import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type PublicProfile = {
  id: string;
  username: string | null;
  display_name: string | null;
  bio: string | null;
};

export type ContactEntry = {
  contactUserId: string;
  username: string | null;
  displayName: string | null;
};

export type ChatRequestSummary = {
  id: string;
  requesterId: string;
  recipientId: string;
  requesterName: string | null;
  recipientName: string | null;
  createdAt: string;
};

export type BlockedEntry = { userId: string; username: string | null; displayName: string | null };

function escapeIlike(q: string) {
  return q.replace(/[%_,()]/g, " ").trim();
}

async function profilesByIds(
  supabase: import("@supabase/supabase-js").SupabaseClient,
  ids: string[],
): Promise<Map<string, PublicProfile>> {
  const map = new Map<string, PublicProfile>();
  if (ids.length === 0) return map;
  const { data } = await supabase.from("profiles").select("id, username, display_name, bio").in("id", ids);
  for (const p of (data ?? []) as PublicProfile[]) map.set(p["id"] as string, p);
  return map;
}

export const searchUsers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { query: string }) => input)
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const q = escapeIlike(data.query).toLowerCase();
    if (q.length < 2) return [] as PublicProfile[];
    const { data: rows, error } = await supabase
      .from("profiles")
      .select("id, username, display_name, bio")
      .or(`username.ilike.%${q}%,display_name.ilike.%${q}%`)
      .neq("id", userId)
      .is("suspended_at", null)
      .limit(10);
    if (error) throw new Error(error.message);
    return (rows ?? []) as PublicProfile[];
  });

export const listContacts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data, error } = await supabase
      .from("contacts")
      .select("contact_user_id, alias, created_at")
      .eq("owner_id", userId)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as { contact_user_id: string; alias: string | null; created_at: string }[];
    const profiles = await profilesByIds(supabase, rows.map((r) => r.contact_user_id));
    const contacts: ContactEntry[] = rows.map((r) => ({
      contactUserId: r.contact_user_id,
      username: profiles.get(r.contact_user_id)?.username ?? null,
      displayName: profiles.get(r.contact_user_id)?.display_name ?? null,
    }));
    return contacts;
  });

export const listChatRequests = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data, error } = await supabase
      .from("chat_requests")
      .select("id, requester_id, recipient_id, state, created_at")
      .or(`requester_id.eq.${userId},recipient_id.eq.${userId}`)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as {
      id: string;
      requester_id: string;
      recipient_id: string;
      state: string;
      created_at: string;
    }[];
    const profiles = await profilesByIds(
      supabase,
      rows.flatMap((r) => [r.requester_id, r.recipient_id]),
    );
    const pending = rows.filter((r) => r.state === "pending");
    const toSummary = (r: (typeof rows)[number]): ChatRequestSummary => ({
      id: r.id,
      requesterId: r.requester_id,
      recipientId: r.recipient_id,
      requesterName: profiles.get(r.requester_id)?.username ?? null,
      recipientName: profiles.get(r.recipient_id)?.username ?? null,
      createdAt: r.created_at,
    });
    return {
      incoming: pending.filter((r) => r.recipient_id === userId).map(toSummary),
      outgoing: pending.filter((r) => r.requester_id === userId).map(toSummary),
      acceptedOtherParty: rows
        .filter((r) => r.state === "accepted")
        .map(toSummary),
    };
  });

export const sendChatRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { recipientId: string }) => input)
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    if (data.recipientId === userId) return { ok: false as const, error: "That's you." };
    const allowed = await supabase.rpc("consume_rate_limit", { _scope: "chat_request", _max: 10 });
    if (allowed.error || allowed.data === false) {
      return { ok: false as const, error: "Too many requests right now. Try again later." };
    }
    const { data: target } = await supabase
      .from("profiles")
      .select("id, suspended_at")
      .eq("id", data.recipientId)
      .maybeSingle();
    if (!target || target["suspended_at"]) return { ok: false as const, error: "That account is not available." };
    const { data: block } = await supabase
      .from("blocks")
      .select("blocker_id")
      .or(`blocker_id.eq.${userId},blocked_id.eq.${userId}`)
      .or(`blocker_id.eq.${data.recipientId},blocked_id.eq.${data.recipientId}`)
      .maybeSingle();
    // Precise two-way block check
    const { data: blockedRows } = await supabase
      .from("blocks")
      .select("blocker_id, blocked_id")
      .or(
        `and(blocker_id.eq.${userId},blocked_id.eq.${data.recipientId}),and(blocker_id.eq.${data.recipientId},blocked_id.eq.${userId})`,
      );
    if (block && false) return { ok: false as const, error: "Chat unavailable." };
    if ((blockedRows ?? []).length > 0) {
      return { ok: false as const, error: "Chat is unavailable between these accounts." };
    }
    const { error } = await supabase.from("chat_requests").upsert(
      { requester_id: userId, recipient_id: data.recipientId, state: "pending", decided_at: null },
      { onConflict: "requester_id,recipient_id" },
    );
    if (error) return { ok: false as const, error: error.message };
    return { ok: true as const };
  });

export const respondChatRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { requestId: string; accept: boolean }) => input)
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    if (data.accept) {
      const { error } = await supabase.rpc("accept_chat_request", { _request_id: data.requestId });
      if (error) return { ok: false as const, error: error.message };
      return { ok: true as const };
    }
    const { error } = await supabase
      .from("chat_requests")
      .update({ state: "declined", decided_at: new Date().toISOString() })
      .eq("id", data.requestId)
      .eq("recipient_id", userId)
      .eq("state", "pending");
    if (error) return { ok: false as const, error: error.message };
    return { ok: true as const };
  });

export const removeContact = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { contactUserId: string }) => input)
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase
      .from("contacts")
      .delete()
      .eq("owner_id", userId)
      .eq("contact_user_id", data.contactUserId);
    if (error) return { ok: false as const, error: error.message };
    return { ok: true as const };
  });

export const listBlocked = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data, error } = await supabase
      .from("blocks")
      .select("blocked_id, created_at")
      .eq("blocker_id", userId)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as { blocked_id: string; created_at: string }[];
    const profiles = await profilesByIds(supabase, rows.map((r) => r.blocked_id));
    const blocked: BlockedEntry[] = rows.map((r) => ({
      userId: r.blocked_id,
      username: profiles.get(r.blocked_id)?.username ?? null,
      displayName: profiles.get(r.blocked_id)?.display_name ?? null,
    }));
    return blocked;
  });

export const blockUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string }) => input)
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    if (data.userId === userId) return { ok: false as const, error: "That's you." };
    const { error } = await supabase
      .from("blocks")
      .upsert({ blocker_id: userId, blocked_id: data.userId }, { onConflict: "blocker_id,blocked_id" });
    if (error) return { ok: false as const, error: error.message };
    return { ok: true as const };
  });

export const unblockUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string }) => input)
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase
      .from("blocks")
      .delete()
      .eq("blocker_id", userId)
      .eq("blocked_id", data.userId);
    if (error) return { ok: false as const, error: error.message };
    return { ok: true as const };
  });
