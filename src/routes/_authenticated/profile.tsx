import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { getMyProfile, updateMyProfile, updateMyPreferences } from "@/server/profile.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { toast } from "sonner";
import { Loader2, UserRound } from "lucide-react";

export const Route = createFileRoute("/_authenticated/profile")({
  loader: () => getMyProfile(),
  component: ProfilePage,
  head: () => ({
    meta: [
      { title: "Profile & privacy — Kestrel" },
      { name: "description", content: "Manage your Kestrel profile and privacy preferences." },
      { property: "og:title", content: "Profile & privacy — Kestrel" },
      { property: "og:description", content: "Manage your Kestrel profile and privacy preferences." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function ProfilePage() {
  const router = useRouter();
  const data = Route.useLoaderData();
  const profile = data.profile;
  const prefs = data.preferences;

  const [username, setUsername] = useState(profile?.username ?? "");
  const [displayName, setDisplayName] = useState(profile?.display_name ?? "");
  const [bio, setBio] = useState(profile?.bio ?? "");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setUsername(profile?.username ?? "");
    setDisplayName(profile?.display_name ?? "");
    setBio(profile?.bio ?? "");
  }, [profile]);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const result = await updateMyProfile({ data: { username, displayName, bio } });
    setSaving(false);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success("Profile saved");
    router.invalidate();
  };

  const setPref = async (patch: Parameters<typeof updateMyPreferences>[0]["data"]) => {
    const result = await updateMyPreferences({ data: patch });
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    router.invalidate();
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-5 py-8">
      <div className="flex items-center gap-3">
        <div className="flex size-11 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground">
          <UserRound className="size-5" />
        </div>
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">Profile & privacy</h1>
          <p className="text-sm text-muted-foreground">
            {profile?.username ? `@${profile.username}` : "Choose a username to finish onboarding"}
          </p>
        </div>
      </div>

      <Card>
        <form onSubmit={saveProfile}>
          <CardHeader>
            <CardTitle className="font-display text-base">Your details</CardTitle>
            <CardDescription>
              This is public metadata. It never includes message content — the server can't read it.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="username">Username</Label>
              <Input
                id="username"
                placeholder="e.g. muktesh_p"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="off"
              />
              <p className="text-xs text-muted-foreground">3–24 characters: a–z, 0–9, underscores.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="displayName">Display name</Label>
              <Input
                id="displayName"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                autoComplete="name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="bio">Bio</Label>
              <Textarea id="bio" rows={3} value={bio} onChange={(e) => setBio(e.target.value)} />
            </div>
            <Button type="submit" disabled={saving}>
              {saving ? <Loader2 className="size-4 animate-spin" /> : "Save profile"}
            </Button>
          </CardContent>
        </form>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="font-display text-base">Privacy</CardTitle>
          <CardDescription>
            Defaults follow the spec: read receipts and story receipts on, last seen visible to
            contacts only.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium">Send read receipts</p>
              <p className="text-xs text-muted-foreground">
                Others see when you've read their messages.
              </p>
            </div>
            <Switch
              checked={prefs?.read_receipts_enabled ?? true}
              onCheckedChange={(v) => setPref({ readReceipts: v })}
            />
          </div>
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium">Story view receipts</p>
              <p className="text-xs text-muted-foreground">
                Show viewers of your stories who saw them.
              </p>
            </div>
            <Switch
              checked={prefs?.story_receipts_enabled ?? true}
              onCheckedChange={(v) => setPref({ storyReceipts: v })}
            />
          </div>
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium">Last seen visibility</p>
              <p className="text-xs text-muted-foreground">Who can see when you were last active.</p>
            </div>
            <Select
              value={prefs?.last_seen_visibility ?? "contacts"}
              onValueChange={(v) => setPref({ lastSeenVisibility: v as "everyone" | "contacts" | "nobody" })}
            >
              <SelectTrigger className="w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="everyone">Everyone</SelectItem>
                <SelectItem value="contacts">Contacts</SelectItem>
                <SelectItem value="nobody">Nobody</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium">Default story audience</p>
              <p className="text-xs text-muted-foreground">Applied to new stories.</p>
            </div>
            <Select
              value={prefs?.default_story_audience ?? "all_contacts"}
              onValueChange={(v) =>
                setPref({ defaultStoryAudience: v as "all_contacts" | "except" | "only" })
              }
            >
              <SelectTrigger className="w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all_contacts">All contacts</SelectItem>
                <SelectItem value="except">All except…</SelectItem>
                <SelectItem value="only">Only share with…</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
