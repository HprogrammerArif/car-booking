"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, ImagePlus, Loader2, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { arrangeVehiclePhotos, uploadVehiclePhoto, type Result } from "@/lib/dashboards/actions";
import { PHOTO_MAX_BYTES, PHOTO_TYPES, shrinkPhoto } from "@/lib/photo-shrink";
import { cn } from "@/lib/utils";
import { VehiclePhoto } from "./vehicle-photo";

export const MAX_CAR_PHOTOS = 6;

type Photo = { id: string; src: string };

/** Where the photos are saved: a fleet's car (the default), or a driver's own car. */
export type PhotoActions = { upload: (form: FormData) => Promise<Result>; arrange: (ids: string[]) => Promise<Result> };

/**
 * Photos of one car: add up to 6, reorder, pick the cover (the first), remove.
 * A fleet's car by default; `actions` saves them elsewhere. `embedded` leaves
 * out the card and heading, for a form that has its own.
 */
export function VehiclePhotos({ vehicleId, name, photos, locked, actions, embedded, emptyText }: {
  vehicleId?: string; name: string; photos: Photo[]; locked?: string; actions?: PhotoActions; embedded?: boolean; emptyText?: string;
}) {
  const save: PhotoActions = actions ?? {
    upload: (form) => uploadVehiclePhoto(vehicleId!, form),
    arrange: (ids) => arrangeVehiclePhotos(vehicleId!, ids),
  };
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [, start] = useTransition();
  const free = MAX_CAR_PHOTOS - photos.length;

  function arrange(ids: string[], label: string, done: string) {
    setBusy(label);
    start(async () => {
      const res = await save.arrange(ids);
      setBusy(null);
      if (!res.ok) return void toast.error(res.error);
      toast.success(done);
      router.refresh();
    });
  }

  const move = (i: number, by: number) => {
    const ids = photos.map((p) => p.id);
    [ids[i], ids[i + by]] = [ids[i + by], ids[i]];
    arrange(ids, `move-${i}`, i + by === 0 ? "Cover photo updated" : "Photos reordered");
  };
  const makeCover = (i: number) =>
    arrange([photos[i].id, ...photos.filter((_, j) => j !== i).map((p) => p.id)], `cover-${i}`, "Cover photo updated");

  function add(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (!picked.length) return;
    if (picked.length > free) toast.message(`Only ${free} more photo${free === 1 ? "" : "s"} fit, so the rest were skipped.`);
    setBusy("add");
    start(async () => {
      let added = 0;
      for (const original of picked.slice(0, free)) {
        if (!PHOTO_TYPES.includes(original.type)) { toast.error(`${original.name}: choose a JPEG, PNG or WebP photo.`); continue; }
        const file = await shrinkPhoto(original);
        if (file.size > PHOTO_MAX_BYTES) { toast.error(`${original.name} is over 4 MB, even after shrinking.`); continue; }
        const form = new FormData();
        form.set("file", file);
        const res = await save.upload(form);
        if (!res.ok) { toast.error(res.error); break; }
        added++;
      }
      setBusy(null);
      if (added) toast.success(added === 1 ? "Photo added" : `${added} photos added`);
      router.refresh();
    });
  }

  return (
    <section className={embedded ? undefined : "rounded-2xl bg-card p-5 ring-1 ring-foreground/5"}>
      <div className={cn("mb-4 flex flex-wrap items-end gap-3", embedded ? "justify-start" : "justify-between")}>
        {!embedded && (
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight">Photos</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Up to {MAX_CAR_PHOTOS}. The first is the cover riders and drivers see. Changing photos doesn&apos;t send the car back to review.
            </p>
          </div>
        )}
        <input ref={input} type="file" multiple accept={PHOTO_TYPES.join(",")} className="sr-only" onChange={add} tabIndex={-1} aria-hidden />
        <Button type="button" onClick={() => input.current?.click()} disabled={!!busy || free <= 0 || !!locked} title={locked}>
          {busy === "add" ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <ImagePlus aria-hidden className="size-4" />}
          {free <= 0 ? "6 of 6 photos" : "Add photos"}
        </Button>
        {embedded && <span className="text-xs text-muted-foreground">{photos.length} of {MAX_CAR_PHOTOS}</span>}
      </div>
      {locked && <p className="mb-3 text-sm text-muted-foreground">{locked}</p>}

      {photos.length === 0 ? (
        <button
          type="button" onClick={() => input.current?.click()} disabled={!!busy || !!locked}
          className="grid w-full place-items-center gap-1.5 rounded-xl border border-dashed px-4 py-10 text-center text-sm text-muted-foreground outline-none transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring/50 disabled:pointer-events-none"
        >
          <ImagePlus aria-hidden className="size-6" />
          <span className="font-medium text-foreground">No photos of this car yet</span>
          {emptyText ?? "Until you add some, riders see the photo for its vehicle class."}
        </button>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {photos.map((p, i) => (
            <li key={p.id} className="overflow-hidden rounded-xl ring-1 ring-foreground/10">
              <div className="relative aspect-[4/3] bg-muted">
                <VehiclePhoto src={p.src} alt={`${name}, photo ${i + 1}`} sizes="(min-width: 640px) 18rem, 45vw" />
                {i === 0 && <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-background/90 px-2 py-0.5 text-[11px] font-medium"><Star aria-hidden className="size-3 fill-primary text-brand-ink" />Cover</span>}
              </div>
              <div className="flex items-center gap-1 p-1.5">
                {i > 0 && (
                  <Button type="button" size="sm" variant="ghost" className="h-8 px-2 text-xs" disabled={!!busy || !!locked} onClick={() => makeCover(i)}>
                    {busy === `cover-${i}` && <Loader2 aria-hidden className="size-3.5 animate-spin" />}Make cover
                  </Button>
                )}
                <span className="ml-auto flex items-center">
                  <IconButton label={`Move photo ${i + 1} left`} disabled={!!busy || !!locked || i === 0} onClick={() => move(i, -1)}><ArrowLeft className="size-3.5" /></IconButton>
                  <IconButton label={`Move photo ${i + 1} right`} disabled={!!busy || !!locked || i === photos.length - 1} onClick={() => move(i, 1)}><ArrowRight className="size-3.5" /></IconButton>
                  <IconButton
                    label={`Remove photo ${i + 1}`} danger disabled={!!busy || !!locked}
                    onClick={() => arrange(photos.filter((q) => q.id !== p.id).map((q) => q.id), `remove-${i}`, "Photo removed")}
                  >
                    {busy === `remove-${i}` ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
                  </IconButton>
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function IconButton({ label, danger, disabled, onClick, children }: { label: string; danger?: boolean; disabled?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button" aria-label={label} title={label} disabled={disabled} onClick={onClick}
      className={cn("grid size-8 place-items-center rounded-md outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50 disabled:opacity-35 [&_svg]:pointer-events-none", danger && "text-destructive")}
    >
      {children}
    </button>
  );
}
