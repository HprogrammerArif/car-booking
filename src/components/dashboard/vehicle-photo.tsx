import Image from "next/image";
import { isLocalUrl } from "@/lib/catalog-shared";
import { cn } from "@/lib/utils";

/** A vehicle class photo filling its (positioned) frame. Photos from a local API skip the optimizer, which can't fetch from localhost. */
export function VehiclePhoto({ src, alt, sizes, className }: { src: string; alt: string; sizes: string; className?: string }) {
  const cls = cn("object-cover", className);
  return isLocalUrl(src)
    // eslint-disable-next-line @next/next/no-img-element -- local API photos can't go through the optimizer
    ? <img src={src} alt={alt} loading="lazy" className={cn("absolute inset-0 size-full", cls)} />
    : <Image src={src} alt={alt} fill sizes={sizes} className={cls} />;
}
