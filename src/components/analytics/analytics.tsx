"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { trackPageView, UMAMI_PATH, UMAMI_WEBSITE_ID } from "@/lib/analytics";
import { SITE_URL } from "@/lib/site-url";

/** Runs `fn` once the page title is set and differs from `previous`, or after 1.5 s at the latest. Returns a cancel. */
function afterNewTitle(previous: string, fn: () => void) {
  const ready = () => !!document.title && document.title !== previous;
  if (ready()) {
    fn();
    return;
  }
  const observer = new MutationObserver(() => { if (ready()) done(); });
  const timer = window.setTimeout(() => done(), 1500);
  function done() {
    observer.disconnect();
    window.clearTimeout(timer);
    fn();
  }
  observer.observe(document.head, { subtree: true, childList: true, characterData: true });
  return () => {
    observer.disconnect();
    window.clearTimeout(timer);
  };
}

/**
 * Loads the visitor-stats script and counts a view on every page change (pages are
 * swapped in the browser, so the script's own automatic counting is off). Renders
 * nothing when no website id is configured.
 */
export function Analytics() {
  const pathname = usePathname();
  const last = useRef<string | null>(null);
  // The title the last counted view had: a new page's title arrives a moment after its address.
  const lastTitle = useRef("");

  const count = () => {
    if (!window.umami || last.current === pathname) return;
    last.current = pathname;
    return afterNewTitle(lastTitle.current, () => {
      lastTitle.current = document.title;
      trackPageView();
    });
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps -- count reads the current pathname
  useEffect(count, [pathname]);

  if (!UMAMI_WEBSITE_ID) return null;
  return (
    <Script
      src={`${UMAMI_PATH}/s.js`}
      strategy="afterInteractive"
      data-website-id={UMAMI_WEBSITE_ID}
      data-auto-track="false"
      data-do-not-track="true"
      data-domains={new URL(SITE_URL).hostname}
      onReady={() => void count()}
    />
  );
}
