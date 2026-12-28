import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ThemeProvider } from "next-themes";
import { Suspense } from "react";
import { Analytics } from "@/components/analytics/analytics";
import { TimeZoneCookie } from "@/components/common/time-zone-cookie";
import { Toaster } from "@/components/ui/sonner";
import { BRAND } from "@/lib/config";
import { getAccentColor } from "@/lib/site-content";
import { SITE_URL } from "@/lib/site-url";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

/** `cover` lets the dashboard bottom bar sit above the iPhone home indicator via safe-area insets. */
export const viewport: Viewport = {
  viewportFit: "cover",
  // The phone's status bar and the installed app's title bar match the page.
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
};

export const metadata: Metadata = {
  // Makes relative URLs in metadata (the share image, canonical links) absolute.
  metadataBase: new URL(SITE_URL),
  title: { default: `${BRAND.name} — Car booking marketplace`, template: `%s | ${BRAND.name}` },
  description: BRAND.tagline,
  applicationName: BRAND.name,
  // Added to an iPhone home screen, it opens full screen with its own name.
  appleWebApp: { capable: true, title: BRAND.name, statusBarStyle: "default" },
  openGraph: {
    type: "website",
    siteName: BRAND.name,
    locale: "en_US",
    url: "/",
  },
  twitter: { card: "summary_large_image" },
  formatDetection: { telephone: false },
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // The highlight colour picked in the admin dashboard; none: the built-in green (globals.css).
  const accent = await getAccentColor();
  return (
    <html
      lang="en"
      data-accent={accent ?? undefined}
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      {/* Room below the footer on phones when a bar is pinned to the bottom (the booking confirm button). */}
      <body className="min-h-full flex flex-col overflow-x-clip max-md:has-[[data-sticky-cta]]:pb-22">
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem>
          {children}
          <Toaster richColors position="top-center" />
          <TimeZoneCookie />
          <Suspense fallback={null}>
            <Analytics />
          </Suspense>
        </ThemeProvider>
      </body>
    </html>
  );
}
