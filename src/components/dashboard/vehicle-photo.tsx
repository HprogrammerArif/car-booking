import Image from "next/image";
import { isLocalUrl } from "@/lib/catalog-shared";
import { cn } from "@/lib/utils";

/**
 * A photo filling its (positioned) frame. Photos from a local API skip the optimizer, which can't
 * fetch from localhost; so do signed-in documents (/api/documents/…), which the optimizer would fetch without the login.
 * `eager` marks the page's main picture, to load it first.
 */
export function VehiclePhoto({ src, alt, sizes, className, eager }: { src: string; alt: string; sizes: string; className?: string; eager?: boolean }) {
  const cls = cn("object-cover", className);
  return isLocalUrl(src) || src.startsWith("/api/")
    // eslint-disable-next-line @next/next/no-img-element -- these can't go through the optimizer
    ? <img src={src} alt={alt} loading={eager ? "eager" : "lazy"} className={cn("absolute inset-0 size-full", cls)} />
    : <Image src={src} alt={alt} fill sizes={sizes} className={cls} loading={eager ? "eager" : undefined} fetchPriority={eager ? "high" : undefined} />;
}
