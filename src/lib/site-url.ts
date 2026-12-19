/**
 * The site's public address (no trailing slash), for absolute links in
 * metadata, the sitemap and robots.txt. Set NEXT_PUBLIC_SITE_URL at build time.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");
