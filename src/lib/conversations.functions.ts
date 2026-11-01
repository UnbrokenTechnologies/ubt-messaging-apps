import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type ConversationSummary = {
  id: string;
  kind: string;
  updated_at: string;
};

export const listConversations = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data, error } = await supabase
      .from("conversation_members")
      .select("conversation_id, joined_at, conversations(id, kind, updated_at)")
      .eq("user_id", userId)
      .is("left_at", null)
      .order("joined_at", { ascending: false });
    if (error) throw new Error(error.message);

    const conversations: ConversationSummary[] = (data ?? [])
      .map((row) => {
        const c = row.conversations as { id: string; kind: string; updated_at: string } | null;
        return c ? { id: c.id, kind: c.kind, updated_at: c.updated_at } : null;
      })
      .filter((c): c is ConversationSummary => c !== null);
    return conversations;
  });
