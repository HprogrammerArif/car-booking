"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { trackPageView, UMAMI_PATH, UMAMI_WEBSITE_ID } from "@/lib/analytics";
import { SITE_URL } from "@/lib/site-url";

/**
 * Loads the visitor-stats script and counts a view on every page change (pages are
 * swapped in the browser, so the script's own automatic counting is off). Renders
 * nothing when no website id is configured.
 */
export function Analytics() {
  const pathname = usePathname();
  const last = useRef<string | null>(null);

  const count = () => {
    if (!window.umami || last.current === pathname) return;
    last.current = pathname;
    trackPageView();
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
      onReady={count}
    />
  );
}
