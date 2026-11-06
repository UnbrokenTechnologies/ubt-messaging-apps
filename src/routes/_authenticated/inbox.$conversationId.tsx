import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useSuspenseQuery, useQueryClient, queryOptions } from "@tanstack/react-query";
import { ArrowLeft, Paperclip, Send, SmilePlus, Timer, Trash2, Pencil, CheckCheck, Loader2, ImageIcon } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { getConversation } from "@/lib/conversations.functions";
import {
  listMessages,
  sendMessage,
  markConversationRead,
  editMessage,
  deleteMessage,
  reactToMessage,
  type ChatMessage,
} from "@/lib/messaging.functions";
import { getMediaAccess } from "@/lib/media.functions";
import { uploadMediaFile, MEDIA_KIND_BY_MIME } from "@/lib/media-client";
import { E2EE_DISCLOSURE } from "@/lib/validation";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

const REACTIONS = ["👍", "❤️", "😂", "😮", "😢"];

const conversationQuery = (id: string) =>
  queryOptions({ queryKey: ["conversation", id], queryFn: () => getConversation({ data: { conversationId: id } }) });
const messagesQuery = (id: string) =>
  queryOptions({ queryKey: ["messages", id], queryFn: () => listMessages({ data: { conversationId: id } }) });

export const Route = createFileRoute("/_authenticated/inbox/$conversationId")({
  loader: ({ context, params }) =>
    Promise.all([
      context.queryClient.ensureQueryData(conversationQuery(params.conversationId)),
      context.queryClient.ensureQueryData(messagesQuery(params.conversationId)),
    ]),
  head: () => ({
    meta: [
      { title: "Chat — Kestrel" },
      { property: "og:title", content: "Chat — Kestrel" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ChatPage,
});

function AttachmentView({ mediaObjectId, mime }: { mediaObjectId: string; mime: string | null }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    getMediaAccess({ data: { mediaObjectId } }).then((res) => {
      if (!alive) return;
      if (res.ok) setUrl(res.url);
      else setFailed(true);
    });
    return () => {
      alive = false;
    };
  }, [mediaObjectId]);

  if (failed) return <p className="text-xs text-muted-foreground">Attachment unavailable.</p>;
  if (!url) return <div className="flex h-24 items-center gap-2 text-xs text-muted-foreground"><Loader2 className="size-3.5 animate-spin" /> Loading…</div>;
  if (mime?.startsWith("image/")) {
    return (
      <a href={url} target="_blank" rel="noreferrer">
        <img src={url} alt="Shared image" className="max-h-64 rounded-xl object-cover" loading="lazy" />
      </a>
    );
  }
  if (mime?.startsWith("video/")) {
    return <video src={url} controls preload="metadata" className="max-h-64 rounded-xl" />;
  }
  if (mime?.startsWith("audio/")) {
    return <audio src={url} controls preload="metadata" className="w-56" />;
  }
  return (
    <a href={url} target="_blank" rel="noreferrer" className="text-xs underline">
      Open file
    </a>
  );
}

function MessageBubble({
  message,
  mine,
  onReply,
  onEdit,
  onDelete,
  onReact,
}: {
  message: ChatMessage;
  mine: boolean;
  onReply: (m: ChatMessage) => void;
  onEdit: (m: ChatMessage) => void;
  onDelete: (m: ChatMessage) => void;
  onReact: (m: ChatMessage, emoji: string | null) => void;
}) {
  const [acting, setActing] = useState(false);
  const expired = message.expiresAt && new Date(message.expiresAt) < new Date();
  if (expired) {
    return (
      <div className={cn("flex", mine ? "justify-end" : "justify-start")}>
        <p className="my-1 rounded-xl bg-secondary/60 px-3 py-2 text-xs italic text-muted-foreground">
          Vanishing message expired
        </p>
      </div>
    );
  }
  return (
    <div className={cn("group flex flex-col", mine ? "items-end" : "items-start")}>
      {!mine && message.senderName && (
        <span className="mb-0.5 px-1 text-[11px] font-medium text-muted-foreground">{message.senderName}</span>
      )}
      <div
        className={cn(
          "max-w-[85%] rounded-2xl px-3.5 py-2 text-sm shadow-sm",
          mine ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground",
        )}
      >
        {message.replyTo && (
          <p className="mb-1 border-l-2 border-current/40 pl-2 text-[11px] opacity-80">
            ↩ {message.replyTo.preview || "Message"}
          </p>
        )}
        {message.deletedAt ? (
          <p className="text-xs italic opacity-70">Message deleted</p>
        ) : (
          <>
            {message.attachments.map((a) => (
              <div key={a.mediaObjectId} className="mb-1.5">
                <AttachmentView mediaObjectId={a.mediaObjectId} mime={a.mime} />
              </div>
            ))}
            {message.content && <p className="whitespace-pre-wrap break-words">{message.content}</p>}
          </>
        )}
        <p className={cn("mt-1 flex items-center justify-end gap-1 text-[10px]", mine ? "text-primary-foreground/70" : "text-muted-foreground")}>
          {message.editedAt && <span className="italic">edited</span>}
          {message.expiresAt && <Timer className="size-3" />}
          {new Date(message.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
          {mine && !message.deletedAt && (
            <CheckCheck className={cn("size-3.5", message.read ? "text-primary-foreground" : "opacity-50")} aria-label={message.read ? "Read" : message.delivered ? "Delivered" : "Sent"} />
          )}
        </p>
      </div>
      {!message.deletedAt && (
        <div className="mt-0.5 hidden gap-1 px-1 group-hover:flex">
          {REACTIONS.map((emoji) => (
            <button
              key={emoji}
              aria-label={`React ${emoji}`}
              className="rounded-full px-1 text-xs transition-transform hover:scale-125"
              onClick={() => {
                setActing(true);
                onReact(message, emoji);
              }}
            >
              {emoji}
            </button>
          ))}
          <button aria-label="Reply" onClick={() => onReply(message)} className="px-1 text-xs text-muted-foreground">↩</button>
          {mine && (
            <>
              {!message.attachments.length && (
                <button aria-label="Edit message" onClick={() => onEdit(message)} className="px-1 text-xs text-muted-foreground">
                  <Pencil className="size-3" />
                </button>
              )}
              <button aria-label="Delete message" onClick={() => onDelete(message)} className="px-1 text-xs text-muted-foreground">
                <Trash2 className="size-3" />
              </button>
            </>
          )}
          {acting && <Loader2 className="size-3 animate-spin self-center text-muted-foreground" />}
        </div>
      )}
    </div>
  );
}

function ChatPage() {
  const { conversationId } = Route.useParams();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [editing, setEditing] = useState<ChatMessage | null>(null);
  const [expiresInHours, setExpiresInHours] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const { data: conversation } = useSuspenseQuery(conversationQuery(conversationId));
  const { data: page } = useSuspenseQuery(messagesQuery(conversationId));
  const messages = useMemo(
    () => page.messages.filter((m) => !m.expiresAt || new Date(m.expiresAt) > new Date()),
    [page.messages],
  );

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["messages", conversationId] });
    queryClient.invalidateQueries({ queryKey: ["conversations"] });
  };

  const sendMutation = useMutation({
    mutationFn: (input: { content: string; attachmentMediaObjectId?: string | undefined }) =>
      sendMessage({
        data: {
          conversationId,
          content: input.content,
          clientNonce: crypto.randomUUID(),
          ...(replyTo ? { replyToId: replyTo.id } : {}),
          ...(input.attachmentMediaObjectId ? { attachmentMediaObjectId: input.attachmentMediaObjectId } : {}),
          ...(expiresInHours ? { expiresInHours } : {}),
        },
      }),
    onSuccess: (res) => {
      if (!res.ok) toast.error(res.error);
      setDraft("");
      setReplyTo(null);
      invalidate();
    },
  });

  const editMutation = useMutation({
    mutationFn: (input: { messageId: string; content: string }) => editMessage({ data: input }),
    onSuccess: (res) => {
      if (!res.ok) toast.error(res.error);
      else {
        setEditing(null);
        setDraft("");
        invalidate();
      }
    },
  });

  const otherAction = useMutation({
    mutationFn: async (input: { kind: "delete" | "react"; messageId: string; emoji?: string | null }) => {
      if (input.kind === "delete") return deleteMessage({ data: { messageId: input.messageId } });
      return reactToMessage({ data: { messageId: input.messageId, emoji: input.emoji ?? null } });
    },
    onSuccess: (res) => {
      if (!res.ok) toast.error(res.error);
      invalidate();
    },
  });

  const readMutation = useMutation({
    mutationFn: () => markConversationRead({ data: { conversationId } }),
    onSuccess: () => invalidate(),
  });

  // Realtime: refresh on new rows in this conversation (RLS-scoped).
  useEffect(() => {
    const channel = supabase
      .channel(`messages-${conversationId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${conversationId}` },
        () => {
          invalidate();
          readMutation.mutate();
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "message_receipts" },
        () => invalidate(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId]);

  useEffect(() => {
    readMutation.mutate();
    bottomRef.current?.scrollIntoView();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const submit = () => {
    const content = draft.trim();
    if (editing) {
      if (content.length === 0) return;
      editMutation.mutate({ messageId: editing.id, content });
      return;
    }
    if (content.length === 0) return;
    sendMutation.mutate({ content });
  };

  const attach = async (file: File) => {
    const kind = MEDIA_KIND_BY_MIME(file);
    if (!kind) {
      toast.error("That file type isn't supported.");
      return;
    }
    setUploading(true);
    const res = await uploadMediaFile(file, kind);
    setUploading(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    sendMutation.mutate({ content: draft.trim(), attachmentMediaObjectId: res.mediaObjectId });
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex items-center gap-3 border-b border-border bg-card px-4 py-3">
        <Link
          to="/inbox"
          className="flex size-9 items-center justify-center rounded-full bg-secondary text-secondary-foreground lg:hidden"
          aria-label="Back to chats"
        >
          <ArrowLeft className="size-4" />
        </Link>
        <div className="min-w-0">
          <h1 className="truncate font-display text-base font-semibold tracking-tight">{conversation.label}</h1>
          <p className="text-[11px] text-muted-foreground">
            {conversation.kind === "group" ? `${conversation.members.length} members` : "Direct chat"}
          </p>
        </div>
      </header>

      <div className="flex-1 space-y-1 overflow-y-auto px-4 py-4">
        <p className="mx-auto mb-4 max-w-md rounded-xl bg-secondary/60 px-3 py-2 text-center text-[11px] leading-relaxed text-muted-foreground">
          {E2EE_DISCLOSURE}
        </p>
        {messages.map((m) => (
          <MessageBubble
            key={m.id}
            message={m}
            mine={m.senderId === conversation.myUserId}
            onReply={(msg) => {
              setEditing(null);
              setReplyTo(msg);
            }}
            onEdit={(msg) => {
              setReplyTo(null);
              setEditing(msg);
              setDraft(msg.content);
            }}
            onDelete={(msg) => otherAction.mutate({ kind: "delete", messageId: msg.id })}
            onReact={(msg, emoji) => otherAction.mutate({ kind: "react", messageId: msg.id, emoji })}
          />
        ))}
        <div ref={bottomRef} />
      </div>

      {(replyTo || editing) && (
        <div className="flex items-center justify-between border-t border-border bg-secondary/40 px-4 py-1.5 text-xs text-muted-foreground">
          <span>{editing ? "Editing message" : `Replying to ${replyTo?.senderName ?? "message"}`}</span>
          <button
            onClick={() => {
              setReplyTo(null);
              setEditing(null);
              setDraft("");
            }}
            className="underline"
          >
            Cancel
          </button>
        </div>
      )}

      <footer className="border-t border-border bg-card px-3 py-3">
        <div className="flex items-end gap-2">
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) attach(file);
            }}
          />
          <Button
            variant="ghost"
            size="icon"
            aria-label="Attach a file"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
          >
            {uploading ? <Loader2 className="size-4 animate-spin" /> : <Paperclip className="size-4" />}
          </Button>
          <select
            aria-label="Vanishing message timer"
            value={expiresInHours ?? ""}
            onChange={(e) => setExpiresInHours(e.target.value ? Number(e.target.value) : null)}
            className="h-9 rounded-lg border border-input bg-background px-2 text-xs"
          >
            <option value="">Keep</option>
            <option value={24}>Vanish · 1 day</option>
            <option value={168}>Vanish · 1 week</option>
          </select>
          <Textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
            }}
            placeholder="Write a message…"
            rows={1}
            className="max-h-32 min-h-9 flex-1 resize-none"
          />
          <Button size="icon" aria-label="Send message" disabled={sendMutation.isPending || editMutation.isPending} onClick={submit}>
            {sendMutation.isPending || editMutation.isPending ? <Loader2 className="size-4 animate-spin" /> : editing ? <CheckCheck className="size-4" /> : <Send className="size-4" />}
          </Button>
        </div>
      </footer>
    </div>
  );
}
