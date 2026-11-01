import { createFileRoute, Link } from "@tanstack/react-router";
import { listConversations } from "@/server/conversations.functions";
import { Button } from "@/components/ui/button";
import { MessageCircle, MessagesSquare, Sparkles } from "lucide-react";

export const Route = createFileRoute("/_authenticated/inbox")({
  loader: () => listConversations(),
  component: InboxPage,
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
});

function InboxPage() {
  const conversations = Route.useLoaderData();

  return (
    <div className="grid h-full min-h-0 grid-cols-1 lg:grid-cols-[320px_1fr]">
      <section className="flex min-h-0 flex-col border-r border-border bg-card lg:h-full">
        <header className="border-b border-border px-5 py-4">
          <h1 className="font-display text-lg font-semibold tracking-tight">Chats</h1>
          <p className="text-xs text-muted-foreground">
            {conversations.length === 0
              ? "No conversations yet"
              : `${conversations.length} conversation${conversations.length === 1 ? "" : "s"}`}
          </p>
        </header>
        <div className="flex-1 overflow-y-auto px-3 py-3">
          {conversations.length === 0 ? (
            <div className="px-3 py-10 text-center">
              <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground">
                <MessagesSquare className="size-6" />
              </div>
              <p className="mt-4 text-sm font-medium text-foreground">Your inbox is ready</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Conversations appear here once contacts are connected. One-to-one messaging lands in
                the next phase.
              </p>
            </div>
          ) : (
            <ul className="space-y-1">
              {conversations.map((c) => (
                <li key={c.id}>
                  <Link
                    to="/inbox"
                    className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm transition-colors hover:bg-accent"
                  >
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
                      <MessageCircle className="size-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-medium">{c.kind === "group" ? "Group chat" : "Direct chat"}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        Encrypted content arrives in Phase 2
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="hidden flex-1 items-center justify-center bg-background lg:flex">
        <div className="max-w-md px-8 text-center">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Sparkles className="size-7" />
          </div>
          <h2 className="mt-5 font-display text-2xl font-semibold tracking-tight">
            Select a conversation
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Phase 1 set up accounts, security rules and this shell. Contact requests and encrypted
            1:1 messaging arrive in Phase 2 — every phase ends with a review gate before the next
            builds on it.
          </p>
          <Button asChild variant="outline" size="sm" className="mt-5">
            <Link to="/profile">Set up your profile</Link>
          </Button>
        </div>
      </section>
    </div>
  );
}
