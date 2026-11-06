import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient, queryOptions } from "@tanstack/react-query";
import { Camera, Clock3, Eye, Globe2, Loader2, Trash2, UserX, UserCheck } from "lucide-react";
import { toast } from "sonner";
import {
  publishStory,
  listStories,
  viewStory,
  deleteStory,
  STORY_DURATIONS,
  type StoryCard,
} from "@/lib/stories.functions";
import { listContacts } from "@/lib/contacts.functions";
import { uploadMediaFile } from "@/lib/media-client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const storiesQuery = queryOptions({ queryKey: ["stories"], queryFn: () => listStories() });
const contactsQuery = queryOptions({ queryKey: ["contacts"], queryFn: () => listContacts() });

export const Route = createFileRoute("/_authenticated/stories")({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(storiesQuery),
      context.queryClient.ensureQueryData(contactsQuery),
    ]),
  component: StoriesPage,
  head: () => ({
    meta: [
      { title: "Stories — Kestrel" },
      { name: "description", content: "Share 24-hour status stories with the audience you choose." },
      { property: "og:title", content: "Stories — Kestrel" },
      { property: "og:description", content: "Share 24-hour stories with a chosen audience." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function StoryViewer({ cards, startIndex, onClose }: { cards: StoryCard[]; startIndex: number; onClose: () => void }) {
  const [index, setIndex] = useState(startIndex);
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const story = cards[index]!;
  const seconds = story.kind === "video" ? (story.durationLimitSeconds ?? 10) : 5;

  useEffect(() => {
    let alive = true;
    setMediaUrl(null);
    if (!story.mine) viewStory({ data: { storyId: story.id } });
    if (story.mediaObjectId) {
      import("@/lib/media.functions").then(({ getMediaAccess }) =>
        getMediaAccess({ data: { mediaObjectId: story.mediaObjectId! } }).then((res) => {
          if (alive && res.ok) setMediaUrl(res.url);
        }),
      );
    }
    return () => {
      alive = false;
    };
  }, [story]);

  useEffect(() => {
    const t = setTimeout(() => {
      if (index + 1 < cards.length) setIndex(index + 1);
      else onClose();
    }, seconds * 1000);
    return () => clearTimeout(t);
  }, [index, seconds, cards.length, onClose]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black/90 text-white">
      <div className="flex items-center justify-between px-4 py-3">
        <span className="text-sm font-medium">{story.mine ? "Your story" : (story.ownerName ?? "Story")}</span>
        <div className="flex items-center gap-3 text-xs text-white/80">
          <span>{story.kind === "video" ? `${story.durationLimitSeconds}s video` : story.kind}</span>
          <button onClick={onClose} aria-label="Close story" className="rounded-full bg-white/10 px-3 py-1">
            Close
          </button>
        </div>
      </div>
      <div className="flex flex-1 items-center justify-center px-6" onClick={() => (index + 1 < cards.length ? setIndex(index + 1) : onClose())}>
        <div className="max-h-[70vh] max-w-xl text-center">
          {story.kind !== "text" && !mediaUrl && <Loader2 className="mx-auto size-8 animate-spin" />}
          {mediaUrl && (story.kind === "photo" ? <img src={mediaUrl} alt="Story" className="mx-auto max-h-[70vh] rounded-xl" /> : <video src={mediaUrl} autoPlay muted playsInline className="mx-auto max-h-[70vh] rounded-xl" />)}
          {story.caption && <p className="mt-4 whitespace-pre-wrap text-lg">{story.caption}</p>}
          {story.kind === "text" && !story.caption && <p className="text-lg opacity-70">(empty story)</p>}
        </div>
      </div>
      {story.mine && (
        <p className="flex items-center justify-center gap-2 pb-6 text-xs text-white/80">
          <Eye className="size-3.5" /> {story.viewerCount} view{story.viewerCount === 1 ? "" : "s"}
        </p>
      )}
    </div>
  );
}

function StoriesPage() {
  const queryClient = useQueryClient();
  const [caption, setCaption] = useState("");
  const [audienceMode, setAudienceMode] = useState<"all_contacts" | "except" | "only">("all_contacts");
  const [selectedContacts, setSelectedContacts] = useState<string[]>([]);
  const [duration, setDuration] = useState<number>(10);
  const [busy, setBusy] = useState(false);
  const [viewing, setViewing] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [pendingFile, setPendingFile] = useState<{ file: File; kind: "photo" | "video" } | null>(null);

  const stories = Route.useLoaderData()[0] as StoryCard[];
  const contacts = Route.useLoaderData()[1] as Awaited<ReturnType<typeof listContacts>>;

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["stories"] });

  const publish = useMutation({
    mutationFn: (mediaObjectId?: string) => publishStory({ data: {
      kind: pendingFile?.kind ?? "text",
      caption,
      ...(mediaObjectId ? { mediaObjectId } : {}),
      ...(pendingFile?.kind === "video" ? { durationLimitSeconds: duration } : {}),
      audienceMode,
      ...(audienceMode === "except" ? { hiddenFrom: selectedContacts } : {}),
      ...(audienceMode === "only" ? { visibleTo: selectedContacts } : {}),
    } }),
    onSuccess: async (res) => {
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setCaption("");
      setPendingFile(null);
      refresh();
      toast.success("Story posted — visible for 24 hours");
    },
  });

  // Media is uploaded first (reserved + finalized), then the story row is published.
  const publishWithMedia = async () => {
    let mediaId: string | undefined;
    if (pendingFile) {
      setBusy(true);
      const res = await uploadMediaFile(pendingFile.file, pendingFile.kind === "video" ? "video" : "image", pendingFile.kind === "video" ? { durationMs: duration * 1000 } : {});
      setBusy(false);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      mediaId = res.mediaObjectId;
    }
    publish.mutate(mediaId);
  };

  const deleteMutation = useMutation({
    mutationFn: (storyId: string) => deleteStory({ data: { storyId } }),
    onSuccess: (res) => {
      if (!res.ok) toast.error(res.error);
      refresh();
    },
  });

  const mine = stories.filter((s) => s.mine);
  const others = stories.filter((s) => !s.mine);

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-5 py-8">
      <h1 className="font-display text-2xl font-semibold tracking-tight">Status & stories</h1>
      <p className="text-sm text-muted-foreground">
        Stories vanish after 24 hours. Videos can run 10, 20 or 30 seconds — the limit is checked
        before publishing.
      </p>

      <Card>
        <CardHeader>
          <CardTitle className="font-display text-base">New story</CardTitle>
          <CardDescription>Text, photo or short video.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1">
            <Label htmlFor="story-caption">Caption / text</Label>
            <Textarea id="story-caption" value={caption} onChange={(e) => setCaption(e.target.value)} rows={2} maxLength={500} placeholder="What's happening?" />
          </div>

          <input
            ref={fileRef}
            type="file"
            accept="image/*,video/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              if (file.type.startsWith("video/")) {
                // Client-side pre-check; the server enforces the 10/20/30 limit at publish.
                setPendingFile({ file, kind: "video" });
              } else {
                setPendingFile({ file, kind: "photo" });
              }
            }}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
              <Camera className="size-4" /> {pendingFile ? "Change photo/video" : "Add photo/video"}
            </Button>
            {pendingFile?.kind === "video" && (
              <div className="flex items-center gap-1.5">
                <Clock3 className="size-4 text-muted-foreground" />
                {STORY_DURATIONS.map((d) => (
                  <button
                    key={d}
                    onClick={() => setDuration(d)}
                    className={`rounded-lg border px-2 py-1 text-xs ${duration === d ? "border-primary bg-primary/10 font-medium" : "border-border"}`}
                  >
                    {d}s
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>Audience</Label>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setAudienceMode("all_contacts")}
                className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs ${audienceMode === "all_contacts" ? "border-primary bg-primary/10 font-medium" : "border-border"}`}
              >
                <Globe2 className="size-3.5" /> All contacts
              </button>
              <button
                onClick={() => setAudienceMode("except")}
                className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs ${audienceMode === "except" ? "border-primary bg-primary/10 font-medium" : "border-border"}`}
              >
                <UserX className="size-3.5" /> All except…
              </button>
              <button
                onClick={() => setAudienceMode("only")}
                className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs ${audienceMode === "only" ? "border-primary bg-primary/10 font-medium" : "border-border"}`}
              >
                <UserCheck className="size-3.5" /> Only share with…
              </button>
            </div>
            {audienceMode !== "all_contacts" && (
              <div className="max-h-32 space-y-1 overflow-y-auto rounded-xl border border-border p-2">
                {contacts.length === 0 && <p className="text-xs text-muted-foreground">No contacts yet.</p>}
                {contacts.map((c) => (
                  <label key={c.contactUserId} className="flex items-center gap-2 rounded-lg px-2 py-1 text-sm">
                    <input
                      type="checkbox"
                      checked={selectedContacts.includes(c.contactUserId)}
                      onChange={(e) =>
                        setSelectedContacts((prev) =>
                          e.target.checked ? [...prev, c.contactUserId] : prev.filter((id) => id !== c.contactUserId),
                        )
                      }
                    />
                    {c.displayName ?? c.username ?? "Unnamed"}
                  </label>
                ))}
              </div>
            )}
          </div>

          <Button onClick={publishWithMedia} disabled={busy || publish.isPending}>
            {busy || publish.isPending ? <Loader2 className="size-4 animate-spin" /> : "Publish story"}
          </Button>
        </CardContent>
      </Card>

      {mine.length > 0 && (
        <section>
          <h2 className="mb-2 font-display text-sm font-semibold uppercase tracking-wide text-muted-foreground">Your stories</h2>
          <ul className="space-y-2">
            {mine.map((s) => (
              <li key={s.id} className="flex items-center justify-between rounded-xl border border-border px-3 py-2">
                <button className="text-left text-sm hover:underline" onClick={() => setViewing(stories.indexOf(s))}>
                  {s.kind} · {(s.caption ?? "").slice(0, 40) || "(no caption)"} ·{" "}
                  <span className="text-muted-foreground">expires {new Date(s.expiresAt).toLocaleTimeString()}</span>
                </button>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Eye className="size-3.5" /> {s.viewerCount}
                  <Button size="sm" variant="ghost" aria-label="Delete story" onClick={() => deleteMutation.mutate(s.id)}>
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {others.length > 0 && (
        <section>
          <h2 className="mb-2 font-display text-sm font-semibold uppercase tracking-wide text-muted-foreground">Recent</h2>
          <ul className="space-y-2">
            {others.map((s) => (
              <li key={s.id} className="flex items-center justify-between rounded-xl border border-border px-3 py-2">
                <button className="text-left text-sm hover:underline" onClick={() => setViewing(stories.indexOf(s))}>
                  <span className="font-medium">{s.ownerName ?? "Someone"}</span> · {s.kind} ·{" "}
                  {(s.caption ?? "").slice(0, 30)}
                </button>
                <span className="text-xs text-muted-foreground">{new Date(s.createdAt).toLocaleDateString()}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {mine.length === 0 && others.length === 0 && (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            No stories right now. Post the first one above.
          </CardContent>
        </Card>
      )}

      {viewing !== null && stories[viewing] && (
        <StoryViewer cards={stories} startIndex={viewing} onClose={() => setViewing(null)} />
      )}
    </div>
  );
}
