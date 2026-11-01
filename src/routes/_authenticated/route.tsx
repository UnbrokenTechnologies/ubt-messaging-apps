import { createFileRoute, Outlet, useNavigate } from "@tanstack/react-router";
import { redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { ShieldCheck, MessageCircle, UserRound, Gauge, LogOut } from "lucide-react";
import { cn } from "@/lib/utils";

// Authenticated subtree: client-only gate (session lives in localStorage, so SSR
// must not render this shell), redirects signed-out visitors to /auth.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw redirect({ to: "/auth" });
  },
  component: AppShell,
});

const navItems = [
  { to: "/inbox", label: "Inbox", icon: MessageCircle },
  { to: "/profile", label: "Profile", icon: UserRound },
  { to: "/admin", label: "Admin", icon: Gauge },
];

function AppShell() {
  const navigate = useNavigate();

  const signOut = async () => {
    await supabase.auth.signOut();
    navigate({ to: "/auth" });
  };

  return (
    <div className="flex h-dvh overflow-hidden bg-background text-foreground">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground md:flex">
        <div className="flex items-center gap-2.5 px-5 py-5">
          <div className="flex size-9 items-center justify-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground">
            <ShieldCheck className="size-5" />
          </div>
          <span className="font-display text-lg font-semibold tracking-tight">Kestrel</span>
        </div>
        <nav className="flex-1 space-y-1 px-3">
          {navItems.map(({ to, label, icon: Icon }) => (
            <a
              key={to}
              href={to}
              className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            >
              <Icon className="size-4" />
              {label}
            </a>
          ))}
          <div className="rounded-lg px-3 py-2.5 text-sm text-sidebar-foreground/50">
            Stories — Phase 4
          </div>
        </nav>
        <div className="border-t border-sidebar-border p-3">
          <button
            onClick={signOut}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          >
            <LogOut className="size-4" />
            Sign out
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile top bar */}
        <div className="flex items-center justify-between border-b border-border bg-sidebar px-4 py-3 text-sidebar-foreground md:hidden">
          <div className="flex items-center gap-2">
            <ShieldCheck className="size-5" />
            <span className="font-display font-semibold tracking-tight">Kestrel</span>
          </div>
          <button onClick={signOut} aria-label="Sign out" className="p-2">
            <LogOut className="size-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <Outlet />
        </div>

        {/* Mobile bottom nav */}
        <nav className="grid grid-cols-3 border-t border-border bg-sidebar text-sidebar-foreground md:hidden">
          {navItems.map(({ to, label, icon: Icon }) => (
            <a
              key={to}
              href={to}
              className={cn(
                "flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium transition-colors hover:bg-sidebar-accent",
              )}
            >
              <Icon className="size-5" />
              {label}
            </a>
          ))}
        </nav>
      </div>
    </div>
  );
}
