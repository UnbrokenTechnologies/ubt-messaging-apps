import { createFileRoute, Outlet, Link, useParams } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { queryOptions } from "@tanstack/react-query";
import { listConversations } from "@/lib/conversations.functions";
import { MessageCircle, MessagesSquare, UsersRound, Search, Camera } from "lucide-react";
import { cn } from "@/lib/utils";

const conversationsQuery = queryOptions({
  queryKey: ["conversations"],
  queryFn: () => listConversations(),
});

export const Route = createFileRoute("/_authenticated/inbox")({
  loader: ({ context }) => context.queryClient.ensureQueryData(conversationsQuery),
  head: () => ({
    meta: [
      { title: "Inbox — Kestrel" },
      { name: "description", content: "Your Kestrel conversations." },
      { property: "og:title", content: "Inbox — Kestrel" },
      { property: "og:description", content: "Your Kestrel conversations." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: InboxLayout,
});

function InboxLayout() {
  const params = useParams({ strict: false }) as { conversationId?: string };
  const selected = params.conversationId;
  const { data: conversations } = useSuspenseQuery(conversationsQuery);

  return (
    <div className="grid h-full min-h-0 grid-cols-1 lg:grid-cols-[320px_1fr]">
      <section
        className={cn(
          "flex min-h-0 flex-col border-r border-border bg-card lg:h-full",
          selected && "hidden lg:flex",
        )}
      >
        <header className="flex items-center justify-between border-b border-border px-5 py-4">
          <div>
            <h1 className="font-display text-lg font-semibold tracking-tight">Chats</h1>
            <p className="text-xs text-muted-foreground">
              {conversations.length === 0
                ? "No conversations yet"
                : `${conversations.length} conversation${conversations.length === 1 ? "" : "s"}`}
            </p>
          </div>
          <Link
            to="/contacts"
            aria-label="Contacts and requests"
            className="flex size-9 items-center justify-center rounded-full bg-secondary text-secondary-foreground transition-colors hover:bg-accent"
          >
            <Search className="size-4" />
          </Link>
        </header>
        <div className="flex-1 overflow-y-auto px-3 py-3">
          {conversations.length === 0 ? (
            <div className="px-3 py-10 text-center">
              <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground">
                <MessagesSquare className="size-6" />
              </div>
              <p className="mt-4 text-sm font-medium text-foreground">Your inbox is ready</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Find someone by username to send a contact request. Once they accept, you can chat.
              </p>
              <Link
                to="/contacts"
                className="mt-4 inline-flex rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
              >
                Find people
              </Link>
            </div>
          ) : (
            <ul className="space-y-1">
              {conversations.map((c) => (
                <li key={c.id}>
                  <Link
                    to="/inbox/$conversationId"
                    params={{ conversationId: c.id }}
                    className={cn(
                      "flex items-center gap-3 rounded-xl px-3 py-3 text-sm transition-colors hover:bg-accent",
                      selected === c.id && "bg-accent",
                    )}
                  >
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
                      {c.kind === "group" ? <UsersRound className="size-4" /> : <MessageCircle className="size-4" />}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-medium">{c.label}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {c.kind === "group" ? "Group" : "Direct"} · updated{" "}
                        {new Date(c.updatedAt).toLocaleDateString()}
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="border-t border-border px-4 py-2">
          <Link
            to="/stories"
            className="flex items-center gap-2 py-2 text-xs text-muted-foreground transition-colors hover:text-foreground"
          >
            <Camera className="size-3.5" /> Status & stories
          </Link>
        </div>
      </section>

      <section className="flex min-h-0 flex-1 flex-col bg-background">
        <Outlet />
      </section>
    </div>
  );
}
