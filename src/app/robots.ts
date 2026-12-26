import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site-url";

/** Public pages are open to search engines; signed-in areas and APIs are not. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/dashboard", "/api/", "/rides/", "/trip/", "/book/review", "/drivers/onboarding", "/providers/onboarding"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
