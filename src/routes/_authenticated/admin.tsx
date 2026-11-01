import { createFileRoute } from "@tanstack/react-router";
import { adminGetOverview } from "@/server/admin.functions";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { LockKeyhole, UsersRound, FlagTriangleRight, Gauge } from "lucide-react";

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
  if (bytes >= 104857600) return `${bytes / 1048576} MB`;
  return `${bytes / 1048576} MB`;
}

function AdminPage() {
  const data = Route.useLoaderData();

  if (!data.isAdmin) {
    return (
      <div className="mx-auto max-w-2xl px-5 py-16 text-center">
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground">
          <LockKeyhole className="size-7" />
        </div>
        <h1 className="mt-5 font-display text-2xl font-semibold tracking-tight">
          Staff access only
        </h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-muted-foreground">
          The console verifies your role server-side on every load. If you should have access, an
          existing admin can grant one of the five staff roles — super admin, security admin,
          support admin, moderator or auditor.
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
            Read-only overview — policy editing and audit logs arrive in Phase 5 through audited
            server-only endpoints.
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide">
              <UsersRound className="size-3.5" /> Accounts
            </CardDescription>
            <CardTitle className="font-display text-3xl">{stats.users}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">Registered users</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide">
              <FlagTriangleRight className="size-3.5" /> Open abuse reports
            </CardDescription>
            <CardTitle className="font-display text-3xl">{stats.openReports}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Submitted evidence only — never message content
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="font-display text-base">Media policy</CardTitle>
          <CardDescription>
            Defaults from the spec; configurable per role in Phase 5.
          </CardDescription>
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
                  <tr key={p.media_kind} className="border-t border-border">
                    <td className="px-4 py-2.5 font-medium">{p.media_kind}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">{formatBytes(p.max_bytes)}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">{p.daily_limit}/day</td>
                    <td className="px-4 py-2.5">
                      <Badge variant={p.enabled ? "default" : "secondary"}>
                        {p.enabled ? "Enabled" : "Disabled"}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="font-display text-base">Feature flags</CardTitle>
          <CardDescription>
            End-to-end encryption stays off until an audited protocol implementation is integrated.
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
    </div>
  );
}
