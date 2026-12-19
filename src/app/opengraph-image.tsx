import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { BRAND } from "@/lib/config";

/** The preview card shown when a link to the site is shared (WhatsApp, iMessage, Facebook, X, Slack...). */
export const alt = `${BRAND.name}: ${BRAND.tagline}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// The brand's lime (globals.css --primary) and ink, in hex for the image renderer.
const LIME = "#B6EB3F";
const INK = "#0A0A0A";

export default async function Image() {
  const mark = await readFile(join(process.cwd(), "public/brand/rezerve-mark.png"));
  const markSrc = `data:image/png;base64,${mark.toString("base64")}`;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: INK, color: "white", padding: 80 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse renders plain <img> */}
          <img src={markSrc} width={96} height={96} alt="" style={{ borderRadius: 20 }} />
          <div style={{ fontSize: 56, fontWeight: 700, letterSpacing: 8 }}>{BRAND.name.toUpperCase()}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ fontSize: 76, fontWeight: 700, lineHeight: 1.05, maxWidth: 980 }}>{BRAND.tagline}</div>
          <div style={{ display: "flex", gap: 16, fontSize: 30 }}>
            {["Airport transfers", "Verified drivers", "Upfront prices"].map((t) => (
              <div key={t} style={{ display: "flex", padding: "10px 24px", borderRadius: 999, background: LIME, color: INK, fontWeight: 600 }}>{t}</div>
            ))}
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
