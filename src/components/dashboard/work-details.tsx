"use client";

import { useEffect, useState, type ReactNode } from "react";
import { FileText, Loader2 } from "lucide-react";
import { loadTimeline } from "@/lib/dashboards/lists";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import type { RowAction, RowDetails, TimelineStep, WorkItem } from "@/lib/dashboards/types";
import { cn } from "@/lib/utils";
import { Actions, StatusPill } from "./panel-view";
import { VehicleArt } from "./vehicle-art";
import { VehiclePhoto } from "./vehicle-photo";

const PHOTO_SIZES = "(min-width: 640px) 26rem, 100vw";

/** A card's full details in a side panel (the admin's bookings). */
export function WorkDetailsSheet({ item, onClose }: { item: WorkItem | undefined; onClose: () => void }) {
  return (
    <DetailsSheet
      details={item?.details}
      onClose={onClose}
      actions={item?.actions}
      picture={item && (item.photo ? (
        <div className="relative mt-4 aspect-[16/9] overflow-hidden rounded-xl bg-muted">
          <VehiclePhoto src={item.photo.src} alt={item.photo.alt} sizes={PHOTO_SIZES} />
        </div>
      ) : (
        <VehicleArt vehicle={item.vehicle} tint={item.tint} className="mx-auto mt-3 block h-auto w-full max-w-[15rem]" />
      ))}
    />
  );
}

/**
 * Everything about one thing (a booking, driver, fleet or vehicle) in a side panel:
 * a picture or photos, groups of facts, files to open, and what the admin can do.
 */
export function DetailsSheet({ details: d, onClose, picture, actions }: {
  details: RowDetails | undefined;
  onClose: () => void;
  /** Shown under the title when the details have no photos of their own. */
  picture?: ReactNode;
  actions?: RowAction[];
}) {
  return (
    <Sheet open={!!d} onOpenChange={(open) => { if (!open) onClose(); }}>
      <SheetContent side="right" className="gap-0 overflow-y-auto p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-md">
        {d && (
          <>
            <div className="border-b px-5 pb-4 pt-6">
              <div className="flex items-center gap-3 pr-8">
                <SheetTitle className="min-w-0 text-lg font-semibold tracking-tight">{d.title}</SheetTitle>
                {d.status && <StatusPill label={d.status} />}
              </div>
              {d.subtitle && <SheetDescription className="mt-0.5 text-xs">{d.subtitle}</SheetDescription>}
              {d.photos && d.photos.length > 0 ? <Gallery key={d.photos.join()} photos={d.photos} alt={d.title} /> : picture}
            </div>
            <div className="space-y-5 px-5 py-5">
              {d.groups.map((g) => (
                <section key={g.heading}>
                  <h3 className="mb-2 text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">{g.heading}</h3>
                  {g.rows.length > 0 ? (
                    <dl className="divide-y rounded-xl bg-muted/50 text-sm">
                      {g.rows.map(([label, value], i) => (
                        <div key={`${label}-${i}`} className="grid grid-cols-[6.5rem_1fr] gap-3 px-3.5 py-2.5 sm:grid-cols-[7.5rem_1fr]">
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
              {d.timeline && <Timeline key={d.timeline} bookingId={d.timeline} />}
              {d.links && d.links.length > 0 && (
                <section>
                  <h3 className="mb-2 text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">Documents</h3>
                  <ul className="divide-y rounded-xl bg-muted/50 text-sm">
                    {d.links.map((l) => (
                      <li key={l.href}>
                        <a href={l.href} target="_blank" rel="noreferrer" className="flex items-center gap-2.5 px-3.5 py-2.5 font-medium text-brand-ink outline-none hover:underline focus-visible:underline">
                          <FileText aria-hidden className="size-4 shrink-0" />{l.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {actions && actions.length > 0 && (
                <section className="border-t pt-5">
                  <Actions actions={actions} onDone={onClose} />
                </section>
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

/** A ride's steps, fetched when its panel opens. */
function Timeline({ bookingId }: { bookingId: string }) {
  const [steps, setSteps] = useState<TimelineStep[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    void loadTimeline(bookingId).then((res) => {
      if (!live) return;
      if (res.ok) setSteps(res.data ?? []);
      else setError(res.error);
    });
    return () => { live = false; };
  }, [bookingId]);
  return (
    <section>
      <h3 className="mb-2 text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">Timeline</h3>
      {error ? (
        <p className="rounded-xl bg-muted/50 px-3.5 py-2.5 text-sm text-muted-foreground">Couldn&apos;t load the timeline: {error}</p>
      ) : !steps ? (
        <p className="flex items-center gap-2 rounded-xl bg-muted/50 px-3.5 py-2.5 text-sm text-muted-foreground"><Loader2 aria-hidden className="size-3.5 animate-spin" /> Loading…</p>
      ) : steps.length === 0 ? (
        <p className="rounded-xl bg-muted/50 px-3.5 py-2.5 text-sm text-muted-foreground">No steps recorded.</p>
      ) : (
        <ol className="rounded-xl bg-muted/50 px-3.5 py-3">
          {steps.map((s, i) => (
            <li key={i} className="relative flex gap-3 pb-3 last:pb-0">
              {i < steps.length - 1 && <span aria-hidden className="absolute left-[5px] top-3 h-full w-px bg-foreground/15" />}
              <span aria-hidden className={cn("relative mt-1.5 size-[11px] shrink-0 rounded-full border-2 border-background", i === steps.length - 1 ? "bg-primary" : "bg-foreground/40")} />
              <div className="min-w-0 text-sm">
                <p className="font-medium">{s.label}</p>
                <p className="text-xs text-muted-foreground">{s.at}{s.by ? ` · ${s.by}` : ""}</p>
                {s.note && <p className="mt-0.5 text-xs text-muted-foreground">{s.note}</p>}
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/** The first photo large; with more, thumbnails pick which one is large. */
function Gallery({ photos, alt }: { photos: string[]; alt: string }) {
  const [shown, setShown] = useState(0);
  return (
    <div className="mt-4">
      <div className="relative aspect-[16/9] overflow-hidden rounded-xl bg-muted">
        <VehiclePhoto src={photos[shown]} alt={`${alt}, photo ${shown + 1} of ${photos.length}`} sizes={PHOTO_SIZES} />
      </div>
      {photos.length > 1 && (
        <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
          {photos.map((src, i) => (
            <button
              key={i} type="button" onClick={() => setShown(i)}
              aria-label={`Show photo ${i + 1}`} aria-pressed={i === shown}
              className={cn(
                "relative size-14 shrink-0 overflow-hidden rounded-lg bg-muted outline-none ring-offset-2 ring-offset-background transition focus-visible:ring-2 focus-visible:ring-ring",
                i === shown ? "ring-2 ring-primary" : "opacity-70 hover:opacity-100",
              )}
            >
              <VehiclePhoto src={src} alt="" sizes="56px" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
