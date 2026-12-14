"use client";

import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import type { WorkItem } from "@/lib/dashboards/types";
import { StatusPill } from "./panel-view";
import { VehicleArt } from "./vehicle-art";
import { VehiclePhoto } from "./vehicle-photo";

/** A card's full details in a side panel (the admin's bookings). */
export function WorkDetailsSheet({ item, onClose }: { item: WorkItem | undefined; onClose: () => void }) {
  const d = item?.details;
  return (
    <Sheet open={!!d} onOpenChange={(open) => { if (!open) onClose(); }}>
      <SheetContent side="right" className="gap-0 overflow-y-auto p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-md">
        {item && d && (
          <>
            <div className="border-b px-5 pb-4 pt-6">
              <div className="flex items-center gap-3 pr-8">
                <SheetTitle className="whitespace-nowrap text-lg font-semibold tracking-tight">{d.title}</SheetTitle>
                {d.status && <StatusPill label={d.status} />}
              </div>
              {d.subtitle && <SheetDescription className="mt-0.5 text-xs">{d.subtitle}</SheetDescription>}
              {item.photo ? (
                <div className="relative mt-4 aspect-[16/9] overflow-hidden rounded-xl bg-muted">
                  <VehiclePhoto src={item.photo.src} alt={item.photo.alt} sizes="(min-width: 640px) 26rem, 100vw" />
                </div>
              ) : (
                <VehicleArt vehicle={item.vehicle} tint={item.tint} className="mx-auto mt-3 block h-auto w-full max-w-[15rem]" />
              )}
            </div>
            <div className="space-y-5 px-5 py-5">
              {d.groups.map((g) => (
                <section key={g.heading}>
                  <h3 className="mb-2 text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">{g.heading}</h3>
                  {g.rows.length > 0 ? (
                    <dl className="divide-y rounded-xl bg-muted/50 text-sm">
                      {g.rows.map(([label, value]) => (
                        <div key={label} className="grid grid-cols-[6.5rem_1fr] gap-3 sm:grid-cols-[7.5rem_1fr] px-3.5 py-2.5">
                          <dt className="text-muted-foreground">{label}</dt>
                          <dd className="min-w-0 break-words">{value}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : (
                    <p className="rounded-xl bg-muted/50 px-3.5 py-2.5 text-sm text-muted-foreground">{g.empty ?? "Nothing yet."}</p>
                  )}
                </section>
              ))}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
