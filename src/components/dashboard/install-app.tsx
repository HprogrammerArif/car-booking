"use client";

import { useEffect, useState } from "react";
import { Share, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Role } from "@/lib/auth/roles";

/** Chrome's install prompt, which it fires when the site can be installed. */
type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

const DISMISSED = "rezerve-install-dismissed";

const PITCH: Partial<Record<Role, string>> = {
  driver: "Open your jobs in one tap, full screen.",
  customer: "Book and follow your rides in one tap.",
};

/**
 * Phones only: invites riders and drivers to add Rezerve to their home screen.
 * Android gets an Install button; iPhone, which has no prompt, gets the two
 * taps that do it. Hidden once installed or dismissed.
 */
export function InstallApp({ role }: { role?: Role }) {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [ios, setIos] = useState(false);
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    const installed = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
    if (installed || localStorage.getItem(DISMISSED)) return;
    const apple = /iPhone|iPad|iPod/.test(navigator.userAgent);
    const onPrompt = (e: Event) => { e.preventDefault(); setPrompt(e as InstallPrompt); setHidden(false); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    // Reading the device once on mount; there is no event for it.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (apple) { setIos(true); setHidden(false); }
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  const pitch = role && PITCH[role];
  if (hidden || !pitch || (!prompt && !ios)) return null;

  const dismiss = () => { localStorage.setItem(DISMISSED, "1"); setHidden(true); };
  const install = async () => {
    if (!prompt) return;
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;
    if (outcome === "accepted") setHidden(true);
    setPrompt(null);
  };

  return (
    <div role="region" aria-label="Install the app" className="flex items-center gap-3 border-b bg-card px-4 py-2.5 lg:hidden">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icons/icon-192.png" alt="" className="size-9 shrink-0 rounded-lg" />
      <div className="min-w-0 flex-1 text-sm leading-snug">
        <p className="font-medium">Add Rezerve to your home screen</p>
        <p className="text-xs text-muted-foreground">
          {ios ? <>Tap <Share aria-label="Share" className="inline size-3.5 -translate-y-px" />, then &ldquo;Add to Home Screen&rdquo;.</> : pitch}
        </p>
      </div>
      {prompt && <Button size="sm" onClick={install}>Install</Button>}
      <button type="button" onClick={dismiss} aria-label="Not now" className="-mr-1 grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted">
        <X aria-hidden className="size-4" />
      </button>
    </div>
  );
}
