import Link from "next/link";
import { ArrowRight, CarFront } from "lucide-react";
import type { Spotlight } from "@/lib/dashboards/types";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { StatusPill } from "./panel-view";
import { VehiclePhoto } from "./vehicle-photo";

/** The rider's next ride, large: the car, when, where, and the driver once one accepts. */
export function SpotlightCard({ spot }: { spot: Spotlight }) {
  return (
    <section aria-label={spot.heading} className="overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/5 md:grid md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <div className="relative aspect-[16/9] bg-muted md:aspect-auto md:min-h-60">
        {spot.image
          ? <VehiclePhoto src={spot.image} alt="" sizes="(min-width: 768px) 24rem, 100vw" eager />
          : <div className="grid h-full place-items-center"><CarFront aria-hidden className="size-10 text-muted-foreground" /></div>}
        {spot.image && spot.imageNote && (
          <span className="absolute bottom-3 left-3 rounded-full bg-background/90 px-2.5 py-1 text-[11px] font-medium shadow-sm backdrop-blur">{spot.imageNote}</span>
        )}
      </div>
      <div className="flex flex-col gap-4 p-5 md:p-6">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-medium text-muted-foreground">{spot.heading}</h2>
            <StatusPill label={spot.status} />
          </div>
          <p className="text-2xl font-semibold leading-tight tracking-tight md:text-[1.6rem]">{spot.soon}</p>
          <p className="text-sm text-muted-foreground">{spot.when}</p>
        </div>
        <p className="text-[15px] font-medium">{spot.title}</p>
        <dl className="grid gap-x-6 gap-y-2.5 text-sm sm:grid-cols-2">
          {spot.details.map(([k, v]) => (
            <div key={k} className="min-w-0">
              <dt className="text-xs text-muted-foreground">{k}</dt>
              <dd className="mt-0.5">{v}</dd>
            </div>
          ))}
        </dl>
        <Link href={spot.href} className={cn(buttonVariants(), "mt-auto w-fit rounded-full px-5")}>
          {spot.cta} <ArrowRight aria-hidden className="size-4" />
        </Link>
      </div>
    </section>
  );
}
