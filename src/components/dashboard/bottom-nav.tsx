"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowLeft, ChevronRight, CircleUserRound, Ellipsis, LifeBuoy, LogOut } from "lucide-react";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { logout } from "@/lib/auth/actions";
import type { SessionUser } from "@/lib/auth/roles";
import type { DashboardConfig } from "@/lib/dashboards/types";
import { cn } from "@/lib/utils";
import { ICONS } from "./icons";

type Nav = DashboardConfig["nav"];
/** Tabs before the last slot (More or Account). */
const MAX_TABS = 4;
const SPRING = { type: "spring", stiffness: 520, damping: 38 } as const;

/**
 * The phone and tablet navigation: the dashboard's main views as tabs along
 * the bottom, like a native app. With more views than fit, the rest live in a
 * "More" sheet, which also holds support, the site and log out.
 */
export function BottomNav({ user, nav, view, onSelect }: { user: SessionUser | null; nav: Nav; view: string; onSelect: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  // Account settings live in the last slot's sheet, never as a tab beside it (two "Account"s).
  const main = nav.filter((n) => n.id !== "account");
  const overflow = main.length > MAX_TABS;
  const marked = main.filter((n) => n.tab);
  const tabs = !overflow ? main : (marked.length ? marked : main).slice(0, MAX_TABS);
  const rest = nav.filter((n) => !tabs.includes(n));
  const inRest = rest.some((n) => n.id === view);
  const MoreIcon = overflow ? Ellipsis : CircleUserRound;

  const go = (id: string) => {
    setOpen(false);
    onSelect(id);
  };

  return (
    <>
      <nav
        aria-label="Dashboard"
        className="shrink-0 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur supports-[backdrop-filter]:bg-background/80 lg:hidden"
      >
        <ul className="mx-auto flex max-w-xl">
          {tabs.map((n) => (
            <li key={n.id} className="flex-1">
              <Tab icon={ICONS[n.icon]} label={n.short ?? n.label} active={view === n.id} onClick={() => go(n.id)} />
            </li>
          ))}
          <li className="flex-1">
            <Tab icon={MoreIcon} label={overflow ? "More" : "Account"} active={inRest || open} current={inRest} onClick={() => setOpen(true)} haspopup />
          </li>
        </ul>
      </nav>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" showCloseButton={false} className="max-h-[85dvh] gap-0 rounded-t-3xl p-0 pb-[env(safe-area-inset-bottom)]">
          <div aria-hidden className="mx-auto mt-3 h-1.5 w-10 rounded-full bg-muted-foreground/30" />
          <div className="flex items-center justify-between gap-3 px-5 pb-3 pt-4">
            <div className="min-w-0">
              <SheetTitle className="truncate text-base">{overflow ? "More" : user?.name}</SheetTitle>
              <SheetDescription className="truncate">{user?.email}</SheetDescription>
            </div>
            <ThemeToggle className="size-11 shrink-0 rounded-full" />
          </div>
          <div className="min-h-0 overflow-y-auto px-3 pb-3">
            {rest.length > 0 && (
              <ul className="space-y-1 border-t pt-3">
                {rest.map((n, i) => {
                  const Icon = ICONS[n.icon];
                  const on = view === n.id;
                  return (
                    <motion.li key={n.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, delay: i * 0.03 }}>
                      <button
                        type="button" onClick={() => go(n.id)} aria-current={on ? "page" : undefined}
                        className={cn("flex min-h-13 w-full items-center gap-3 rounded-2xl px-3 text-left text-[15px] font-medium transition-colors active:scale-[0.99]", on ? "bg-primary text-primary-foreground" : "hover:bg-muted")}
                      >
                        <span className={cn("grid size-9 place-items-center rounded-xl", on ? "bg-primary-foreground/15" : "bg-muted")}><Icon className="size-[18px]" /></span>
                        <span className="flex-1">{n.label}</span>
                        <ChevronRight className={cn("size-4", on ? "opacity-70" : "text-muted-foreground")} />
                      </button>
                    </motion.li>
                  );
                })}
              </ul>
            )}
            <ul className={cn("space-y-1 pt-3", rest.length > 0 && "mt-3 border-t")}>
              <li><SheetLink href="/help" icon={LifeBuoy} label="Help & support" onNavigate={() => setOpen(false)} /></li>
              <li><SheetLink href="/" icon={ArrowLeft} label="Back to site" onNavigate={() => setOpen(false)} /></li>
              <li>
                <form action={logout}>
                  <button type="submit" className="flex min-h-13 w-full items-center gap-3 rounded-2xl px-3 text-left text-[15px] font-medium text-destructive transition-colors hover:bg-destructive/10">
                    <span className="grid size-9 place-items-center rounded-xl bg-destructive/10"><LogOut className="size-[18px]" /></span>Log out
                  </button>
                </form>
              </li>
            </ul>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

function Tab({ icon: Icon, label, active, current = active, onClick, haspopup }: {
  icon: typeof LifeBuoy; label: string; active: boolean; current?: boolean; onClick: () => void; haspopup?: boolean;
}) {
  return (
    <motion.button
      type="button" onClick={onClick} whileTap={{ scale: 0.92 }}
      aria-current={current && !haspopup ? "page" : undefined}
      aria-haspopup={haspopup ? "dialog" : undefined}
      className={cn(
        "flex h-16 w-full flex-col items-center justify-center gap-1 text-[11px] font-medium outline-none transition-colors focus-visible:text-foreground",
        active ? "text-foreground" : "text-muted-foreground",
      )}
    >
      <span className="relative grid h-8 w-14 place-items-center">
        {active && <motion.span layoutId="bottom-nav-pill" className="absolute inset-0 rounded-full bg-primary" transition={SPRING} />}
        <Icon aria-hidden className={cn("relative size-5 transition-colors", active && "text-primary-foreground")} />
      </span>
      <span className="max-w-full truncate px-1">{label}</span>
    </motion.button>
  );
}

function SheetLink({ href, icon: Icon, label, onNavigate }: { href: string; icon: typeof LifeBuoy; label: string; onNavigate: () => void }) {
  return (
    <Link href={href} onClick={onNavigate} className="flex min-h-13 items-center gap-3 rounded-2xl px-3 text-[15px] font-medium transition-colors hover:bg-muted">
      <span className="grid size-9 place-items-center rounded-xl bg-muted"><Icon className="size-[18px]" /></span>{label}
    </Link>
  );
}
