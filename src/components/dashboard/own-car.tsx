"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addDays, addYears } from "date-fns";
import { z } from "zod";
import { AlertTriangle, Camera, Check, ClipboardList, IdCard, Loader2, Pencil, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { DatePicker } from "@/components/common/date-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { arrangeDriverCarPhotos, removeDriverCar, saveDriverCar, uploadDriverCarPhoto } from "@/lib/dashboards/actions";
import type { DriverCar } from "@/lib/api/types";
import { VEHICLE_STATUS } from "@/lib/format";
import { cn } from "@/lib/utils";
import { andList, BOOKABLE, CarFacts, carName, dateLabel, pill } from "./car-facts";
import { MAX_CAR_PHOTOS, VehiclePhotos } from "./vehicle-photos";
import { VehiclePhoto } from "./vehicle-photo";

/** A photo the browser can show. */
type Pic = { id: string; src: string };

const card = "rounded-2xl bg-card p-5 ring-1 ring-foreground/5";
const amber = "bg-amber-500/15 text-amber-700 dark:text-amber-400";
/** Papers this close to expiry are flagged. */
const WARN_DAYS = 30;

/** Today as YYYY-MM-DD (UTC, like the API). */
const today = () => new Date().toISOString().slice(0, 10);
const daysUntil = (iso: string) => Math.round((Date.parse(iso.slice(0, 10)) - Date.parse(today())) / 86_400_000);

const required = (what: string, max: number) => z.string().trim().min(1, `Enter the ${what}`).max(max, `Up to ${max} characters`);
const future = (what: string) => z.string().min(1, `Pick the date the ${what} expires`).refine((v) => v > today(), `This ${what} has expired`);
const count = (min: number, max: number, what: string) =>
  z.string().regex(/^\d+$/, `Enter the number of ${what}`).refine((v) => +v >= min && +v <= max, `Between ${min} and ${max}`);

/** What the driver types in, step by step. Every value is the text in its input; the API checks it all again. */
const schema = z.object({
  make: required("make", 60),
  model: required("model", 60),
  year: z.string().regex(/^\d{4}$/, "Enter the 4-digit year").refine((v) => +v >= 1990 && +v <= new Date().getFullYear() + 1, "1990 or newer"),
  color: z.string().trim().min(2, "Enter the color").max(30, "Up to 30 characters"),
  passengerCapacity: count(1, 16, "seats"),
  luggageCapacity: count(0, 16, "bags"),
  licensePlate: z.string().trim().min(2, "Enter the plate").max(10, "Up to 10 characters").regex(/^[A-Za-z0-9 -]+$/, "Letters, digits, spaces and dashes only"),
  registrationState: z.string().trim().regex(/^[A-Za-z]{2}$/, "2-letter state, like CA"),
  vin: z.string().trim().regex(/^[A-HJ-NPR-Za-hj-npr-z0-9]{17}$/, "17 letters and digits, without I, O or Q"),
  registrationExpiresAt: future("registration"),
  insuranceProvider: z.string().trim().min(2, "Enter the insurance company").max(120, "Up to 120 characters"),
  insurancePolicyNumber: z.string().trim().min(3, "Enter the policy number").max(60, "Up to 60 characters"),
  insuranceExpiresAt: future("insurance"),
});
type Values = z.infer<typeof schema>;
type Field = keyof Values;

const STEPS: { title: string; text: string; fields: Field[] }[] = [
  { title: "The car", text: "What it is, and how many riders and bags it fits.", fields: ["make", "model", "year", "color", "passengerCapacity", "luggageCapacity"] },
  { title: "Registration", text: "Copy these from your registration card.", fields: ["licensePlate", "registrationState", "vin", "registrationExpiresAt"] },
  { title: "Insurance", text: "Copy these from the insurance card for this car.", fields: ["insuranceProvider", "insurancePolicyNumber", "insuranceExpiresAt"] },
  { title: "Photos", text: "Fleets see your car once it has a photo. Riders see the first one, so make it a clear shot of the outside.", fields: [] },
];
const PHOTOS = STEPS.length - 1;

function initial(car: DriverCar | null): Values {
  return {
    make: car?.make ?? "", model: car?.model ?? "", year: car ? String(car.year) : "", color: car?.color ?? "",
    passengerCapacity: car ? String(car.passengerCapacity) : "4", luggageCapacity: car ? String(car.luggageCapacity) : "2",
    licensePlate: car?.licensePlate ?? "", registrationState: car?.registrationState ?? "", vin: car?.vin ?? "",
    registrationExpiresAt: car?.registrationExpiresAt.slice(0, 10) ?? "",
    insuranceProvider: car?.insuranceProvider ?? "", insurancePolicyNumber: car?.insurancePolicyNumber ?? "",
    insuranceExpiresAt: car?.insuranceExpiresAt.slice(0, 10) ?? "",
  };
}

/** Problems with these fields, by field; empty when they're fine. */
function problems(values: Values, fields: Field[]): Partial<Record<Field, string>> {
  const res = schema.pick(Object.fromEntries(fields.map((f) => [f, true])) as Record<Field, true>).safeParse(values);
  if (res.success) return {};
  const out: Partial<Record<Field, string>> = {};
  for (const issue of res.error.issues) out[issue.path[0] as Field] ??= issue.message;
  return out;
}

/**
 * The driver's own car, on their dashboard. They add it once, step by step:
 * the car, its registration, its insurance and photos. The fleets they work
 * with then see it and add it in one click; from then on the fleet keeps it.
 */
export function OwnCar({ car, photos, fleets, driverApproved, applying }: {
  car: DriverCar | null; photos: Pic[]; fleets: string[]; driverApproved: boolean;
  /** Part of their application to drive for themselves. */
  applying?: boolean;
}) {
  /** The step open in the guided form, or null when it's closed. */
  const [step, setStep] = useState<number | null>(null);
  if (car?.vehicle) return <AddedCar car={car} photos={photos} driverApproved={driverApproved} />;
  if (step !== null) return <CarSteps car={car} photos={photos} fleets={fleets} start={step} onClose={() => setStep(null)} />;
  if (!car) return <Intro onStart={() => setStep(0)} />;
  return <WaitingCar car={car} photos={photos} fleets={fleets} applying={applying} onEdit={() => setStep(0)} onPhotos={() => setStep(PHOTOS)} />;
}

function Intro({ onStart }: { onStart: () => void }) {
  const ready: [React.ElementType, string, string][] = [
    [IdCard, "Registration card", "Plate, VIN and expiry date"],
    [ShieldCheck, "Insurance card", "Company, policy number and expiry date"],
    [Camera, "Your phone", "For a few photos of the car"],
  ];
  return (
    <section className={card}>
      <h2 className="text-[15px] font-semibold tracking-tight">Drive your own car?</h2>
      <p className="mt-1 max-w-prose text-sm text-muted-foreground">
        Add it here once. The fleets you work with see it and add it to their account in one click, so you don&apos;t have to send them anything.
      </p>
      <p className="mt-4 text-sm font-medium">Have these ready</p>
      <ul className="mt-2 grid gap-2 sm:grid-cols-3">
        {ready.map(([Icon, title, text]) => (
          <li key={title} className="flex items-start gap-3 rounded-xl bg-muted/50 p-3">
            <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-brand-ink" />
            <span className="text-sm"><span className="block font-medium">{title}</span><span className="text-xs text-muted-foreground">{text}</span></span>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button type="button" onClick={onStart}><Plus aria-hidden className="size-4" />Add your car</Button>
        <span className="text-xs text-muted-foreground">Takes about 3 minutes.</span>
      </div>
    </section>
  );
}

/** The guided form: one step at a time, saved after the insurance step, then photos. */
function CarSteps({ car, photos, fleets, start, onClose }: { car: DriverCar | null; photos: Pic[]; fleets: string[]; start: number; onClose: () => void }) {
  const router = useRouter();
  const [step, setStep] = useState(start);
  const [values, setValues] = useState<Values>(() => initial(car));
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [problem, setProblem] = useState<string>();
  const [pending, startSaving] = useTransition();
  const top = useRef<HTMLElement>(null);
  const saved = !!car;
  const current = STEPS[step];

  // Each new step starts at its heading, with the first field ready to type in.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    top.current?.querySelector<HTMLElement>("input:not([type=file]), button[aria-haspopup]")?.focus({ preventScroll: true });
  }, [step]);

  const set = (field: Field) => (value: string) => {
    setValues((v) => ({ ...v, [field]: value }));
    if (errors[field]) setErrors((e) => ({ ...e, [field]: undefined }));
  };

  /** Shows what's wrong with these steps; true when they're all fine. */
  function check(steps: number[]) {
    const found = problems(values, steps.flatMap((i) => STEPS[i].fields));
    setErrors((e) => ({ ...e, ...found }));
    const at = steps.find((i) => STEPS[i].fields.some((f) => found[f]));
    if (at !== undefined) {
      setStep(at);
      requestAnimationFrame(() => top.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus());
      return false;
    }
    return true;
  }

  function next() {
    setProblem(undefined);
    if (!check([step])) return;
    if (step < PHOTOS - 1) return setStep(step + 1);
    if (!check([0, 1, 2])) return;
    startSaving(async () => {
      const res = await saveDriverCar(values);
      if (!res.ok) {
        const fields = (res.fields ?? {}) as Partial<Record<Field, string>>;
        setErrors(fields);
        setProblem(res.error);
        const at = STEPS.findIndex((s) => s.fields.some((f) => fields[f]));
        if (at >= 0) setStep(at);
        return;
      }
      toast.success(saved ? "Car details saved" : "Car saved. Now add a few photos.");
      router.refresh();
      setStep(PHOTOS);
    });
  }

  function finish() {
    toast.success(fleets.length ? `Your car is ready. ${andList(fleets)} can add it now.` : "Your car is ready. Your fleet sees it as soon as you join.");
    onClose();
  }

  const text = (field: Field, label: string, props: React.ComponentProps<typeof Input> = {}, hint?: string) => (
    <div className="space-y-1.5">
      <Label htmlFor={`own-${field}`}>{label}</Label>
      <Input
        id={`own-${field}`} value={values[field]} onChange={(e) => set(field)(e.target.value)} aria-invalid={!!errors[field]}
        aria-describedby={errors[field] || hint ? `own-${field}-note` : undefined} autoComplete="off" {...props} className={cn("h-10", props.className)}
      />
      {errors[field]
        ? <p id={`own-${field}-note`} role="alert" className="text-xs text-destructive">{errors[field]}</p>
        : hint && <p id={`own-${field}-note`} className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
  const date = (field: Field, label: string, what: string) => (
    <div className="space-y-1.5">
      <Label htmlFor={`own-${field}`}>{label}</Label>
      <DatePicker
        id={`own-${field}`} placeholder="Select expiration date" min={addDays(new Date(), 1)} max={addYears(new Date(), 3)}
        rangeMessage={`This ${what} has expired`} value={values[field]} onChange={set(field)} aria-invalid={!!errors[field]}
      />
      {errors[field] && <p role="alert" className="text-xs text-destructive">{errors[field]}</p>}
    </div>
  );

  /** Back to any earlier step; ahead only to saved details (photos come after saving). */
  const reachable = (i: number) => i < step || (saved && i < PHOTOS);

  return (
    <section ref={top} className={cn(card, "scroll-mt-24")} aria-labelledby="own-car-title">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="own-car-title" className="text-[15px] font-semibold tracking-tight">{saved ? "Your car" : "Add your car"}</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">Step {step + 1} of {STEPS.length}</p>
        </div>
        <Button type="button" variant="ghost" size="sm" onClick={onClose} disabled={pending}>{step === PHOTOS && photos.length ? "Close" : "Cancel"}</Button>
      </div>

      <ol className="mt-4 grid grid-cols-4 gap-2" aria-label="Steps">
        {STEPS.map((s, i) => {
          const done = i === PHOTOS ? photos.length > 0 : i < step || saved;
          return (
            <li key={s.title}>
              <button
                type="button" disabled={!reachable(i) || pending || i === step} onClick={() => setStep(i)} aria-current={i === step ? "step" : undefined}
                className="group w-full text-left outline-none disabled:cursor-default"
              >
                <span className={cn("block h-1.5 rounded-full transition-colors", i === step ? "bg-brand-ink" : done ? "bg-brand-ink/40" : "bg-muted")} />
                <span className={cn(
                  "mt-1.5 hidden items-center gap-1 text-xs sm:flex",
                  i === step ? "font-medium text-foreground" : "text-muted-foreground group-enabled:group-hover:text-foreground group-focus-visible:underline",
                )}>
                  {done && i !== step && <Check aria-hidden className="size-3" />}{s.title}
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      <div className="mt-5">
        <h3 className="font-medium">{current.title}</h3>
        <p className="mt-0.5 text-sm text-muted-foreground">{current.text}</p>
      </div>

      <form
        className="mt-4 space-y-4"
        noValidate
        onSubmit={(e) => { e.preventDefault(); if (step === PHOTOS) { if (photos.length) finish(); } else next(); }}
      >
        {step === 0 && (<>
          <div className="grid grid-cols-2 gap-3">
            {text("make", "Make", { placeholder: "Toyota" })}
            {text("model", "Model", { placeholder: "Camry" })}
            {text("year", "Year", { inputMode: "numeric", maxLength: 4, placeholder: String(new Date().getFullYear() - 2) })}
            {text("color", "Color", { placeholder: "Black" })}
          </div>
          <div className="grid grid-cols-2 gap-3">
            {text("passengerCapacity", "Rider seats", { type: "number", min: 1, max: 16, inputMode: "numeric" }, "Not counting yours.")}
            {text("luggageCapacity", "Bags it fits", { type: "number", min: 0, max: 16, inputMode: "numeric" }, "Full-size suitcases.")}
          </div>
        </>)}

        {step === 1 && (<>
          <div className="grid grid-cols-[1fr_6rem] gap-3">
            {text("licensePlate", "License plate", { className: "uppercase", maxLength: 10 })}
            {text("registrationState", "State", { className: "uppercase", maxLength: 2, placeholder: "CA" })}
          </div>
          {text("vin", "VIN", { className: "font-mono uppercase", maxLength: 17 },
            `${values.vin.trim().length} of 17 characters. It's on the registration, and at the bottom of the windshield on the driver's side.`)}
          {date("registrationExpiresAt", "Registration expires", "registration")}
        </>)}

        {step === 2 && (<>
          <div className="grid gap-3 sm:grid-cols-2">
            {text("insuranceProvider", "Insurance company", { placeholder: "State Farm" })}
            {text("insurancePolicyNumber", "Policy number")}
          </div>
          {date("insuranceExpiresAt", "Insurance expires", "insurance")}
          <p className="flex items-start gap-2 rounded-xl bg-muted/50 p-3 text-xs text-muted-foreground">
            <ClipboardList aria-hidden className="mt-px size-4 shrink-0" />
            Next you add photos. Your car is saved when you continue, and you can change these details until a fleet adds it.
          </p>
        </>)}

        {step === PHOTOS && (<>
          <ul className="grid grid-cols-2 gap-2 text-xs text-muted-foreground sm:grid-cols-4">
            {["Front, with the plate showing", "The side", "The back", "Inside, the back seats"].map((t, i) => (
              <li key={t} className="flex items-center gap-2 rounded-lg bg-muted/50 px-2.5 py-2">
                <span className="grid size-5 shrink-0 place-items-center rounded-full bg-background text-[11px] font-medium text-foreground ring-1 ring-foreground/10">{i + 1}</span>{t}
              </li>
            ))}
          </ul>
          <VehiclePhotos
            embedded name={`${values.make} ${values.model}`.trim() || "Your car"}
            photos={photos} actions={{ upload: uploadDriverCarPhoto, arrange: arrangeDriverCarPhotos }}
            emptyText={`Add at least one, up to ${MAX_CAR_PHOTOS}. Good light, the whole car in the frame.`}
          />
        </>)}

        {problem && <p role="alert" className="text-sm text-destructive">{problem}</p>}

        <div className="flex flex-wrap items-center gap-2 border-t pt-4">
          {step > 0 && <Button type="button" variant="outline" disabled={pending} onClick={() => { setProblem(undefined); setStep(step - 1); }}>Back</Button>}
          {step < PHOTOS ? (
            <Button type="submit" disabled={pending} className="ml-auto">
              {pending && <Loader2 aria-hidden className="size-4 animate-spin" />}
              {step === PHOTOS - 1 ? (saved ? "Save and continue" : "Save car and add photos") : "Continue"}
            </Button>
          ) : (
            <>
              {!photos.length && <span className="ml-auto text-xs text-muted-foreground">Add a photo to finish.</span>}
              <Button type="submit" disabled={!photos.length} className={cn(photos.length > 0 && "ml-auto")}><Check aria-hidden className="size-4" />Done</Button>
            </>
          )}
        </div>
      </form>
    </section>
  );
}

/** Registration or insurance that has run out, or soon will. */
function paperWarning(car: DriverCar) {
  const due = ([["registration", car.registrationExpiresAt], ["insurance", car.insuranceExpiresAt]] as const)
    .map(([what, iso]) => ({ what, iso, n: daysUntil(iso) }))
    .filter((d) => d.n <= WARN_DAYS)
    .sort((a, b) => a.n - b.n)[0];
  if (!due) return null;
  return {
    expired: due.n <= 0,
    text: due.n <= 0
      ? `The ${due.what} expired on ${dateLabel(due.iso)}. Update it with the new card's details.`
      : `The ${due.what} expires on ${dateLabel(due.iso)}. Update it once you have the new card.`,
  };
}

function Cover({ photo, name, onAdd }: { photo?: Pic; name: string; onAdd?: () => void }) {
  if (photo) {
    return (
      <div className="relative aspect-[4/3] w-full shrink-0 overflow-hidden rounded-xl bg-muted sm:w-44">
        <VehiclePhoto src={photo.src} alt={name} sizes="(min-width: 640px) 11rem, 90vw" />
      </div>
    );
  }
  return (
    <button
      type="button" onClick={onAdd}
      className="grid aspect-[4/3] w-full shrink-0 place-items-center content-center gap-1 rounded-xl border border-dashed text-xs text-muted-foreground outline-none transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring/50 sm:w-44"
    >
      <Camera aria-hidden className="size-5" />Add photos
    </button>
  );
}

/** Saved, waiting for a fleet to add it. The driver can still change or take it back. */
function WaitingCar({ car, photos, fleets, applying, onEdit, onPhotos }: { car: DriverCar; photos: Pic[]; fleets: string[]; applying?: boolean; onEdit: () => void; onPhotos: () => void }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [pending, start] = useTransition();
  const name = carName(car);
  const warning = paperWarning(car);
  const needsPhoto = photos.length === 0;

  const status = needsPhoto
    ? { label: "Needs a photo", text: "Add at least one photo to finish. Fleets see your car once it has one." }
    : applying
      ? { label: "In your application", text: "Our team checks it with your application to drive for yourself, usually within a day." }
      : fleets.length
      ? { label: "Waiting for your fleet", text: `${andList(fleets)} can see it now. Once they add it, our team checks it, usually within a day.` }
      : { label: "Waiting for a fleet", text: "Join your fleet with their invitation or invite code. They see your car as soon as you join." };

  function remove() {
    start(async () => {
      const res = await removeDriverCar();
      if (!res.ok) return void toast.error(res.error);
      toast.success("Car removed");
      router.refresh();
    });
  }

  return (
    <section className={card}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[15px] font-semibold tracking-tight">Your car</h2>
        <span className={cn(pill, needsPhoto ? "bg-destructive/10 text-destructive" : amber)}>{status.label}</span>
      </div>
      <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-start">
        <Cover photo={photos[0]} name={name} onAdd={onPhotos} />
        <div className="min-w-0 flex-1">
          <p className="font-medium">{name}</p>
          <p className="mt-1 text-sm text-muted-foreground">{status.text}</p>
          {photos.length > 1 && <p className="mt-1 text-xs text-muted-foreground">{photos.length} photos</p>}
        </div>
      </div>
      {warning && (
        <p role="status" className={cn("mt-4 flex items-start gap-2 rounded-xl p-3 text-sm", warning.expired ? "bg-destructive/10 text-destructive" : amber)}>
          <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" />{warning.text}
        </p>
      )}
      <CarFacts car={car} />
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t pt-4">
        {confirming ? (<>
          <span className="text-sm">Remove your car? Its details and photos are deleted.</span>
          <Button type="button" variant="destructive" disabled={pending} onClick={remove}>
            {pending ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Trash2 aria-hidden className="size-4" />}Remove
          </Button>
          <Button type="button" variant="ghost" disabled={pending} onClick={() => setConfirming(false)}>Keep it</Button>
        </>) : (<>
          {needsPhoto && <Button type="button" onClick={onPhotos}><Camera aria-hidden className="size-4" />Add photos</Button>}
          <Button type="button" variant="outline" onClick={onEdit}><Pencil aria-hidden className="size-4" />Edit details</Button>
          {!needsPhoto && <Button type="button" variant="outline" onClick={onPhotos}><Camera aria-hidden className="size-4" />Photos</Button>}
          <Button type="button" variant="ghost" className="ml-auto text-destructive hover:text-destructive" onClick={() => setConfirming(true)}>
            <Trash2 aria-hidden className="size-4" />Remove
          </Button>
        </>)}
      </div>
    </section>
  );
}

/** A fleet added it: it's theirs to change now. */
function AddedCar({ car, photos, driverApproved }: { car: DriverCar; photos: Pic[]; driverApproved: boolean }) {
  const added = car.vehicle!;
  const fleet = added.provider.displayName;
  const ready = BOOKABLE.includes(added.status);
  const text = ready
    ? driverApproved
      ? `It's in ${fleet} and ready for your rides.`
      : `It's approved and in ${fleet}. You can take rides with it once your driver profile is approved too.`
    : added.status === "PENDING_VERIFICATION"
      ? `${fleet} added it. Our team is checking it now, usually within a day.`
      : added.status === "REJECTED"
        ? `Our team couldn't approve it${added.statusNote ? `: ${added.statusNote}` : "."} Ask ${fleet} to fix its details.`
        : `It's in ${fleet}. Ask them about its status.`;
  return (
    <section className={card}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[15px] font-semibold tracking-tight">Your car</h2>
        <span className={cn(pill, ready ? "bg-primary/15 text-brand-ink" : added.status === "REJECTED" ? "bg-destructive/10 text-destructive" : amber)}>
          {VEHICLE_STATUS[added.status]}
        </span>
      </div>
      <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-start">
        {photos[0] && <Cover photo={photos[0]} name={carName(car)} />}
        <div className="min-w-0 flex-1">
          <p className="font-medium">{carName(car)}</p>
          <p className="mt-1 text-sm text-muted-foreground">{text}</p>
        </div>
      </div>
      <CarFacts car={car} />
      <p className="mt-4 text-xs text-muted-foreground">To change its details or photos, ask {fleet}.</p>
    </section>
  );
}
