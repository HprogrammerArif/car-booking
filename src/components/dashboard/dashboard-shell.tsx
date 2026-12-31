"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useRef } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, LifeBuoy, LogOut } from "lucide-react";
import { EASE } from "@/components/landing/reveal";
import { MotionProvider } from "@/components/landing/motion-provider";
import { AccountMenu } from "@/components/layout/account-menu";
import { Logo } from "@/components/layout/logo";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { logout } from "@/lib/auth/actions";
import type { SessionUser } from "@/lib/auth/roles";
import type { DashboardConfig } from "@/lib/dashboards/types";
import { cn } from "@/lib/utils";
import { BottomNav } from "./bottom-nav";
import { InstallApp } from "./install-app";
import { ICONS } from "./icons";
import { PanelView } from "./panel-view";
import { WorkspaceView } from "./workspace-view";
import { AdminBookings } from "./admin-bookings";
import { ConfirmEmail } from "./confirm-email";


const railItem = "relative flex h-10 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50";

function Rail({ nav, view, onSelect, layoutId }: { nav: DashboardConfig["nav"]; view: string; onSelect: (id: string) => void; layoutId: string }) {
  return (
    <div className="flex h-full min-h-0 flex-col gap-3 p-3">
      <nav aria-label="Dashboard" className="-mx-1 min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain px-1 [scrollbar-width:thin]">
        {nav.map((n) => {
          const Icon = ICONS[n.icon];
          const on = view === n.id;
          return (
            <motion.button
              key={n.id} type="button" aria-current={on ? "page" : undefined} onClick={() => onSelect(n.id)}
              className={cn(railItem, on ? "text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground")}
            >
              {on && <motion.span layoutId={layoutId} className="absolute inset-0 rounded-xl bg-primary" transition={{ type: "spring", stiffness: 480, damping: 36 }} />}
              <Icon aria-hidden className="relative size-[18px]" />
              <span className="relative truncate">{n.label}</span>
            </motion.button>
          );
        })}
      </nav>
      <div className="shrink-0 space-y-1 border-t pt-3">
        <Link href="/help" className={cn(railItem, "text-muted-foreground hover:bg-muted hover:text-foreground")}><LifeBuoy aria-hidden className="size-[18px]" />Support</Link>
        <Link href="/" className={cn(railItem, "text-muted-foreground hover:bg-muted hover:text-foreground")}><ArrowLeft aria-hidden className="size-[18px]" />Back to site</Link>
        <form action={logout}>
          <button type="submit" className={cn(railItem, "text-muted-foreground hover:bg-muted hover:text-foreground")}><LogOut aria-hidden className="size-[18px]" />Log out</button>
        </form>
      </div>
    </div>
  );
}

type Nav = DashboardConfig["nav"];

/**
 * The dashboard's header, side rail (desktop) or bottom bar (phones and tablets), and main area.
 * It stays still between pages (no entrance animation), so moving from a list to a record and
 * back only changes the main area. `user` is null while a page loads (see DashboardLoading).
 */
export function DashboardFrame({ user, nav, view, onSelect, children }: {
  user: SessionUser | null; nav: Nav; view: string; onSelect: (id: string) => void; children: React.ReactNode;
}) {
  const main = useRef<HTMLElement>(null);
  // Views reached by a button (e.g. Add vehicle) stay out of the menu and light up their parent.
  const shown = nav.filter((n) => !n.hidden);
  const lit = nav.find((n) => n.id === view)?.parent ?? view;
  const select = (id: string) => {
    if (id === view) {
      // Tapping the current tab again takes you back to the top of it.
      main.current?.querySelectorAll<HTMLElement>("*").forEach((el) => { if (el.scrollTop > 0) el.scrollTo({ top: 0, behavior: "smooth" }); });
      return;
    }
    onSelect(id);
  };

  return (
    <MotionProvider>
      <div className="flex h-dvh flex-col overflow-hidden bg-background">
        <header className="flex h-16 shrink-0 items-center gap-3 border-b px-3 md:px-5">
          <div className="min-w-0 lg:w-44"><Logo /></div>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <ThemeToggle className="hidden size-10 rounded-full min-[360px]:inline-flex" />
            {user ? <AccountMenu user={user} /> : <span aria-hidden className="h-10 w-[60px] animate-pulse rounded-full border bg-muted lg:w-40" />}
          </div>
        </header>

        <div className="flex min-h-0 flex-1 overflow-hidden">
          <aside className="hidden h-full w-52 shrink-0 overflow-hidden border-r lg:block"><Rail nav={shown} view={lit} onSelect={select} layoutId="rail-active" /></aside>
          {/* relative: positioned bits inside (screen-reader labels, badges) are placed and clipped
              here, not against the page, which otherwise grew taller and scrolled the header away. */}
          <main ref={main} className="relative flex min-w-0 flex-1 flex-col bg-muted/50">
            <InstallApp role={user?.role} />
            {children}
          </main>
        </div>
        <BottomNav user={user} nav={shown} view={lit} onSelect={select} />
      </div>
    </MotionProvider>
  );
}

export function DashboardShell({ user, config }: { user: SessionUser; config: DashboardConfig }) {
  const params = useSearchParams();
  const requested = params.get("view");
  const home = config.home && config.nav.some((n) => n.id === config.home) ? config.home : config.nav[0].id;
  const view = config.nav.some((n) => n.id === requested) ? requested! : home;
  const isWorkspace = view === (config.workspaceView ?? config.nav[0].id);

  function select(id: string) {
    if (id !== view) window.history.pushState(null, "", id === home ? user.path : `${user.path}?view=${id}`);
  }

  return (
    <DashboardFrame user={user} nav={config.nav} view={view} onSelect={select}>
      {config.confirmEmail && <ConfirmEmail email={config.confirmEmail} />}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={view} className="flex min-h-0 flex-1 flex-col"
          initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.24, ease: EASE }}
        >
          {isWorkspace
            ? config.workspace.adminBookings
              ? <AdminBookings data={config.workspace.adminBookings} todo={config.workspace.todo} />
              : <WorkspaceView workspace={config.workspace} />
            : <PanelView panel={config.panels[view]} />}
        </motion.div>
      </AnimatePresence>
    </DashboardFrame>
  );
}

/**
 * What a dashboard page shows while its data loads: the same frame, with the right menu item lit,
 * and grey blocks where the content goes. Without it the whole screen went blank on every
 * page change, which looked like a full reload.
 */
export function DashboardLoading({ nav, active, path }: { nav: Nav; active: string; path: string }) {
  const router = useRouter();
  return (
    <DashboardFrame user={null} nav={nav} view={active} onSelect={(id) => router.push(id === nav[0].id ? path : `${path}?view=${id}`)}>
      <div aria-busy="true" className="min-h-0 flex-1 overflow-hidden p-4 md:p-6">
        <span role="status" className="sr-only">Loading</span>
        <div aria-hidden className="mx-auto max-w-6xl space-y-5">
          <div className="h-4 w-32 animate-pulse rounded bg-muted" />
          <div className="space-y-2">
            <div className="h-8 w-64 max-w-full animate-pulse rounded-lg bg-muted" />
            <div className="h-4 w-96 max-w-full animate-pulse rounded bg-muted" />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {[0, 1, 2].map((i) => <div key={i} className="h-24 animate-pulse rounded-2xl bg-card ring-1 ring-foreground/5" />)}
          </div>
          <div className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <div className="h-80 animate-pulse rounded-2xl bg-card ring-1 ring-foreground/5" />
            <div className="h-56 animate-pulse rounded-2xl bg-card ring-1 ring-foreground/5" />
          </div>
        </div>
      </div>
    </DashboardFrame>
  );
}

/** A page of its own (e.g. a car's details) inside the dashboard frame; the rail links back to the dashboard views. */
export function DashboardSubpage({ user, nav, active, children }: { user: SessionUser; nav: Nav; active: string; children: React.ReactNode }) {
  const router = useRouter();
  return (
    <DashboardFrame user={user} nav={nav} view={active} onSelect={(id) => router.push(id === nav[0].id ? user.path : `${user.path}?view=${id}`)}>
      <motion.div
        className="min-h-0 flex-1 overflow-y-auto p-4 md:p-6"
        initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.24, ease: EASE }}
      >
        <div className="mx-auto max-w-6xl space-y-5">{children}</div>
      </motion.div>
    </DashboardFrame>
  );
}
