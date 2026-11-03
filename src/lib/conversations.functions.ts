import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type ConversationSummary = {
  id: string;
  kind: "direct" | "group";
  label: string;
  updatedAt: string;
  otherUserId: string | null;
};

export type ConversationMember = {
  userId: string;
  username: string | null;
  displayName: string | null;
  role: string;
};

export type ConversationDetail = {
  id: string;
  kind: "direct" | "group";
  label: string;
  members: ConversationMember[];
  otherUserId: string | null;
  myUserId: string;
  createdAt: string;
};

export const listConversations = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data, error } = await supabase
      .from("conversation_members")
      .select("conversation_id, joined_at, conversations(id, kind, title_ciphertext, updated_at)")
      .eq("user_id", userId)
      .is("left_at", null)
      .order("joined_at", { ascending: false });
    if (error) throw new Error(error.message);

    type Row = {
      conversation_id: string;
      conversations: { id: string; kind: string; title_ciphertext: string | null; updated_at: string } | null;
    };
    const rows = (data ?? []) as unknown as Row[];
    const convs = rows.map((r) => r.conversations).filter((c): c is NonNullable<typeof c> => c !== null);
    const convIds = convs.map((c) => c.id);

    // Resolve direct-conversation partners.
    const partnerMap = new Map<string, string>();
    if (convIds.length > 0) {
      const { data: pairs } = await supabase
        .from("direct_conversation_pairs")
        .select("conversation_id, user_low_id, user_high_id")
        .in("conversation_id", convIds);
      for (const p of (pairs ?? []) as { conversation_id: string; user_low_id: string; user_high_id: string }[]) {
        partnerMap.set(p.conversation_id, p.user_low_id === userId ? p.user_high_id : p.user_low_id);
      }
    }
    const partnerIds = [...new Set(partnerMap.values())];
    const nameMap = new Map<string, string>();
    if (partnerIds.length > 0) {
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, username, display_name")
        .in("id", partnerIds);
      for (const p of (profiles ?? []) as { id: string; username: string | null; display_name: string | null }[]) {
        nameMap.set(p.id, p.display_name ?? p.username ?? "Unknown");
      }
    }

    const conversations: ConversationSummary[] = convs.map((c) => {
      const other = partnerMap.get(c.id) ?? null;
      const label =
        c.kind === "direct" ? (other ? (nameMap.get(other) ?? "Direct chat") : "Direct chat") : (c.title_ciphertext ?? "Group");
      return {
        id: c.id,
        kind: c.kind === "group" ? "group" : "direct",
        label,
        updatedAt: c.updated_at,
        otherUserId: other,
      };
    });
    conversations.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
    return conversations;
  });

export const getConversation = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { conversationId: string }) => input)
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const member = await supabase.rpc("is_conversation_member", {
      _conversation_id: data.conversationId,
      _user_id: userId,
    });
    if (!member.data) throw new Error("You are not part of this conversation.");
    const { data: conv, error } = await supabase
      .from("conversations")
      .select("id, kind, title_ciphertext, created_at")
      .eq("id", data.conversationId)
      .single();
    if (error) throw new Error(error.message);
    const { data: members } = await supabase
      .from("conversation_members")
      .select("user_id, role")
      .eq("conversation_id", data.conversationId)
      .is("left_at", null);
    const memberRows = (members ?? []) as { user_id: string; role: string }[];
    const nameMap = new Map<string, { username: string | null; display_name: string | null }>();
    if (memberRows.length > 0) {
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, username, display_name")
        .in("id", memberRows.map((m) => m.user_id));
      for (const p of (profiles ?? []) as { id: string; username: string | null; display_name: string | null }[]) {
        nameMap.set(p.id, { username: p.username, display_name: p.display_name });
      }
    }
    const otherDirect = memberRows.find((m) => m.user_id !== userId)?.user_id ?? null;
    const label =
      conv["kind"] === "group"
        ? ((conv["title_ciphertext"] as string | null) ?? "Group")
        : (nameMap.get(otherDirect ?? "") ? `${nameMap.get(otherDirect ?? "")!.display_name ?? nameMap.get(otherDirect ?? "")!.username}` : "Direct chat");
    return {
      id: conv["id"] as string,
      kind: conv["kind"] as "direct" | "group",
      label,
      otherUserId: otherDirect,
      myUserId: userId,
      createdAt: conv["created_at"] as string,
      members: memberRows.map((m) => ({
        userId: m.user_id,
        role: m.role,
        username: nameMap.get(m.user_id)?.username ?? null,
        displayName: nameMap.get(m.user_id)?.display_name ?? null,
      })),
    } as ConversationDetail;
  });

export const createDirectConversation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { otherUserId: string }) => input)
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: convId, error } = await supabase.rpc("create_direct_conversation", { _other_user: data.otherUserId });
    if (error) {
      if (error.message.includes("NO_CONSENT")) {
        return { ok: false as const, needsRequest: true as const, error: null };
      }
      return { ok: false as const, needsRequest: false as const, error: error.message };
    }
    return { ok: true as const, conversationId: convId as string };
  });

export const createGroup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { title: string; memberIds: string[] }) => input)
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: convId, error } = await supabase.rpc("create_group", {
      _title: data.title,
      _members: data.memberIds,
    });
    if (error) return { ok: false as const, error: error.message };
    return { ok: true as const, conversationId: convId as string };
  });

export const addGroupMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { conversationId: string; userId: string }) => input)
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { error } = await supabase.rpc("add_group_member", {
      _conversation_id: data.conversationId,
      _user_id: data.userId,
    });
    if (error) return { ok: false as const, error: error.message };
    return { ok: true as const };
  });

export const leaveConversation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { conversationId: string }) => input)
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase
      .from("conversation_members")
      .update({ left_at: new Date().toISOString() })
      .eq("conversation_id", data.conversationId)
      .eq("user_id", userId);
    if (error) return { ok: false as const, error: error.message };
    return { ok: true as const };
  });

export const createGroupInvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { conversationId: string; maxUses: number }) => input)
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const token = `${crypto.randomUUID()}${crypto.randomUUID()}`.replace(/-/g, "");
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
    const tokenHash = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
    const expiresAt = new Date(Date.now() + 24 * 3600 * 1000).toISOString();
    const { error } = await supabase.rpc("create_group_invite", {
      _conversation_id: data.conversationId,
      _token_hash: tokenHash,
      _expires_at: expiresAt,
      _max_uses: Math.max(0, Math.min(data.maxUses, 100)),
    });
    if (error) return { ok: false as const, error: error.message };
    return { ok: true as const, token, expiresAt };
  });

export const joinGroupByInvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { token: string }) => input)
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: convId, error } = await supabase.rpc("join_group_by_invite", { _token: data.token });
    if (error) return { ok: false as const, error: error.message };
    return { ok: true as const, conversationId: convId as string };
  });
