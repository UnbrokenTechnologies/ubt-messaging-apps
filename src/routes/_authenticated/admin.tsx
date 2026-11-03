import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  adminGetOverview,
  adminListUsers,
  adminListReports,
  adminListAuditEvents,
  adminSuspendUser,
  adminReinstateUser,
  adminResolveReport,
  adminSetFeatureFlag,
  adminSetUploadPolicy,
  adminGrantRole,
  adminRevokeRole,
  type AdminRoleCode,
  type AdminUserRow,
  type AdminReportRow,
  type AdminAuditRow,
} from "@/lib/admin.functions";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LockKeyhole, UsersRound, FlagTriangleRight, Gauge, ScrollText, Search, ShieldBan, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/admin")({
  loader: () => adminGetOverview(),
  component: AdminPage,
  head: () => ({
    meta: [
      { title: "Admin console — Kestrel" },
      {
        name: "description",
        content: "Kestrel staff console: accounts, reports, policies and audit access, verified server-side.",
      },
      { property: "og:title", content: "Admin console — Kestrel" },
      {
        property: "og:description",
        content: "Kestrel staff console: accounts, reports, policies and audit access.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function formatBytes(bytes: number) {
  return `${Math.max(1, Math.round(bytes / (1024 * 1024)))} MB`;
}

function AdminPage() {
  const data = Route.useLoaderData();
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["admin"] });

  if (!data.isAdmin) {
    return (
      <div className="mx-auto max-w-2xl px-5 py-16 text-center">
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground">
          <LockKeyhole className="size-7" />
        </div>
        <h1 className="mt-5 font-display text-2xl font-semibold tracking-tight">Staff access only</h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-muted-foreground">
          The console verifies your role server-side on every load. If you should have access, a
          super admin can grant one of the five staff roles — super admin, security admin, support
          admin, moderator or auditor.
        </p>
      </div>
    );
  }

  const { stats, featureFlags, uploadPolicies } = data;

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-5 py-8">
      <div className="flex items-center gap-3">
        <div className="flex size-11 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground">
          <Gauge className="size-5" />
        </div>
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">Admin console</h1>
          <p className="text-sm text-muted-foreground">
            Every change is written to the immutable audit log. Message content is never accessible here.
          </p>
        </div>
      </div>

      <Tabs defaultValue="overview">
        <TabsList className="flex-wrap">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="users">Users</TabsTrigger>
          <TabsTrigger value="reports">Reports</TabsTrigger>
          <TabsTrigger value="policies">Policies</TabsTrigger>
          <TabsTrigger value="audit">Audit log</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-4 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide">
                  <UsersRound className="size-3.5" /> Accounts
                </CardDescription>
                <CardTitle className="font-display text-3xl">{stats.users}</CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                {stats.suspendedUsers} currently suspended
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide">
                  <FlagTriangleRight className="size-3.5" /> Abuse reports
                </CardDescription>
                <CardTitle className="font-display text-3xl">{stats.openReports}</CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                {stats.reviewingReports} in review — submitted evidence only, never message content
              </CardContent>
            </Card>
          </div>
          <Card>
            <CardHeader>
              <CardTitle className="font-display text-base">Feature flags</CardTitle>
              <CardDescription>
                End-to-end encryption stays off until an audited protocol implementation is
                integrated — the console cannot switch it on.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {featureFlags.map((f) => (
                <Badge key={f.key} variant={f.enabled ? "default" : "outline"}>
                  {f.key} {f.enabled ? "on" : "off"}
                </Badge>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="users" className="mt-4">
          <UsersTab onChanged={refresh} />
        </TabsContent>
        <TabsContent value="reports" className="mt-4">
          <ReportsTab onChanged={refresh} />
        </TabsContent>
        <TabsContent value="policies" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="font-display text-base">Media policy</CardTitle>
              <CardDescription>Server-enforced limits per file kind.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-hidden rounded-xl border border-border">
                <table className="w-full text-sm">
                  <thead className="bg-secondary text-xs uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th className="px-4 py-2 text-left font-medium">Kind</th>
                      <th className="px-4 py-2 text-left font-medium">Max size</th>
                      <th className="px-4 py-2 text-left font-medium">Daily limit</th>
                      <th className="px-4 py-2 text-left font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {uploadPolicies.map((p) => (
                      <PolicyRow key={p.media_kind} policy={p} onChanged={refresh} />
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="audit" className="mt-4">
          <AuditTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function PolicyRow({ policy, onChanged }: { policy: { media_kind: string; max_bytes: number; daily_limit: number; enabled: boolean }; onChanged: () => void }) {
  const [maxMb, setMaxMb] = useState(String(Math.round(policy.max_bytes / (1024 * 1024))));
  const [daily, setDaily] = useState(String(policy.daily_limit));
  const save = useMutation({
    mutationFn: (enabled: boolean) =>
      adminSetUploadPolicy({
        data: { mediaKind: policy.media_kind, maxBytes: Number(maxMb) * 1024 * 1024, dailyLimit: Number(daily), enabled },
      }),
    onSuccess: (res) => {
      if (res.ok) toast.success("Policy saved");
      else toast.error(res.error);
      onChanged();
    },
  });
  return (
    <tr className="border-t border-border">
      <td className="px-4 py-2.5 font-medium">{policy.media_kind}</td>
      <td className="px-4 py-2.5">
        <Input value={maxMb} onChange={(e) => setMaxMb(e.target.value)} className="h-8 w-20" aria-label={`Max size in MB for ${policy.media_kind}`} />
      </td>
      <td className="px-4 py-2.5">
        <Input value={daily} onChange={(e) => setDaily(e.target.value)} className="h-8 w-20" aria-label={`Daily limit for ${policy.media_kind}`} />
      </td>
      <td className="px-4 py-2.5">
        <div className="flex items-center gap-2">
          <Badge variant={policy.enabled ? "default" : "secondary"}>{policy.enabled ? "Enabled" : "Disabled"}</Badge>
          <Button size="sm" variant="outline" onClick={() => save.mutate(!policy.enabled)} disabled={save.isPending}>
            {policy.enabled ? "Disable" : "Enable"}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => save.mutate(policy.enabled)} disabled={save.isPending}>
            Save
          </Button>
        </div>
      </td>
    </tr>
  );
}

function UsersTab({ onChanged }: { onChanged: () => void }) {
  const [query, setQuery] = useState("");
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [roles, setRoles] = useState<AdminRoleCode[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [reason, setReason] = useState("");

  const runSearch = useMutation({
    mutationFn: async () => {
      const res = await adminListUsers({ data: { query } });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setUsers(res.users);
      setSelectedId(null);
      setRoles([]);
    },
  });

  const selectUser = async (id: string) => {
    setSelectedId(id);
    const res = await adminListUserRoles({ data: { userId: id } });
    setRoles(res.roles ?? []);
  };

  const suspend = useMutation({
    mutationFn: (input: { userId: string; suspend: boolean }) =>
      input.suspend
        ? adminSuspendUser({ data: { userId: input.userId, reason } })
        : adminReinstateUser({ data: { userId: input.userId } }),
    onSuccess: (res) => {
      if (res.ok) toast.success("Done");
      else toast.error(res.error);
      onChanged();
      runSearch.mutate();
    },
  });

  const grant = useMutation({
    mutationFn: (input: { userId: string; role: AdminRoleCode; revoke: boolean }) =>
      input.revoke ? adminRevokeRole({ data: { userId: input.userId, role: input.role } }) : adminGrantRole({ data: { userId: input.userId, role: input.role } }),
    onSuccess: (res) => {
      if (res.ok) toast.success("Role updated");
      else toast.error(res.error);
      onChanged();
      if (selectedId) selectUser(selectedId);
    },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-display text-base">Accounts</CardTitle>
        <CardDescription>Suspension revokes sessions and blocks new conversations. Every action is audited.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            runSearch.mutate();
          }}
        >
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by username or name" aria-label="Search accounts" />
          <Button type="submit" variant="outline">
            <Search className="size-4" /> Search
          </Button>
        </form>
        <ul className="space-y-2">
          {users.map((u) => (
            <li key={u.id} className="rounded-xl border border-border px-3 py-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button className="text-left" onClick={() => selectUser(u.id)}>
                  <p className="text-sm font-medium">{u.display_name ?? u.username ?? "Unnamed"}</p>
                  {u.username && <p className="text-xs text-muted-foreground">@{u.username}</p>}
                </button>
                <div className="flex flex-wrap items-center gap-2">
                  {u.suspended_at ? (
                    <>
                      <Badge variant="secondary">Suspended</Badge>
                      <Button size="sm" variant="outline" onClick={() => suspend.mutate({ userId: u.id, suspend: false })}>
                        <ShieldCheck className="size-3.5" /> Reinstate
                      </Button>
                    </>
                  ) : (
                    <>
                      <Badge variant="outline">Active</Badge>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={reason.trim().length < 3}
                        onClick={() => suspend.mutate({ userId: u.id, suspend: true })}
                      >
                        <ShieldBan className="size-3.5" /> Suspend
                      </Button>
                    </>
                  )}
                </div>
              </div>
              {selectedId === u.id && (
                <div className="mt-2 space-y-2 border-t border-border pt-2">
                  {!u.suspended_at && (
                    <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (recorded in audit log)" aria-label="Suspension reason" className="h-8" />
                  )}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs text-muted-foreground">Roles:</span>
                    {(["super_admin", "security_admin", "support_admin", "moderator", "auditor"] as AdminRoleCode[]).map((role) => {
                      const active = roles.includes(role);
                      return (
                        <button
                          key={role}
                          onClick={() => grant.mutate({ userId: u.id, role, revoke: active })}
                          className={`rounded-lg border px-2 py-0.5 text-xs ${active ? "border-primary bg-primary/10 font-medium" : "border-border text-muted-foreground"}`}
                        >
                          {role}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

function ReportsTab({ onChanged }: { onChanged: () => void }) {
  const [reports, setReports] = useState<AdminReportRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [notes, setNotes] = useState<Record<string, string>>({});

  const load = async () => {
    const res = await adminListReports({ data: {} });
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    setReports(res.reports);
    setLoaded(true);
  };

  const resolve = useMutation({
    mutationFn: (input: { reportId: string; outcome: "resolved" | "dismissed"; suspend: boolean }) =>
      adminResolveReport({ data: { reportId: input.reportId, outcome: input.outcome, suspend: input.suspend, note: notes[input.reportId] ?? "" } }),
    onSuccess: (res) => {
      if (res.ok) toast.success("Report closed");
      else toast.error(res.error);
      onChanged();
      load();
    },
  });

  if (!loaded) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="font-display text-base">Abuse reports</CardTitle>
          <CardDescription>Review voluntarily submitted reports. Message content is never accessible.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button onClick={load}>Load reports</Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-display text-base">Abuse reports</CardTitle>
        <CardDescription>Review voluntarily submitted reports. Message content is never accessible.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        {reports.length === 0 && <p className="text-sm text-muted-foreground">No reports.</p>}
        {reports.map((r) => (
          <div key={r.id} className="space-y-2 rounded-xl border border-border px-3 py-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-medium">{r.reason}</p>
                <p className="text-xs text-muted-foreground">
                  {r.reporterName ?? "Unknown"} reported {r.reportedName ?? "an account"} ·{" "}
                  {new Date(r.created_at).toLocaleString()}
                </p>
              </div>
              <Badge variant={r.state === "open" ? "default" : "secondary"}>{r.state}</Badge>
            </div>
            {(r.state === "open" || r.state === "reviewing") && (
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  value={notes[r.id] ?? ""}
                  onChange={(e) => setNotes((prev) => ({ ...prev, [r.id]: e.target.value }))}
                  placeholder="Action note"
                  aria-label="Action note"
                  className="h-8 max-w-xs"
                />
                <Button size="sm" onClick={() => resolve.mutate({ reportId: r.id, outcome: "resolved", suspend: true })}>
                  Suspend & resolve
                </Button>
                <Button size="sm" variant="outline" onClick={() => resolve.mutate({ reportId: r.id, outcome: "resolved", suspend: false })}>
                  Resolve
                </Button>
                <Button size="sm" variant="ghost" onClick={() => resolve.mutate({ reportId: r.id, outcome: "dismissed", suspend: false })}>
                  Dismiss
                </Button>
              </div>
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function AuditTab() {
  const [events, setEvents] = useState<AdminAuditRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    const res = await adminListAuditEvents();
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setError(null);
    setEvents(res.events);
    setLoaded(true);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-display text-base flex items-center gap-2">
          <ScrollText className="size-4" /> Audit log
        </CardTitle>
        <CardDescription>Immutable record of staff actions. Restricted to auditor, security and super admin roles.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        {!loaded && <Button onClick={load}>Load audit events</Button>}
        {error && <p className="text-sm text-destructive">{error}</p>}
        {loaded && events.length === 0 && <p className="text-sm text-muted-foreground">No events recorded yet.</p>}
        {events.map((e) => (
          <div key={e.id} className="rounded-xl border border-border px-3 py-2 text-sm">
            <p className="font-medium">{e.action}</p>
            <p className="text-xs text-muted-foreground">
              {new Date(e.created_at).toLocaleString()} · {e.target_type ?? "—"} {e.target_id ? `· ${e.target_id.slice(0, 8)}…` : ""}
            </p>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

// Imported lazily to keep the users tab lean.
import { adminListUserRoles } from "@/lib/admin.functions";
