import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { UserPlus, MessageCircle, Ban, Check, X, UsersRound, Link2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useNavigate } from "@tanstack/react-router";
import {
  searchUsers,
  listContacts,
  listChatRequests,
  listBlocked,
  sendChatRequest,
  respondChatRequest,
  removeContact,
  blockUser,
  unblockUser,
  type PublicProfile,
} from "@/lib/contacts.functions";
import { createDirectConversation, createGroup, joinGroupByInvite } from "@/lib/conversations.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";

export const Route = createFileRoute("/_authenticated/contacts")({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData({ queryKey: ["contacts"], queryFn: () => listContacts() }),
      context.queryClient.ensureQueryData({ queryKey: ["requests"], queryFn: () => listChatRequests() }),
      context.queryClient.ensureQueryData({ queryKey: ["blocked"], queryFn: () => listBlocked() }),
    ]),
  component: ContactsPage,
  head: () => ({
    meta: [
      { title: "Contacts — Kestrel" },
      { name: "description", content: "Find people, manage requests, contacts and blocked accounts on Kestrel." },
      { property: "og:title", content: "Contacts — Kestrel" },
      { property: "og:description", content: "Find people and manage your contacts." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function ContactsPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<PublicProfile[]>([]);
  const [groupName, setGroupName] = useState("");
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const [inviteToken, setInviteToken] = useState("");

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["contacts"] });
    queryClient.invalidateQueries({ queryKey: ["requests"] });
    queryClient.invalidateQueries({ queryKey: ["blocked"] });
    queryClient.invalidateQueries({ queryKey: ["conversations"] });
  };

  const contacts = Route.useLoaderData()[0] as Awaited<ReturnType<typeof listContacts>>;
  const requests = Route.useLoaderData()[1] as Awaited<ReturnType<typeof listChatRequests>>;
  const blocked = Route.useLoaderData()[2] as Awaited<ReturnType<typeof listBlocked>>;

  const openDirect = useMutation({
    mutationFn: (otherUserId: string) => createDirectConversation({ data: { otherUserId } }),
    onSuccess: async (res) => {
      if (res.ok) {
        refresh();
        navigate({ to: "/inbox/$conversationId", params: { conversationId: res.conversationId } });
      } else if (res.needsRequest) {
        toast.info("Send a contact request first — chats open once they accept.");
      } else if (res.error) {
        toast.error(res.error);
      }
    },
  });

  const requestMutation = useMutation({
    mutationFn: (recipientId: string) => sendChatRequest({ data: { recipientId } }),
    onSuccess: (res) => {
      if (res.ok) toast.success("Request sent");
      else toast.error(res.error);
      refresh();
    },
  });

  const respondMutation = useMutation({
    mutationFn: (input: { requestId: string; accept: boolean }) => respondChatRequest({ data: input }),
    onSuccess: (res) => {
      if (res.ok) toast.success("Done");
      else toast.error(res.error);
      refresh();
    },
  });

  const contactAction = useMutation({
    mutationFn: async (input: { kind: "remove" | "block" | "unblock"; userId: string }) => {
      if (input.kind === "remove") return removeContact({ data: { contactUserId: input.userId } });
      if (input.kind === "block") return blockUser({ data: { userId: input.userId } });
      return unblockUser({ data: { userId: input.userId } });
    },
    onSuccess: (res) => {
      if (!res.ok) toast.error(res.error);
      refresh();
    },
  });

  const runSearch = async () => {
    const res = await searchUsers({ data: { query: search } });
    setResults(res);
  };

  const createGroupMutation = useMutation({
    mutationFn: () => createGroup({ data: { title: groupName, memberIds: selectedMembers } }),
    onSuccess: (res) => {
      if (res.ok) {
        toast.success("Group created");
        setGroupName("");
        setSelectedMembers([]);
        refresh();
        navigate({ to: "/inbox/$conversationId", params: { conversationId: res.conversationId } });
      } else toast.error(res.error);
    },
  });

  const joinMutation = useMutation({
    mutationFn: () => joinGroupByInvite({ data: { token: inviteToken.trim() } }),
    onSuccess: (res) => {
      if (res.ok) {
        toast.success("Joined the group");
        setInviteToken("");
        refresh();
        navigate({ to: "/inbox/$conversationId", params: { conversationId: res.conversationId } });
      } else toast.error(res.error);
    },
  });

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-5 py-8">
      <h1 className="font-display text-2xl font-semibold tracking-tight">People</h1>

      <Card>
        <CardHeader>
          <CardTitle className="font-display text-base">Find someone</CardTitle>
          <CardDescription>Search by username or display name, then ask to connect.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              runSearch();
            }}
          >
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="username or name" aria-label="Search people" />
            <Button type="submit" variant="outline">
              <UserPlus className="size-4" /> Search
            </Button>
          </form>
          <ul className="space-y-2">
            {results.map((r) => (
              <li key={r.id} className="flex items-center justify-between rounded-xl border border-border px-3 py-2">
                <div>
                  <p className="text-sm font-medium">{r.display_name ?? r.username ?? "Unnamed"}</p>
                  {r.username && <p className="text-xs text-muted-foreground">@{r.username}</p>}
                </div>
                <div className="flex gap-1">
                  <Button size="sm" variant="outline" onClick={() => requestMutation.mutate(r.id)}>
                    Ask to connect
                  </Button>
                  <Button size="sm" variant="ghost" aria-label="Try to open chat" onClick={() => openDirect.mutate(r.id)}>
                    <MessageCircle className="size-4" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="font-display text-base">Requests</CardTitle>
          <CardDescription>Chats open only after both people connect.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {requests.incoming.length === 0 && requests.outgoing.length === 0 && (
            <p className="text-sm text-muted-foreground">No pending requests.</p>
          )}
          {requests.incoming.map((r) => (
            <div key={r.id} className="flex items-center justify-between rounded-xl border border-border px-3 py-2">
              <span className="text-sm">{r.requesterName ?? "Someone"} wants to connect</span>
              <div className="flex gap-1">
                <Button size="sm" onClick={() => respondMutation.mutate({ requestId: r.id, accept: true })} aria-label="Accept request">
                  <Check className="size-4" /> Accept
                </Button>
                <Button size="sm" variant="outline" onClick={() => respondMutation.mutate({ requestId: r.id, accept: false })} aria-label="Decline request">
                  <X className="size-4" /> Decline
                </Button>
              </div>
            </div>
          ))}
          {requests.outgoing.map((r) => (
            <p key={r.id} className="rounded-xl border border-border px-3 py-2 text-sm text-muted-foreground">
              Waiting for {r.recipientName ?? "them"} to accept…
            </p>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <div className="space-y-1.5">
            <CardTitle className="font-display text-base">Your contacts</CardTitle>
            <CardDescription>Connected people.</CardDescription>
          </div>
          <Dialog>
            <DialogTrigger asChild>
              <Button size="sm" variant="outline">
                <UsersRound className="size-4" /> New group
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create a group</DialogTitle>
              </DialogHeader>
              <div className="space-y-3">
                <div className="space-y-1">
                  <Label htmlFor="group-name">Group name</Label>
                  <Input id="group-name" value={groupName} onChange={(e) => setGroupName(e.target.value)} maxLength={80} />
                </div>
                <div className="space-y-1">
                  <Label>Add members</Label>
                  <div className="max-h-40 space-y-1 overflow-y-auto">
                    {contacts.map((c) => (
                      <label key={c.contactUserId} className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm">
                        <input
                          type="checkbox"
                          checked={selectedMembers.includes(c.contactUserId)}
                          onChange={(e) =>
                            setSelectedMembers((prev) =>
                              e.target.checked ? [...prev, c.contactUserId] : prev.filter((id) => id !== c.contactUserId),
                            )
                          }
                        />
                        {c.displayName ?? c.username ?? "Unnamed"}
                      </label>
                    ))}
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button onClick={() => createGroupMutation.mutate()} disabled={groupName.trim().length === 0 || createGroupMutation.isPending}>
                  Create group
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </CardHeader>
        <CardContent className="space-y-2">
          {contacts.length === 0 && <p className="text-sm text-muted-foreground">No contacts yet.</p>}
          {contacts.map((c) => (
            <div key={c.contactUserId} className="flex items-center justify-between rounded-xl border border-border px-3 py-2">
              <span className="text-sm">{c.displayName ?? c.username ?? "Unnamed"}</span>
              <div className="flex gap-1">
                <Button size="sm" onClick={() => openDirect.mutate(c.contactUserId)} aria-label={`Chat with ${c.displayName ?? c.username}`}>
                  <MessageCircle className="size-4" /> Chat
                </Button>
                <Button size="sm" variant="ghost" aria-label="Remove contact" onClick={() => contactAction.mutate({ kind: "remove", userId: c.contactUserId })}>
                  <Trash2 className="size-4" />
                </Button>
                <Button size="sm" variant="ghost" aria-label="Block user" onClick={() => contactAction.mutate({ kind: "block", userId: c.contactUserId })}>
                  <Ban className="size-4" />
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="font-display text-base">Join a group with an invite</CardTitle>
          <CardDescription>Paste an invite code someone shared with you.</CardDescription>
        </CardHeader>
        <CardContent className="flex gap-2">
          <Input value={inviteToken} onChange={(e) => setInviteToken(e.target.value)} placeholder="Invite code" aria-label="Invite code" />
          <Button variant="outline" onClick={() => joinMutation.mutate()} disabled={inviteToken.trim().length === 0}>
            <Link2 className="size-4" /> Join
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="font-display text-base">Blocked</CardTitle>
          <CardDescription>Blocked people cannot start chats with you.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {blocked.length === 0 && <p className="text-sm text-muted-foreground">Nobody is blocked.</p>}
          {blocked.map((b) => (
            <div key={b.userId} className="flex items-center justify-between rounded-xl border border-border px-3 py-2">
              <span className="text-sm">{b.displayName ?? b.username ?? "Unnamed"}</span>
              <Button size="sm" variant="outline" onClick={() => contactAction.mutate({ kind: "unblock", userId: b.userId })}>
                Unblock
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
