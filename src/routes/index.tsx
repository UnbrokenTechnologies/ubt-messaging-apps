import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { E2EE_DISCLOSURE } from "@/lib/validation";
import { ShieldCheck, MessageSquareLock, EyeOff, ScrollText } from "lucide-react";

export const Route = createFileRoute("/")({
  component: Landing,
  head: () => ({
    meta: [
      { title: "Kestrel — Conversations that stay yours" },
      {
        name: "description",
        content:
          "Kestrel is a privacy-first web messenger with consent-first contacts, vanishing stories and a transparent admin console. Sign in to get started.",
      },
      { property: "og:title", content: "Kestrel — Conversations that stay yours" },
      {
        property: "og:description",
        content:
          "Kestrel is a privacy-first web messenger with consent-first contacts, vanishing stories and a transparent admin console.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

const features = [
  {
    icon: MessageSquareLock,
    title: "Consent before contact",
    body: "Nobody can message you cold. Chats start with an explicit request you accept, and blocking is instant and one-sided.",
  },
  {
    icon: EyeOff,
    title: "Stories that vanish",
    body: "Photo, text and video statuses up to 10, 20 or 30 seconds, gone after 24 hours — with the audience you choose.",
  },
  {
    icon: ScrollText,
    title: "A console that can't peek",
    body: "Staff tools handle abuse reports and policies, but they never read your private conversations. No backdoors.",
  },
];

function Landing() {
  return (
    <div className="aurora min-h-screen bg-background text-foreground">
      <div className="vault-grain">
        <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <ShieldCheck className="size-5" />
            </div>
            <span className="font-display text-lg font-semibold tracking-tight">Kestrel</span>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link to="/auth">Sign in</Link>
          </Button>
        </header>

        <main className="mx-auto max-w-6xl px-5 pb-20">
          <section className="pt-10 text-center sm:pt-16">
            <p className="font-display text-xs font-medium uppercase tracking-[0.25em] text-muted-foreground">
              Private web messenger
            </p>
            <h1 className="mx-auto mt-4 max-w-2xl font-display text-4xl font-bold leading-tight tracking-tight sm:text-6xl">
              Conversations that stay yours.
            </h1>
            <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Kestrel is built for people who assume the server is watching. Contacts by consent,
              messages you control, stories that expire — and an admin console with no way to read
              your chats.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Button asChild size="lg" className="h-12 px-8 text-base">
                <Link to="/auth">Get started</Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="h-12 px-8 text-base">
                <Link to="/auth">I have an invite code</Link>
              </Button>
            </div>
          </section>

          <section className="mx-auto mt-10 max-w-xl rounded-2xl border border-accent/60 bg-accent/40 p-4 text-sm leading-relaxed text-accent-foreground">
            <p>
              <span className="font-semibold">Encryption status:</span> {E2EE_DISCLOSURE}
            </p>
          </section>

          <section className="mt-14 grid gap-4 sm:grid-cols-3">
            {features.map(({ icon: Icon, title, body }) => (
              <div
                key={title}
                className="rounded-2xl border border-border bg-card p-6 shadow-sm transition-shadow hover:shadow-md"
              >
                <div className="flex size-10 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
                  <Icon className="size-5" />
                </div>
                <h2 className="mt-4 font-display text-lg font-semibold tracking-tight">{title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>
              </div>
            ))}
          </section>

          <section className="mt-14 rounded-2xl border border-border bg-card p-6 sm:p-8">
            <h2 className="font-display text-xl font-semibold tracking-tight">
              Rolling out in reviewed phases
            </h2>
            <ol className="mt-4 grid gap-3 text-sm text-muted-foreground sm:grid-cols-2">
              <li className="rounded-lg bg-secondary px-4 py-3">
                <span className="font-medium text-foreground">Live now:</span> consent-first contacts,
                direct chats and groups with delivery/read receipts, photo/video/audio/document
                sharing with quotas, 10/20/30-second stories, device registry and a transparent
                admin console.
              </li>
              <li className="rounded-lg bg-secondary px-4 py-3">
                <span className="font-medium text-foreground">In development:</span> end-to-end
                encryption via an audited Signal-protocol implementation — we will not claim it
                before an independent security review passes.
              </li>
              <li className="rounded-lg bg-secondary px-4 py-3">
                <span className="font-medium text-foreground">Planned:</span> voice notes,
                notifications and PWA polish, retention automation.
              </li>
              <li className="rounded-lg bg-secondary px-4 py-3">
                <span className="font-medium text-foreground">Ongoing:</span> security audits, load
                tests, backup drills before public launch.
              </li>
            </ol>
          </section>
        </main>

        <footer className="border-t border-border py-6 text-center text-xs text-muted-foreground">
          Kestrel — privacy policy, terms and vulnerability disclosure arrive with the public
          release.
        </footer>
      </div>
    </div>
  );
}
