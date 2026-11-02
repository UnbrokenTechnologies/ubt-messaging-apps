import { createFileRoute, Link } from "@tanstack/react-router";
import { Sparkles, Search, ShieldAlert } from "lucide-react";

export const Route = createFileRoute("/_authenticated/inbox/")({
  component: InboxEmpty,
  head: () => ({
    meta: [
      { title: "Inbox — Kestrel" },
      { property: "og:title", content: "Inbox — Kestrel" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function InboxEmpty() {
  return (
    <div className="flex h-full items-center justify-center px-8">
      <div className="max-w-md text-center">
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <Sparkles className="size-7" />
        </div>
        <h2 className="mt-5 font-display text-2xl font-semibold tracking-tight">Select a conversation</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Pick a chat on the left, or find someone by their username to send a contact request.
          Chats open after the other person accepts.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Link
            to="/contacts"
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
          >
            <Search className="size-4" /> Find people
          </Link>
          <Link
            to="/profile"
            className="inline-flex items-center gap-2 rounded-lg border border-input bg-background px-4 py-2 text-sm font-medium"
          >
            Set up your profile
          </Link>
        </div>
        <p className="mt-8 flex items-start gap-2 rounded-xl bg-secondary/60 p-3 text-left text-xs leading-relaxed text-muted-foreground">
          <ShieldAlert className="mt-0.5 size-4 shrink-0" />
          Messages are protected in transit, but end-to-end encryption is under development and not
          yet enabled — please treat this app accordingly for now.
        </p>
      </div>
    </div>
  );
}
