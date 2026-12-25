import type { NextConfig } from "next";

/** Hosts that serve uploaded photos: the API's /media/*, plus a CDN / R2 domain if one is set. */
const mediaHosts = [process.env.API_URL && `${process.env.API_URL.replace(/\/+$/, "")}/media/**`, process.env.MEDIA_PUBLIC_URL && `${process.env.MEDIA_PUBLIC_URL.replace(/\/+$/, "")}/**`]
  .filter((u): u is string => !!u)
  .map((u) => new URL(u));

/** Sent with every page. The API sets its own (helmet). */
const securityHeaders = [
  // HTTPS only, for a year, once a browser has seen the site over HTTPS.
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  // No other site may put our pages in a frame (clickjacking).
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // The camera is only used for the onboarding selfie.
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(self), browsing-topics=()" },
  // Lets nginx pass streamed pages (Suspense, partial prerendering) through instead of buffering them.
  { key: "X-Accel-Buffering", value: "no" },
];

/**
 * Visitor stats: the site serves Umami's script and collector from its own domain, so
 * nothing loads from a third party and ad blockers don't drop it. Umami runs next to the
 * website on the server (deploy/compose.yml in the API repo). Only with a website id.
 */
const umamiUrl = (process.env.UMAMI_INTERNAL_URL || "http://rezerve-umami:3000").replace(/\/+$/, "");
const umamiRewrites = process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID
  ? [
      { source: "/rzv/s.js", destination: `${umamiUrl}/s.js` },
      { source: "/rzv/api/send", destination: `${umamiUrl}/api/send` },
    ]
  : [];

const nextConfig: NextConfig = {
  // Self-contained server (.next/standalone) for the Docker image.
  output: "standalone",
  poweredByHeader: false,
  cacheComponents: true,
  images: {
    remotePatterns: mediaHosts,
    // Uploaded photos get a new URL when they change, so optimized copies can be kept a long time
    // (saves re-encoding CPU on a shared server).
    minimumCacheTTL: 60 * 60 * 24 * 30,
  },
  async rewrites() {
    return umamiRewrites;
  },
  async headers() {
    return [{ source: "/:path*{/}?", headers: securityHeaders }];
  },
  // Vehicle class photos go through a Server Action; the browser shrinks them first, this is the backstop.
  experimental: { serverActions: { bodySizeLimit: "5mb" } },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
