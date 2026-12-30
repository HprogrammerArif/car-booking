"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { AlertTriangle, ArrowDown, ArrowUp, ArrowUpRight, Check, CircleCheck, Copy, Eye, EyeOff, ImagePlus, Landmark, Loader2, Minus, Plus, RotateCcw, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ACCENTS, type Accent } from "@/lib/accent";
import { AIRPORTS } from "@/lib/airports";
import { acceptInvitation, addDriverCar, addVehicle, removeDriverCar, saveDriverCar, updateHourlySettings, updateChildSeatFee, updatePickupSettings, assignVehicle, inviteDriver, renewPapers, updateCompany, updateVehicle, setDriverPay, updateLicense, updatePaymentSettings, updateCancellationPolicy, updatePricing, updateTrustFacts, updateAccentColor, updateCategoryDisplay, uploadCategoryImage, removeCategoryImage, createCategory, setCategoryActive, stripeLink, refreshPayouts, setDriverPayOnline, type Result } from "@/lib/dashboards/actions";
import type { CarDetails, DriverCar, DriverCarOffer } from "@/lib/api/types";
import type { CategoryDisplay, CompanyValues, PanelForm, PapersVehicle, PaymentSettings, PayoutRole, PricingCategory, StripeConnectState } from "@/lib/dashboards/types";
import { isLocalUrl } from "@/lib/catalog-shared";
import { money, VEHICLE_STATUS } from "@/lib/format";
import { cn } from "@/lib/utils";
import { FixedRoutesForm } from "./fixed-routes-form";
import { AccountForm } from "./account-form";
import { ScheduleCard } from "./schedule-card";
import { OpenJobsCard } from "./admin-ride-tools";
import { PHOTO_MAX_BYTES, PHOTO_TYPES, shrinkPhoto } from "@/lib/photo-shrink";

const card = "rounded-2xl bg-card p-5 ring-1 ring-foreground/5";
const selectClass = "h-9 w-full rounded-lg border border-input bg-background shadow-xs px-2.5 text-sm outline-none hover:border-foreground/30 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

/** Runs a form's server action, shows the outcome and refreshes the dashboard. */
function useSubmit() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const [fields, setFields] = useState<Record<string, string>>({});
  function submit<T>(fn: () => Promise<Result<T>>, success: string, then?: (data?: T) => void) {
    setError(undefined);
    setFields({});
    start(async () => {
      const res = await fn();
      if (!res.ok) {
        setError(res.error);
        setFields(res.fields ?? {});
        toast.error(res.error);
        return;
      }
      toast.success(success);
      then?.(res.data);
      router.refresh();
    });
  }
  return { pending, error, fields, submit };
}

function Problem({ text }: { text?: string }) {
  return text ? <p role="alert" className="text-sm text-destructive">{text}</p> : null;
}

function InviteForm() {
  const { pending, error, submit } = useSubmit();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState<{ token: string; email: string } | null>(null);
  const [copied, setCopied] = useState(false);

  return (
    <section className={card}>
      <h2 className="text-[15px] font-semibold tracking-tight">Invite a driver</h2>
      <p className="mt-1 text-sm text-muted-foreground">They sign up as a driver with this email, then enter the code under Fleets in their dashboard.</p>
      <form
        className="mt-4 flex flex-col gap-2 sm:flex-row"
        onSubmit={(e) => { e.preventDefault(); submit(() => inviteDriver(email), "Invitation created", (d) => { if (d) setSent(d); setEmail(""); }); }}
      >
        <Label htmlFor="invite-email" className="sr-only">Driver&apos;s email</Label>
        <Input id="invite-email" type="email" required placeholder="driver@example.com" value={email} onChange={(e) => setEmail(e.target.value)} className="h-9 flex-1" />
        <Button type="submit" disabled={pending}>{pending && <Loader2 aria-hidden className="size-4 animate-spin" />}Send invitation</Button>
      </form>
      <Problem text={error} />
      {sent && (
        <div className="mt-4 space-y-2 rounded-xl bg-primary/10 p-4 text-sm">
          <p>Email sending isn&apos;t live yet, so pass this code to <strong>{sent.email}</strong>. It works once and expires in 7 days; we can&apos;t show it again.</p>
          <div className="flex items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded-lg bg-background px-2.5 py-1.5 font-mono text-xs">{sent.token}</code>
            <Button
              type="button" size="sm" variant="outline"
              onClick={async () => { await navigator.clipboard.writeText(sent.token); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
            >
              {copied ? <Check aria-hidden className="size-3.5" /> : <Copy aria-hidden className="size-3.5" />}{copied ? "Copied" : "Copy"}
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}

function InviteCodeForm() {
  const { pending, error, submit } = useSubmit();
  const [code, setCode] = useState("");
  return (
    <section className={card}>
      <h2 className="text-[15px] font-semibold tracking-tight">Join a fleet</h2>
      <p className="mt-1 text-sm text-muted-foreground">Enter the invitation code the fleet gave you. It must have been sent to the email you signed up with.</p>
      <form className="mt-4 flex flex-col gap-2 sm:flex-row" onSubmit={(e) => { e.preventDefault(); submit(() => acceptInvitation(code), "You joined the fleet", () => setCode("")); }}>
        <Label htmlFor="invite-code" className="sr-only">Invitation code</Label>
        <Input id="invite-code" required autoComplete="off" placeholder="Invitation code" value={code} onChange={(e) => setCode(e.target.value)} className="h-9 flex-1 font-mono" />
        <Button type="submit" disabled={pending}>{pending && <Loader2 aria-hidden className="size-4 animate-spin" />}Join</Button>
      </form>
      <Problem text={error} />
    </section>
  );
}

function AssignForm({ vehicles, drivers }: { vehicles: { id: string; label: string }[]; drivers: { id: string; label: string }[] }) {
  const { pending, error, submit } = useSubmit();
  const [vehicleId, setVehicleId] = useState("");
  const [driverId, setDriverId] = useState("");
  if (!vehicles.length || !drivers.length) {
    return (
      <section className={card}>
        <h2 className="text-[15px] font-semibold tracking-tight">Assign a vehicle</h2>
        <p className="mt-1 text-sm text-muted-foreground">{!vehicles.length ? "Add a vehicle first." : "Invite a driver first."}</p>
      </section>
    );
  }
  return (
    <section className={card}>
      <h2 className="text-[15px] font-semibold tracking-tight">Assign a vehicle</h2>
      <form className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end" onSubmit={(e) => { e.preventDefault(); submit(() => assignVehicle(vehicleId, driverId), "Vehicle assigned"); }}>
        <div className="space-y-1.5">
          <Label htmlFor="assign-vehicle">Vehicle</Label>
          <select id="assign-vehicle" required className={selectClass} value={vehicleId} onChange={(e) => setVehicleId(e.target.value)}>
            <option value="">Choose a vehicle</option>
            {vehicles.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="assign-driver">Driver</Label>
          <select id="assign-driver" required className={selectClass} value={driverId} onChange={(e) => setDriverId(e.target.value)}>
            <option value="">Choose a driver</option>
            {drivers.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
          </select>
        </div>
        <Button type="submit" disabled={pending}>{pending && <Loader2 aria-hidden className="size-4 animate-spin" />}Assign</Button>
      </form>
      <Problem text={error} />
    </section>
  );
}

function CompensationForm({ percent, online }: { percent: number | null; online: boolean | null }) {
  const { pending, error, submit } = useSubmit();
  const [value, setValue] = useState(percent === null ? "" : String(percent));
  // Shows the new choice while it saves; falls back to the saved one if saving fails.
  const [want, setWant] = useState<boolean | null>(null);
  const paying = pending && want !== null ? want : (online ?? true);
  const toggle = () => {
    const next = !paying;
    setWant(next);
    submit(() => setDriverPayOnline(next), next ? "Drivers will be paid through Stripe" : "You'll pay drivers yourself");
  };
  return (
    <section className={card}>
      <h2 className="text-[15px] font-semibold tracking-tight">Driver pay</h2>
      <p className="mt-1 text-sm text-muted-foreground">The share of your company&apos;s part of each fare (the fare after Rezerve&apos;s commission) that goes to the driver. Drivers see it as estimated pay on each job. Tips always go straight to the driver.</p>
      {online !== null && (
        <label className="mt-4 flex cursor-pointer items-start gap-3">
          <button
            type="button" role="switch" aria-checked={paying} onClick={toggle} disabled={pending}
            className={cn("relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-60", paying ? "bg-primary" : "bg-muted-foreground/30")}
          >
            <span className={cn("absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform", paying && "translate-x-5")} />
          </button>
          <span className="text-sm">
            <span className="font-medium">Pay drivers through Rezerve</span>
            <span className="block text-muted-foreground">
              {paying
                ? `When a ride is completed, ${value ? `${value}%` : "the driver's percentage"} of your share goes to the driver's Stripe account and the rest to yours.`
                : "Off: your full share comes to you, and you pay drivers yourself (for example in cash)."}
            </span>
          </span>
        </label>
      )}
      <form className="mt-4 flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); setWant(null); submit(() => setDriverPay(Number(value)), "Driver pay updated"); }}>
        <div className="space-y-1.5">
          <Label htmlFor="pay-percent">Percent</Label>
          <div className="flex items-center gap-2">
            <Input id="pay-percent" type="number" inputMode="decimal" min={0} max={100} step={0.5} required value={value} onChange={(e) => setValue(e.target.value)} className="h-9 w-28" />
            <span className="text-sm text-muted-foreground">%</span>
          </div>
        </div>
        <Button type="submit" disabled={pending}>{pending && <Loader2 aria-hidden className="size-4 animate-spin" />}Save</Button>
      </form>
      <Problem text={error} />
    </section>
  );
}

const VEHICLE_FIELDS: { name: string; label: string; type?: string; placeholder?: string; span?: boolean; upper?: boolean }[] = [
  { name: "make", label: "Make", placeholder: "Toyota" },
  { name: "model", label: "Model", placeholder: "Camry" },
  { name: "year", label: "Year", type: "number" },
  { name: "color", label: "Color", placeholder: "Black" },
  { name: "vin", label: "VIN", placeholder: "17 characters", span: true, upper: true },
  { name: "licensePlate", label: "License plate", upper: true },
  { name: "registrationState", label: "Registration state", placeholder: "DC", upper: true },
  { name: "registrationExpiresAt", label: "Registration expires", type: "date" },
  { name: "passengerCapacity", label: "Passenger seats", type: "number" },
  { name: "luggageCapacity", label: "Luggage (bags)", type: "number" },
  { name: "insuranceProvider", label: "Insurance company" },
  { name: "insurancePolicyNumber", label: "Policy number" },
  { name: "insuranceExpiresAt", label: "Insurance expires", type: "date" },
];

/**
 * Add a vehicle, or (with `vehicleId` and `initial`) edit one. Either way it
 * goes to admin review; an edited car returns to its details page.
 */
export function VehicleForm({ categories, vehicleId, initial }: {
  categories: { id: string; name: string; passengers: number }[];
  vehicleId?: string;
  initial?: Record<string, string>;
}) {
  const router = useRouter();
  const { pending, error, fields, submit } = useSubmit();
  const [formKey, setFormKey] = useState(0);
  const editing = !!vehicleId;

  return (
    <section className={card}>
      <h2 className="text-[15px] font-semibold tracking-tight">Vehicle details</h2>
      <form
        key={formKey}
        className="mt-4 grid gap-3 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          const values = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
          if (vehicleId) submit(() => updateVehicle(vehicleId, values), "Saved and sent for review", () => router.push(`/dashboard/provider/vehicles/${vehicleId}`));
          else submit(() => addVehicle(values), "Vehicle added and sent for review", () => setFormKey((k) => k + 1));
        }}
      >
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="v-categoryId">Vehicle class</Label>
          <select id="v-categoryId" name="categoryId" required className={selectClass} defaultValue={initial?.categoryId ?? ""}>
            <option value="" disabled>Choose a class</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name} (up to {c.passengers} riders)</option>)}
          </select>
          {fields.categoryId && <p className="text-xs text-destructive">{fields.categoryId}</p>}
        </div>
        {VEHICLE_FIELDS.map((f) => (
          <div key={f.name} className={cn("space-y-1.5", f.span && "sm:col-span-2")}>
            <Label htmlFor={`v-${f.name}`}>{f.label}</Label>
            <Input
              id={`v-${f.name}`} name={f.name} type={f.type ?? "text"} required placeholder={f.placeholder} defaultValue={initial?.[f.name]}
              aria-invalid={!!fields[f.name]} className={cn("h-9", f.upper && "uppercase")}
              {...(f.name === "year" ? { min: 1990, max: new Date().getFullYear() + 1 } : {})}
              {...(f.name.endsWith("Capacity") ? { min: f.name.startsWith("luggage") ? 0 : 1, max: 16 } : {})}
              {...(f.name.endsWith("ExpiresAt") ? { min: tomorrow() } : {})}
              {...(f.name === "registrationState" ? { maxLength: 2 } : {})}
            />
            {fields[f.name] && <p className="text-xs text-destructive">{fields[f.name]}</p>}
          </div>
        ))}
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <Button type="submit" disabled={pending}>{pending && <Loader2 aria-hidden className="size-4 animate-spin" />}{editing ? "Save and send for review" : "Add vehicle"}</Button>
          <Problem text={error} />
        </div>
      </form>
    </section>
  );
}

/** "Jul 18, 2027" from a YYYY-MM-DD (or ISO) date, as the API stores it. */
const dateLabel = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const carName = (c: Pick<CarDetails, "year" | "make" | "model">) => `${c.year} ${c.make} ${c.model}`;
/** "Metro and Zscence": names joined for a sentence. */
const andList = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0] ?? "");
const pill = "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium";
const BOOKABLE = ["APPROVED", "AVAILABLE", "ASSIGNED"];

/** A car's details at a glance: plate, seats, VIN and papers. */
function CarFacts({ car }: { car: CarDetails }) {
  const facts: [string, string, string?][] = [
    ["Plate", `${car.licensePlate} (${car.registrationState})`],
    ["Color", car.color],
    ["Fits", `${car.passengerCapacity} riders · ${car.luggageCapacity} bags`],
    ["VIN", car.vin, "font-mono text-[13px]"],
    ["Registration expires", dateLabel(car.registrationExpiresAt)],
    ["Insurance", `${car.insuranceProvider} · ${car.insurancePolicyNumber} · expires ${dateLabel(car.insuranceExpiresAt)}`],
  ];
  return (
    <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2.5 text-sm sm:grid-cols-3">
      {facts.map(([k, v, cls]) => (
        <div key={k} className={cn(k === "Insurance" && "col-span-2", k === "VIN" && "col-span-2 sm:col-span-1")}>
          <dt className="text-xs text-muted-foreground">{k}</dt>
          <dd className={cn("mt-0.5", cls)}>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * The driver's own car. They describe it once; the fleets they work with see
 * it and add it in one click. Once added, the fleet keeps its details.
 */
function OwnCarForm({ car, fleets, driverApproved }: { car: DriverCar | null; fleets: string[]; driverApproved: boolean }) {
  const { pending, error, fields, submit } = useSubmit();
  const [open, setOpen] = useState(false);
  const added = car?.vehicle;

  if (added) {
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
          <span className={cn(pill, ready ? "bg-primary/15 text-brand-ink" : added.status === "REJECTED" ? "bg-destructive/10 text-destructive" : "bg-amber-500/15 text-amber-700 dark:text-amber-400")}>
            {VEHICLE_STATUS[added.status]}
          </span>
        </div>
        <p className="mt-3 font-medium">{carName(car)}</p>
        <p className="mt-1 text-sm text-muted-foreground">{text}</p>
        <CarFacts car={car} />
        <p className="mt-4 text-xs text-muted-foreground">To change its details, ask {fleet}.</p>
      </section>
    );
  }

  if (!open) {
    return (
      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[15px] font-semibold tracking-tight">{car ? "Your car" : "Drive your own car?"}</h2>
          {car && <span className={cn(pill, "bg-amber-500/15 text-amber-700 dark:text-amber-400")}>Waiting for your fleet</span>}
        </div>
        {car ? (<>
          <p className="mt-3 font-medium">{carName(car)}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {fleets.length
              ? `${andList(fleets)} can see it now. Once they add it, our team checks it and it's ready for your rides.`
              : "Join your fleet with their invitation code. They'll see your car as soon as you join."}
          </p>
          <CarFacts car={car} />
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(true)}>Edit details</Button>
            <Button type="button" variant="ghost" disabled={pending} className="text-destructive hover:text-destructive" onClick={() => submit(() => removeDriverCar(), "Car removed")}>
              {pending && <Loader2 aria-hidden className="size-4 animate-spin" />}Remove
            </Button>
            <Problem text={error} />
          </div>
        </>) : (<>
          <p className="mt-1 text-sm text-muted-foreground">Add your car&apos;s details once. Your fleet adds it to their account in one click, so you don&apos;t have to send them anything.</p>
          <Button type="button" className="mt-4" onClick={() => setOpen(true)}><Plus aria-hidden className="size-4" />Add your car</Button>
        </>)}
      </section>
    );
  }

  return (
    <section className={card}>
      <h2 className="text-[15px] font-semibold tracking-tight">{car ? "Edit your car" : "Add your car"}</h2>
      <p className="mt-1 text-sm text-muted-foreground">Use the details on your registration and insurance card. Your fleet picks the vehicle class.</p>
      <form
        className="mt-4 grid gap-3 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          const values = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
          submit(() => saveDriverCar(values), car ? "Car saved" : "Car added. Your fleet can see it now.", () => setOpen(false));
        }}
      >
        {VEHICLE_FIELDS.map((f) => (
          <div key={f.name} className={cn("space-y-1.5", f.span && "sm:col-span-2")}>
            <Label htmlFor={`own-${f.name}`}>{f.label}</Label>
            <Input
              id={`own-${f.name}`} name={f.name} type={f.type ?? "text"} required placeholder={f.placeholder}
              defaultValue={car ? String(car[f.name as keyof CarDetails]).slice(0, f.type === "date" ? 10 : undefined) : undefined}
              aria-invalid={!!fields[f.name]} className={cn("h-9", f.upper && "uppercase")}
              {...(f.name === "year" ? { min: 1990, max: new Date().getFullYear() + 1 } : {})}
              {...(f.name.endsWith("Capacity") ? { min: f.name.startsWith("luggage") ? 0 : 1, max: 16 } : {})}
              {...(f.name.endsWith("ExpiresAt") ? { min: tomorrow() } : {})}
              {...(f.name === "registrationState" ? { maxLength: 2 } : {})}
            />
            {fields[f.name] && <p className="text-xs text-destructive">{fields[f.name]}</p>}
          </div>
        ))}
        <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
          <Button type="submit" disabled={pending}>{pending && <Loader2 aria-hidden className="size-4 animate-spin" />}{car ? "Save car" : "Add car"}</Button>
          <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          <Problem text={error} />
        </div>
      </form>
    </section>
  );
}

/** Our drivers' own cars: check the details, pick a class, add. */
function DriverCarsForm({ cars, categories }: { cars: DriverCarOffer[]; categories: { id: string; name: string; passengers: number }[] }) {
  return (
    <section className={cn(card, "ring-2 ring-brand-ink/30")}>
      <h2 className="text-[15px] font-semibold tracking-tight">Cars from your drivers</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Your drivers entered these themselves, so there&apos;s nothing to type. Check the details, pick a class and add the car. It&apos;s assigned to that driver, and our team reviews it before its first ride.
      </p>
      <ul className="mt-4 space-y-3">
        {cars.map((c) => <DriverCarRow key={c.id} car={c} categories={categories} />)}
      </ul>
    </section>
  );
}

function DriverCarRow({ car, categories }: { car: DriverCarOffer; categories: { id: string; name: string; passengers: number }[] }) {
  const { pending, error, submit } = useSubmit();
  const [categoryId, setCategoryId] = useState("");
  const driver = car.driver.user.name;
  const select = `dc-${car.id}`;
  return (
    <li className="rounded-xl p-4 ring-1 ring-foreground/10">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="font-medium">{carName(car)}</p>
        <p className="text-sm text-muted-foreground">
          From {driver}{car.driver.verificationStatus === "PENDING" && " · driver profile in review"}
        </p>
      </div>
      <CarFacts car={car} />
      <form
        className="mt-4 flex flex-col gap-2 border-t pt-4 sm:flex-row sm:items-end"
        onSubmit={(e) => { e.preventDefault(); submit(() => addDriverCar(car.id, categoryId), `Added. It's assigned to ${driver} and waiting for review.`); }}
      >
        <div className="flex-1 space-y-1.5">
          <Label htmlFor={select}>Vehicle class</Label>
          <select id={select} required value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={selectClass}>
            <option value="" disabled>Choose a class</option>
            {categories.map((k) => (
              <option key={k.id} value={k.id}>{k.name} (up to {k.passengers} riders){k.passengers > car.passengerCapacity ? " · needs more seats" : ""}</option>
            ))}
          </select>
        </div>
        <Button type="submit" disabled={pending}>{pending ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Plus aria-hidden className="size-4" />}Add to fleet</Button>
      </form>
      <Problem text={error} />
    </li>
  );
}

/** Tomorrow as YYYY-MM-DD (UTC, like the API): the earliest expiry date it accepts. */
const tomorrow = () => new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);

function PapersCard({ vehicle: v }: { vehicle: PapersVehicle }) {
  const { pending, error, fields, submit } = useSubmit();
  const field = (name: keyof PapersVehicle, label: string, type = "text") => (
    <div className="space-y-1.5">
      <Label htmlFor={`p-${v.id}-${name}`}>{label}</Label>
      <Input
        id={`p-${v.id}-${name}`} name={name} type={type} required defaultValue={String(v[name] ?? "")}
        {...(type === "date" ? { min: tomorrow() } : {})}
        aria-invalid={!!fields[name]} className="h-9"
      />
      {fields[name] && <p className="text-xs text-destructive">{fields[name]}</p>}
    </div>
  );
  return (
    <section className={cn(card, v.due?.expired && "ring-destructive/40")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[15px] font-semibold tracking-tight">{v.label}</h2>
        <span className={cn(
          "flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium",
          !v.due ? "bg-primary/15 text-brand-ink" : v.due.expired ? "bg-destructive/10 text-destructive" : "bg-amber-500/15 text-amber-700 dark:text-amber-400",
        )}>
          {v.due && <AlertTriangle aria-hidden className="size-3.5" />}{v.due?.label ?? "Papers current"}
        </span>
      </div>
      <form
        className="mt-4 grid gap-3 sm:grid-cols-2"
        onSubmit={(e) => { e.preventDefault(); submit(() => renewPapers(v.id, Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>), "Papers updated"); }}
      >
        {field("registrationExpiresAt", "Registration expires", "date")}
        {field("insuranceExpiresAt", "Insurance expires", "date")}
        {field("insuranceProvider", "Insurance company")}
        {field("insurancePolicyNumber", "Policy number")}
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <Button type="submit" disabled={pending}>{pending && <Loader2 aria-hidden className="size-4 animate-spin" />}Save papers</Button>
          <Problem text={error} />
        </div>
      </form>
    </section>
  );
}

const COMPANY_FIELDS: { name: keyof CompanyValues; label: string; placeholder?: string; span?: boolean; upper?: boolean }[] = [
  { name: "displayName", label: "Company name (shown to riders)" },
  { name: "legalName", label: "Legal name", placeholder: "As registered with the state" },
  { name: "ein", label: "EIN", placeholder: "12-3456789" },
  { name: "phone", label: "Phone", placeholder: "+12025550123" },
  { name: "addressLine", label: "Street address", span: true },
  { name: "city", label: "City" },
  { name: "state", label: "State", placeholder: "DC", upper: true },
  { name: "postalCode", label: "ZIP code" },
];

function CompanyForm({ values, status }: { values: CompanyValues; status: string }) {
  const { pending, error, fields, submit } = useSubmit();
  return (
    <section className={cn(card, status === "REJECTED" && "ring-destructive/40")}>
      <h2 className="text-[15px] font-semibold tracking-tight">Company registration</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {status === "REJECTED"
          ? "Correct your details and save to send the company for review again."
          : "Changing the legal name or EIN after approval sends the company back for review."}
      </p>
      <form
        className="mt-4 grid gap-3 sm:grid-cols-2"
        onSubmit={(e) => { e.preventDefault(); submit(() => updateCompany(Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>), status === "REJECTED" ? "Details saved and sent for review" : "Details saved"); }}
      >
        {COMPANY_FIELDS.map((f) => (
          <div key={f.name} className={cn("space-y-1.5", f.span && "sm:col-span-2")}>
            <Label htmlFor={`c-${f.name}`}>{f.label}</Label>
            <Input
              id={`c-${f.name}`} name={f.name} defaultValue={values[f.name]} placeholder={f.placeholder}
              maxLength={f.name === "state" ? 2 : undefined} disabled={status === "SUSPENDED"}
              aria-invalid={!!fields[f.name]} className={cn("h-9", f.upper && "uppercase")}
            />
            {fields[f.name] && <p className="text-xs text-destructive">{fields[f.name]}</p>}
          </div>
        ))}
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <Button type="submit" disabled={pending || status === "SUSPENDED"}>{pending && <Loader2 aria-hidden className="size-4 animate-spin" />}Save details</Button>
          <Problem text={error} />
        </div>
      </form>
    </section>
  );
}

function PapersForm({ vehicles }: { vehicles: PapersVehicle[] }) {
  if (!vehicles.length) return <section className={card}><p className="text-sm text-muted-foreground">No vehicles yet. Add one under Add vehicle.</p></section>;
  return <div className="grid gap-5 lg:grid-cols-2">{vehicles.map((v) => <PapersCard key={v.id} vehicle={v} />)}</div>;
}

function LicenseForm({ licenseNumber, licenseState, licenseExpiresAt }: { licenseNumber: string; licenseState: string; licenseExpiresAt: string }) {
  const { pending, error, fields, submit } = useSubmit();
  return (
    <section className={card}>
      <h2 className="text-[15px] font-semibold tracking-tight">Driver&apos;s license</h2>
      <p className="mt-1 text-sm text-muted-foreground">Changing these after a decision sends your profile back for review.</p>
      <form
        className="mt-4 grid gap-3 sm:grid-cols-[1fr_6rem_11rem_auto] sm:items-end"
        onSubmit={(e) => { e.preventDefault(); submit(() => updateLicense(Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>), "License details saved"); }}
      >
        <div className="space-y-1.5">
          <Label htmlFor="l-number">License number</Label>
          <Input id="l-number" name="licenseNumber" required defaultValue={licenseNumber} aria-invalid={!!fields.licenseNumber} className="h-9" />
          {fields.licenseNumber && <p className="text-xs text-destructive">{fields.licenseNumber}</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="l-state">State</Label>
          <Input id="l-state" name="licenseState" required maxLength={2} defaultValue={licenseState} aria-invalid={!!fields.licenseState} className="h-9 uppercase" />
          {fields.licenseState && <p className="text-xs text-destructive">{fields.licenseState}</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="l-expires">Expires</Label>
          <Input id="l-expires" name="licenseExpiresAt" type="date" required defaultValue={licenseExpiresAt} aria-invalid={!!fields.licenseExpiresAt} className="h-9" />
          {fields.licenseExpiresAt && <p className="text-xs text-destructive">{fields.licenseExpiresAt}</p>}
        </div>
        <Button type="submit" disabled={pending}>{pending && <Loader2 aria-hidden className="size-4 animate-spin" />}Save</Button>
      </form>
      <Problem text={error} />
    </section>
  );
}

/** Matches the API: each band is this many km wide. */
const BAND_KM = 50;
const EXAMPLE_KM = 120;
const toDollars = (cents: number) => (cents / 100).toFixed(2);
const toCents = (v: string) => Math.round((Number(v) || 0) * 100);

/** Same rule as the API: each 50 km band at its own rate; the last rate applies beyond. */
function exampleFareCents(base: number, minimum: number, bands: number[], km: number) {
  let total = base;
  for (let i = 0, from = 0; from < km; i++, from += BAND_KM) {
    const last = i >= bands.length - 1;
    total += bands[Math.min(i, bands.length - 1)] * (last ? km - from : Math.min(BAND_KM, km - from));
    if (last) break;
  }
  return Math.max(Math.round(total), minimum);
}

function PricingCard({ category, lastShown }: { category: PricingCategory; lastShown: boolean }) {
  const { pending, error, submit } = useSubmit();
  const visibility = useSubmit();
  const [baseFare, setBaseFare] = useState(toDollars(category.baseFareCents));
  const [minimumFare, setMinimumFare] = useState(toDollars(category.minimumFareCents));
  const [bands, setBands] = useState(category.perKmBandCents.map(toDollars));
  const [hourlyRate, setHourlyRate] = useState(category.hourlyRateCents ? toDollars(category.hourlyRateCents) : "");
  const example = exampleFareCents(toCents(baseFare), toCents(minimumFare), bands.map(toCents), EXAMPLE_KM);
  const field = `${category.id}-`;

  return (
    <section id={`class-${category.id}`} className={cn(card, "scroll-mt-4")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <h2 className="truncate text-[15px] font-semibold tracking-tight">{category.name}</h2>
          {!category.active && <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">Hidden from riders</span>}
        </div>
        <Button
          type="button" size="sm" variant="outline" className="h-8 text-xs"
          disabled={visibility.pending || (category.active && lastShown)}
          title={category.active && lastShown ? "Riders need at least one class to book" : undefined}
          onClick={() => visibility.submit(() => setCategoryActive(category.id, !category.active), category.active ? `${category.name} is hidden from riders` : `${category.name} is now shown to riders`)}
        >
          {visibility.pending ? <Loader2 aria-hidden className="size-3.5 animate-spin" /> : category.active ? <EyeOff aria-hidden className="size-3.5" /> : <Eye aria-hidden className="size-3.5" />}
          {category.active ? "Hide from riders" : "Show to riders"}
        </Button>
      </div>
      <CategoryDisplayForm id={category.id} name={category.name} display={category.display} />
      <h3 className="mt-6 border-t pt-5 text-sm font-semibold">Prices</h3>
      <form
        className="mt-3 space-y-4"
        onSubmit={(e) => { e.preventDefault(); submit(() => updatePricing(category.id, { baseFare, minimumFare, bands, hourlyRate }), `${category.name} prices saved`); }}
      >
        <div className="grid grid-cols-2 gap-3">
          <MoneyInput id={`${field}base`} label="Base fare" value={baseFare} onChange={setBaseFare} max={500} />
          <MoneyInput id={`${field}min`} label="Minimum fare" value={minimumFare} onChange={setMinimumFare} max={500} />
        </div>

        <fieldset className="space-y-2">
          <legend className="mb-2 text-sm font-medium">Rate per km</legend>
          {bands.map((v, i) => {
            const last = i === bands.length - 1;
            return (
              <div key={i} className="grid grid-cols-[8.5rem_1fr] items-center gap-3">
                <Label htmlFor={`${field}band-${i}`} className="font-mono text-xs text-muted-foreground">
                  {i * BAND_KM}–{last ? "∞" : (i + 1) * BAND_KM} km
                </Label>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">$</span>
                  <Input
                    id={`${field}band-${i}`} type="number" inputMode="decimal" min={0} max={20} step={0.01} required value={v}
                    onChange={(e) => setBands((b) => b.map((x, j) => (j === i ? e.target.value : x)))}
                    className="h-9 w-28"
                  />
                  <span className="text-sm text-muted-foreground">/km</span>
                </div>
              </div>
            );
          })}
          <div className="flex flex-wrap gap-2 pt-1">
            <Button type="button" size="sm" variant="outline" disabled={bands.length >= 20} onClick={() => setBands((b) => [...b, b[b.length - 1]])}>
              <Plus aria-hidden className="size-3.5" />Add band
            </Button>
            <Button type="button" size="sm" variant="outline" disabled={bands.length <= 1} onClick={() => setBands((b) => b.slice(0, -1))}>
              <Minus aria-hidden className="size-3.5" />Remove last band
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            The last rate applies to every km beyond {(bands.length - 1) * BAND_KM} km.
          </p>
        </fieldset>

        <div className="space-y-1.5 border-t pt-4">
          <Label htmlFor={`${field}hourly`}>By the hour</Label>
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">$</span>
            <Input id={`${field}hourly`} type="number" inputMode="decimal" min={1} max={1000} step={0.01} value={hourlyRate} onChange={(e) => setHourlyRate(e.target.value)} placeholder="Not offered" className="h-9 w-28" />
            <span className="text-sm text-muted-foreground">/hour</span>
          </div>
          <p className="text-xs text-muted-foreground">{hourlyRate ? `4 hours: ${money(Math.round(Number(hourlyRate) * 100) * 4)}.` : "Leave blank to not offer this class by the hour."}</p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          <p className="text-sm text-muted-foreground">
            A {EXAMPLE_KM} km one-way ride: <span className="font-medium text-foreground">{money(example)}</span>
          </p>
          <Button type="submit" disabled={pending}>{pending && <Loader2 aria-hidden className="size-4 animate-spin" />}Save</Button>
        </div>
        <Problem text={error} />
      </form>
    </section>
  );
}

/** The photo and text riders see for a class on the website. */
function CategoryDisplayForm({ id, name, display }: { id: string; name: string; display: CategoryDisplay }) {
  const { pending, error, submit } = useSubmit();
  const photo = useSubmit();
  const [values, setValues] = useState({
    name, description: display.description, examples: display.examples, etaLabel: display.etaLabel,
    passengers: String(display.passengers), luggage: String(display.luggage),
    imageAlt: display.imageAlt, photoCredit: display.photoCredit,
  });
  const [preview, setPreview] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string>();
  const set = (k: keyof typeof values) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setValues((v) => ({ ...v, [k]: e.target.value }));
  const field = `${id}-display-`;
  const src = preview ?? display.imageSrc;

  async function choose(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0];
    e.target.value = "";
    setPhotoError(undefined);
    if (!picked) return;
    if (!PHOTO_TYPES.includes(picked.type)) return setPhotoError("Choose a JPEG, PNG or WebP photo.");
    const file = await shrinkPhoto(picked);
    if (file.size > PHOTO_MAX_BYTES) return setPhotoError("That photo is over 4 MB, even after shrinking. Try a smaller one.");
    const url = URL.createObjectURL(file);
    setPreview(url);
    const form = new FormData();
    form.set("file", file);
    photo.submit(() => uploadCategoryImage(id, form), `${name} photo updated`, () => setPreview(null));
  }

  return (
    <div>
      <h3 className="text-sm font-semibold">On the website</h3>
      <div className="mt-3 space-y-4">
        <div className="flex items-start gap-4">
          <div className="relative aspect-[16/10] w-44 shrink-0 overflow-hidden rounded-lg border bg-muted">
            {/* eslint-disable-next-line @next/next/no-img-element -- previews are blob: URLs; local API photos can't go through the optimizer */}
            {preview || isLocalUrl(src) ? <img src={src} alt="" className="size-full object-cover" /> : <Image src={src} alt="" fill sizes="176px" className="object-cover" />}
            {photo.pending && <span className="absolute inset-0 grid place-items-center bg-black/40"><Loader2 aria-hidden className="size-5 animate-spin text-white" /></span>}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap gap-1.5">
              <label className={cn("inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium hover:bg-muted focus-within:ring-2 focus-within:ring-ring", photo.pending && "pointer-events-none opacity-50")}>
                <ImagePlus aria-hidden className="size-3.5" />{display.uploaded ? "Replace" : "Upload"} photo
                <input type="file" accept={PHOTO_TYPES.join(",")} className="sr-only" onChange={choose} disabled={photo.pending} />
              </label>
              {display.uploaded && (
                <Button type="button" size="sm" variant="ghost" className="h-8 px-2 text-xs" disabled={photo.pending} onClick={() => photo.submit(() => removeCategoryImage(id), `${name} is back to its built-in photo`)}>
                  <Trash2 aria-hidden className="size-3.5" />Remove
                </Button>
              )}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              {display.uploaded ? "Showing your uploaded photo." : "Showing the built-in photo."} JPEG, PNG or WebP up to 4 MB; wide landscape shots look best. Saved as soon as you pick it.
            </p>
            <Problem text={photoError ?? photo.error} />
          </div>
        </div>

        <form
          className="space-y-3"
          onSubmit={(e) => { e.preventDefault(); submit(() => updateCategoryDisplay(id, values), `${values.name.trim() || name} details saved`); }}
        >
          <div className="space-y-1.5">
            <Label htmlFor={`${field}name`}>Class name</Label>
            <Input id={`${field}name`} required minLength={2} maxLength={60} value={values.name} onChange={set("name")} className="h-9" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${field}description`}>Description</Label>
            <textarea id={`${field}description`} required minLength={2} maxLength={300} rows={2} value={values.description} onChange={set("description")}
              className="w-full rounded-md border bg-transparent px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${field}examples`}>Example cars</Label>
            <Input id={`${field}examples`} maxLength={200} value={values.examples} onChange={set("examples")} placeholder="Toyota Camry, Honda Accord" className="h-9" />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor={`${field}passengers`}>Passengers</Label>
              <Input id={`${field}passengers`} type="number" min={1} max={16} required value={values.passengers} onChange={set("passengers")} className="h-9" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${field}luggage`}>Bags</Label>
              <Input id={`${field}luggage`} type="number" min={0} max={16} required value={values.luggage} onChange={set("luggage")} className="h-9" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${field}eta`}>Typical wait</Label>
              <Input id={`${field}eta`} maxLength={20} value={values.etaLabel} onChange={set("etaLabel")} placeholder="5 min" className="h-9" />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor={`${field}alt`}>Photo description</Label>
              <Input id={`${field}alt`} maxLength={200} value={values.imageAlt} onChange={set("imageAlt")} placeholder="A black SUV parked outside" className="h-9" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${field}credit`}>Photo credit (optional)</Label>
              <Input id={`${field}credit`} maxLength={100} value={values.photoCredit} onChange={set("photoCredit")} placeholder="Jane Doe / Unsplash" className="h-9" />
            </div>
          </div>
          <div className="flex justify-end">
            <Button type="submit" variant="outline" disabled={pending}>{pending && <Loader2 aria-hidden className="size-4 animate-spin" />}Save details</Button>
          </div>
          <Problem text={error} />
        </form>
      </div>
    </div>
  );
}

function MoneyInput({ id, label, value, onChange, max }: { id: string; label: string; value: string; onChange: (v: string) => void; max: number }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex items-center gap-2">
        <span className="text-sm text-muted-foreground">$</span>
        <Input id={id} type="number" inputMode="decimal" min={0} max={max} step={0.01} required value={value} onChange={(e) => onChange(e.target.value)} className="h-9" />
      </div>
    </div>
  );
}

/** Full fare upfront, or a deposit now and the balance on the same card after the ride. */
function PaymentsForm({ settings }: { settings: PaymentSettings }) {
  const { pending, error, submit } = useSubmit();
  const [partial, setPartial] = useState(settings.partialPaymentEnabled);
  const [percent, setPercent] = useState(String(settings.depositPercent));
  const [commission, setCommission] = useState(String(settings.commissionPercent ?? ""));
  const pct = Number(percent);
  const cut = settings.commissionPercent === undefined ? undefined : Number(commission);
  const example = 10000;
  const changed = partial !== settings.partialPaymentEnabled || pct !== settings.depositPercent || cut !== settings.commissionPercent;
  return (
    <section className={card}>
      <h2 className="text-[15px] font-semibold tracking-tight">Payments and commission</h2>
      <p className="mt-1 text-sm text-muted-foreground">Riders pay by card when they book. Applies to new bookings; booked rides keep the terms they were booked with.</p>
      {!settings.paymentsConnected && (
        <p className="mt-3 flex items-start gap-2 rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-300">
          <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" />
          Stripe isn&apos;t connected, so riders book without paying online. Add the Stripe keys to the API and the website to turn payments on.
        </p>
      )}
      <form className="mt-4 space-y-4" onSubmit={(e) => { e.preventDefault(); submit(() => updatePaymentSettings(partial, pct, cut), "Payment settings saved"); }}>
        <label className="flex cursor-pointer items-start gap-3">
          <button
            type="button" role="switch" aria-checked={partial} onClick={() => setPartial(!partial)}
            className={cn("relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition-colors", partial ? "bg-primary" : "bg-muted-foreground/30")}
          >
            <span className={cn("absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform", partial && "translate-x-5")} />
          </button>
          <span className="text-sm">
            <span className="font-medium">Partial payment</span>
            <span className="block text-muted-foreground">{partial ? "Riders pay a deposit when booking; the rest is charged to the same card when the ride ends." : "Off: riders pay the full fare when booking."}</span>
          </span>
        </label>
        {partial && (
          <div className="space-y-1.5">
            <Label htmlFor="deposit-percent">Deposit</Label>
            <div className="flex items-center gap-2">
              <Input id="deposit-percent" type="number" inputMode="numeric" min={10} max={90} step={1} required value={percent} onChange={(e) => setPercent(e.target.value)} className="h-9 w-24" />
              <span className="text-sm text-muted-foreground">% of the fare</span>
            </div>
            {pct >= 10 && pct <= 90 && <p className="text-xs text-muted-foreground">On a {money(example)} ride: {money(Math.round(example * pct / 100))} when booking, {money(example - Math.round(example * pct / 100))} after the ride. Cancellation fees are set under Cancellation policy below.</p>}
          </div>
        )}
        {cut !== undefined && (
          <div className="space-y-1.5 border-t pt-4">
            <Label htmlFor="commission-percent">Rezerve commission</Label>
            <div className="flex items-center gap-2">
              <Input id="commission-percent" type="number" inputMode="numeric" min={0} max={50} step={1} required value={commission} onChange={(e) => setCommission(e.target.value)} className="h-9 w-24" />
              <span className="text-sm text-muted-foreground">% of each fare</span>
            </div>
            {cut >= 0 && cut <= 50 && <p className="text-xs text-muted-foreground">On a {money(example)} ride: {money(Math.round(example * cut / 100))} to Rezerve, {money(example - Math.round(example * cut / 100))} to the fleet. Our own fleet keeps the full fare. Booked rides keep the commission they were booked with.</p>}
          </div>
        )}
        <Button type="submit" disabled={pending || !changed}>{pending && <Loader2 aria-hidden className="size-4 animate-spin" />}Save</Button>
      </form>
      <Problem text={error} />
    </section>
  );
}

/** Admin: what a rider pays to cancel once a driver has accepted. */
function CancellationForm({ feePercent, freeHours }: { feePercent: number; freeHours: number }) {
  const { pending, error, submit } = useSubmit();
  const [fee, setFee] = useState(String(feePercent));
  const [hours, setHours] = useState(String(freeHours));
  const f = Number(fee), h = Number(hours);
  const example = 10000;
  const valid = Number.isInteger(f) && f >= 0 && f <= 100 && Number.isInteger(h) && h >= 0 && h <= 72;
  const changed = f !== feePercent || h !== freeHours;
  return (
    <section className={card}>
      <h2 className="text-[15px] font-semibold tracking-tight">Cancellation policy</h2>
      <p className="mt-1 text-sm text-muted-foreground">Cancelling before a driver accepts is always free. After that, a fee is kept for the driver&apos;s time; the fleet gets its share of it. Applies to new bookings; booked rides keep their policy.</p>
      <form className="mt-4 space-y-4" onSubmit={(e) => { e.preventDefault(); submit(() => updateCancellationPolicy(f, h), "Cancellation policy saved"); }}>
        <div className="flex flex-wrap gap-5">
          <div className="space-y-1.5">
            <Label htmlFor="cancel-fee">Fee after a driver accepts</Label>
            <div className="flex items-center gap-2">
              <Input id="cancel-fee" type="number" inputMode="numeric" min={0} max={100} step={1} required value={fee} onChange={(e) => setFee(e.target.value)} className="h-9 w-24" />
              <span className="text-sm text-muted-foreground">% of the fare</span>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cancel-hours">Still free until</Label>
            <div className="flex items-center gap-2">
              <Input id="cancel-hours" type="number" inputMode="numeric" min={0} max={72} step={1} required value={hours} onChange={(e) => setHours(e.target.value)} className="h-9 w-24" />
              <span className="text-sm text-muted-foreground">hours before pickup</span>
            </div>
          </div>
        </div>
        {valid && (
          <p className="text-xs text-muted-foreground">
            On a {money(example)} ride: free before a driver accepts{h > 0 ? `, and free up to ${h} ${h === 1 ? "hour" : "hours"} before pickup` : ""}. {f > 0 ? `After that, ${money(Math.round(example * f / 100))} is kept and the rest refunded.` : "After that, still a full refund."} Riders only pay a fee up to what they&apos;ve already paid.
          </p>
        )}
        <Button type="submit" disabled={pending || !changed || !valid}>{pending && <Loader2 aria-hidden className="size-4 animate-spin" />}Save</Button>
      </form>
      <Problem text={error} />
    </section>
  );
}

const MAX_FACTS = 12;
/** Admin: the highlight colour on every page of the website (buttons, links, accents). */
function AccentColorForm({ accent: saved }: { accent: Accent }) {
  const { pending, error, submit } = useSubmit();
  const [accent, setAccent] = useState<Accent>(saved);
  const picked = ACCENTS.find((a) => a.id === accent) ?? ACCENTS[0];
  return (
    <section className={card}>
      <h2 className="text-[15px] font-semibold tracking-tight">Highlight colour</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Used for buttons, links and accents on every page, for riders, drivers and fleets. Green is the colour the site was built with.
      </p>
      <form
        className="mt-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit(() => updateAccentColor(accent), `Highlight colour set to ${picked.name.toLowerCase()}`);
        }}
      >
        <fieldset>
          <legend className="sr-only">Highlight colour</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {ACCENTS.map((a) => (
              <label
                key={a.id}
                className={cn(
                  "flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
                  accent === a.id ? "border-foreground bg-muted/60" : "hover:bg-muted/40",
                )}
              >
                <input type="radio" name="accent" value={a.id} checked={accent === a.id} onChange={() => setAccent(a.id)} className="sr-only" />
                {/* Both shades: light pages, and the dark bands and dark mode. */}
                <span aria-hidden className="flex shrink-0 overflow-hidden rounded-lg ring-1 ring-black/10">
                  <span className="size-9" style={{ background: a.light }} />
                  <span className="grid size-9 place-items-center bg-neutral-950"><span className="size-5 rounded-full" style={{ background: a.dark }} /></span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">{a.name}{a.id === "default" && <span className="font-normal text-muted-foreground"> (default)</span>}</span>
                  <span className="block text-xs text-muted-foreground">{a.note}</span>
                </span>
                {accent === a.id && <Check aria-hidden className="size-4 shrink-0" />}
              </label>
            ))}
          </div>
        </fieldset>

        {/* A preview in the picked colour, light and dark, before saving. */}
        <div aria-hidden className="mt-4 grid overflow-hidden rounded-xl border sm:grid-cols-2">
          <div className="flex items-center gap-3 bg-white p-4 text-neutral-900">
            <span className="rounded-full px-4 py-2 text-sm font-medium" style={{ background: a11yLight(picked).bg, color: a11yLight(picked).fg }}>Book a ride</span>
            <span className="text-sm font-medium" style={{ color: picked.id === "default" ? "#4d7c0f" : picked.light }}>View details</span>
          </div>
          <div className="flex items-center gap-3 bg-neutral-950 p-4 text-white">
            <span className="rounded-full px-4 py-2 text-sm font-medium text-neutral-950" style={{ background: picked.dark }}>Book a ride</span>
            <span className="text-sm font-medium" style={{ color: picked.dark }}>your schedule.</span>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2">
          <span className="text-xs text-muted-foreground">{accent === saved ? "This is the colour in use." : "Not saved yet."}</span>
          <Button type="submit" className="ml-auto" disabled={pending || accent === saved}>{pending && <Loader2 aria-hidden className="size-4 animate-spin" />}Save</Button>
        </div>
      </form>
      <Problem text={error} />
    </section>
  );
}

/** A button on a light page: green has dark text, the darker colours white. */
const a11yLight = (a: (typeof ACCENTS)[number]) => (a.id === "default" ? { bg: a.light, fg: "#1a2e05" } : { bg: a.light, fg: "#ffffff" });

const FACT_MAX = 60;

/** Admin: the facts that scroll under the home page hero. */
function TrustFactsForm({ facts: saved, defaults, usingDefaults }: { facts: string[]; defaults: string[]; usingDefaults: boolean }) {
  const { pending, error, submit } = useSubmit();
  // Keys keep inputs stable while rows move.
  const [rows, setRows] = useState(() => saved.map((text, i) => ({ key: i, text })));
  const [nextKey, setNextKey] = useState(saved.length);
  const facts = rows.map((r) => r.text.trim());
  const filled = facts.filter(Boolean);
  const same = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);
  const changed = !same(facts, saved);
  const isDefault = same(filled, defaults);
  const invalid = rows.some((r) => r.text.trim().length > 0 && r.text.trim().length < 2) || filled.length === 0;

  const set = (key: number, text: string) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, text } : r)));
  const move = (i: number, by: -1 | 1) => setRows((rs) => {
    const next = [...rs];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    return next;
  });
  const add = () => { setRows((rs) => [...rs, { key: nextKey, text: "" }]); setNextKey((k) => k + 1); };
  const resetToDefaults = () => {
    setRows(defaults.map((text, i) => ({ key: nextKey + i, text })));
    setNextKey((k) => k + defaults.length);
  };

  return (
    <section className={card}>
      <h2 className="text-[15px] font-semibold tracking-tight">Home page fact strip</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        The short facts that scroll under the hero, in this order. Keep each one short and true.
        {usingDefaults && " You're seeing the built-in list; saving makes it yours to change."}
      </p>

      <div aria-hidden className="mt-4 overflow-hidden rounded-lg border bg-neutral-950 py-3 [mask-image:linear-gradient(to_right,transparent,black_6%,black_94%,transparent)]">
        <div className="flex w-max gap-6 px-4">
          {(filled.length ? filled : ["Add a fact to preview it"]).map((f, i) => (
            <span key={i} className="flex items-center gap-6 whitespace-nowrap font-mono text-xs text-neutral-400">
              {f}
              <span className="size-1 rotate-45 bg-primary" />
            </span>
          ))}
        </div>
      </div>

      <form
        className="mt-4 space-y-2"
        onSubmit={(e) => {
          e.preventDefault();
          // Saving exactly the built-in list stores nothing, so future default updates still apply.
          submit(() => updateTrustFacts(isDefault ? [] : filled), "Fact strip saved");
        }}
      >
        <ol className="space-y-2">
          {rows.map((r, i) => {
            const len = r.text.trim().length;
            return (
              <li key={r.key} className="flex items-center gap-1.5">
                <span className="w-5 shrink-0 text-right text-xs tabular-nums text-muted-foreground">{i + 1}</span>
                <div className="relative min-w-0 flex-1">
                  <Input
                    aria-label={`Fact ${i + 1}`}
                    value={r.text}
                    maxLength={FACT_MAX}
                    onChange={(e) => set(r.key, e.target.value)}
                    aria-invalid={len > 0 && len < 2}
                    className="h-9 pr-12"
                  />
                  <span className={cn("pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[11px] tabular-nums", len >= FACT_MAX - 5 ? "text-amber-600" : "text-muted-foreground/70")}>
                    {len}/{FACT_MAX}
                  </span>
                </div>
                <Button type="button" variant="ghost" size="icon" className="size-8 shrink-0" aria-label={`Move fact ${i + 1} up`} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp className="size-4" /></Button>
                <Button type="button" variant="ghost" size="icon" className="size-8 shrink-0" aria-label={`Move fact ${i + 1} down`} disabled={i === rows.length - 1} onClick={() => move(i, 1)}><ArrowDown className="size-4" /></Button>
                <Button type="button" variant="ghost" size="icon" className="size-8 shrink-0" aria-label={`Remove fact ${i + 1}`} disabled={rows.length === 1} onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}><X className="size-4" /></Button>
              </li>
            );
          })}
        </ol>
        <div className="flex flex-wrap items-center gap-2 pt-2">
          <Button type="button" variant="outline" size="sm" onClick={add} disabled={rows.length >= MAX_FACTS}><Plus className="size-4" />Add fact</Button>
          <Button type="button" variant="ghost" size="sm" onClick={resetToDefaults} disabled={isDefault && rows.length === defaults.length}><RotateCcw className="size-4" />Reset to defaults</Button>
          <span className="text-xs text-muted-foreground">{rows.length}/{MAX_FACTS} facts</span>
          <Button type="submit" className="ml-auto" disabled={pending || !changed || invalid}>{pending && <Loader2 aria-hidden className="size-4 animate-spin" />}Save</Button>
        </div>
      </form>
      <Problem text={error} />
    </section>
  );
}

function PricingForm({ categories }: { categories: PricingCategory[] }) {
  const [adding, setAdding] = useState(false);
  const added = useRef<string | null>(null);
  const shown = categories.filter((c) => c.active).length;
  // Once the new class arrives with the refresh, bring its card into view.
  useEffect(() => {
    const id = added.current;
    if (!id || !categories.some((c) => c.id === id)) return;
    added.current = null;
    document.getElementById(`class-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [categories]);

  return (
    <div className="space-y-5">
      {adding ? (
        <NewCategoryForm onCancel={() => setAdding(false)} onAdded={(id) => { added.current = id; setAdding(false); }} />
      ) : (
        <div className="flex justify-end">
          <Button type="button" className="rounded-full px-4" onClick={() => setAdding(true)}><Plus aria-hidden className="size-4" />Add vehicle class</Button>
        </div>
      )}
      {categories.length === 0 && !adding && <section className={card}><p className="text-sm text-muted-foreground">No vehicle classes yet. Add one to start taking bookings.</p></section>}
      <div className="grid gap-5 lg:grid-cols-2">{categories.map((c) => <PricingCard key={c.id} category={c} lastShown={shown <= 1} />)}</div>
    </div>
  );
}

/** A new vehicle class: name, capacity and starting prices. Photo and the rest are set on its card after. */
function NewCategoryForm({ onCancel, onAdded }: { onCancel: () => void; onAdded: (id: string) => void }) {
  const { pending, error, submit } = useSubmit();
  const [values, setValues] = useState({ name: "", description: "", passengers: "4", luggage: "2", baseFare: "", perKm: "", minimumFare: "" });
  const set = (k: keyof typeof values) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setValues((v) => ({ ...v, [k]: e.target.value }));
  const money$ = (k: "baseFare" | "perKm" | "minimumFare") => (v: string) => setValues((s) => ({ ...s, [k]: v }));

  return (
    <section className={card} aria-labelledby="new-class-title">
      <h2 id="new-class-title" className="text-[15px] font-semibold tracking-tight">New vehicle class</h2>
      <p className="mt-1 text-sm text-muted-foreground">It starts hidden from riders. Add its photo and check its prices on its card, then show it.</p>
      <form
        className="mt-4 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const name = values.name.trim();
          submit(() => createCategory({ name, description: values.description, passengers: values.passengers, luggage: values.luggage, baseFareCents: values.baseFare, perKmCents: values.perKm, minimumFareCents: values.minimumFare || "0" }),
            `${name} added. It's hidden from riders until you show it.`, (data) => data && onAdded(data.id));
        }}
      >
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_6rem_6rem]">
          <div className="space-y-1.5">
            <Label htmlFor="new-class-name">Class name</Label>
            <Input id="new-class-name" required minLength={2} maxLength={60} value={values.name} onChange={set("name")} placeholder="Executive SUV" className="h-9" autoFocus />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="new-class-passengers">Passengers</Label>
            <Input id="new-class-passengers" type="number" min={1} max={16} required value={values.passengers} onChange={set("passengers")} className="h-9" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="new-class-luggage">Bags</Label>
            <Input id="new-class-luggage" type="number" min={0} max={16} required value={values.luggage} onChange={set("luggage")} className="h-9" />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="new-class-description">Description</Label>
          <textarea id="new-class-description" required minLength={2} maxLength={300} rows={2} value={values.description} onChange={set("description")} placeholder="Roomy SUVs with leather seats, for groups and business trips."
            className="w-full rounded-md border bg-transparent px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" />
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <MoneyInput id="new-class-base" label="Base fare" value={values.baseFare} onChange={money$("baseFare")} max={500} />
          <MoneyInput id="new-class-km" label="Rate per km" value={values.perKm} onChange={money$("perKm")} max={20} />
          <MoneyInput id="new-class-min" label="Minimum fare" value={values.minimumFare} onChange={money$("minimumFare")} max={500} />
        </div>
        <p className="text-xs text-muted-foreground">One rate per km to start. You can add distance bands and an hourly rate on its card.</p>
        <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
          <Button type="button" variant="ghost" onClick={onCancel} disabled={pending}>Cancel</Button>
          <Button type="submit" disabled={pending}>{pending && <Loader2 aria-hidden className="size-4 animate-spin" />}Add class</Button>
        </div>
        <Problem text={error} />
      </form>
    </section>
  );
}

/**
 * Connecting the company's Stripe account, where its share of each ride is
 * sent. Stripe hosts the form; coming back here re-checks the account and
 * sends anything waiting.
 */
function StripeConnectForm({ role, state, owedCents }: { role: PayoutRole; state: StripeConnectState; owedCents: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const handled = useRef(false);

  const open = (kind: "onboard" | "dashboard") => {
    start(async () => {
      setError(undefined);
      const res = await stripeLink(role, kind);
      if (!res.ok || !res.data) { const msg = res.ok ? "Stripe didn't send a link." : res.error; setError(msg); toast.error(msg); return; }
      if (kind === "dashboard") window.open(res.data.url, "_blank", "noopener,noreferrer");
      else window.location.assign(res.data.url);
    });
  };

  // Back from Stripe: `return` re-checks the account; `refresh` means the setup link expired, so get a new one.
  useEffect(() => {
    if (handled.current) return;
    const back = new URLSearchParams(window.location.search).get("stripe");
    if (!back) return;
    handled.current = true;
    const url = new URL(window.location.href);
    url.searchParams.delete("stripe");
    window.history.replaceState(null, "", url);
    if (back === "refresh" && state !== "enabled") { open("onboard"); return; }
    start(async () => {
      const res = await refreshPayouts(role);
      if (!res.ok) { setError(res.error); toast.error(res.error); return; }
      router.refresh();
    });
    // Runs once, on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const copy: Record<StripeConnectState, { title: string; text: string; cta?: { label: string; kind: "onboard" | "dashboard" } }> = {
    off: { title: "Online payouts aren't switched on yet", text: `Once Rezerve turns on card payments, you'll connect a Stripe account here to receive ${role === "driver" ? "your ride pay and tips" : "your share of each ride"}.` },
    platform: { title: "This is Rezerve's own fleet", text: "Fares for its rides stay with Rezerve, so there's nothing to pay out." },
    none: {
      title: "Connect Stripe to get paid",
      text: `${role === "driver" ? "Stripe sends your ride pay and tips to your bank. Setup takes a few minutes: your details and a bank account." : "Stripe sends your share of each completed ride to your bank. Setup takes a few minutes: business details, a representative and a bank account."}${owedCents ? ` ${money(owedCents)} is waiting for you.` : ""}`,
      cta: { label: "Connect Stripe", kind: "onboard" },
    },
    incomplete: {
      title: "Finish your Stripe setup",
      text: `Stripe still needs a few details before it can pay you.${owedCents ? ` ${money(owedCents)} will be sent as soon as you're done.` : ""}`,
      cta: { label: "Continue setup", kind: "onboard" },
    },
    enabled: { title: "Stripe is connected", text: `${role === "driver" ? "Your pay is sent to Stripe when each ride is completed, and tips as soon as riders give them." : "Your share of each ride is sent to Stripe when the ride is completed."} See your balance, bank and payout schedule in Stripe.`, cta: { label: "Open Stripe dashboard", kind: "dashboard" } },
  };
  const c = copy[state];
  const Icon = state === "enabled" ? CircleCheck : Landmark;
  return (
    <section className={card}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <span className={cn("grid size-12 shrink-0 place-items-center rounded-2xl", state === "enabled" ? "bg-primary/20 text-foreground" : "bg-muted")}><Icon className="size-6" /></span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-semibold tracking-tight">{c.title}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{c.text}</p>
        </div>
        {c.cta && (
          <Button type="button" onClick={() => open(c.cta!.kind)} disabled={pending} variant={state === "enabled" ? "outline" : "default"} className="h-11 shrink-0 rounded-full px-5">
            {pending ? <Loader2 aria-hidden className="size-4 animate-spin" /> : null}
            {c.cta.label}{!pending && <ArrowUpRight aria-hidden className="size-4" />}
          </Button>
        )}
      </div>
      <Problem text={error} />
    </section>
  );
}

export function PanelForms({ forms }: { forms: PanelForm[] }) {
  return (
    <div className="space-y-5">
      {forms.map((f) => {
        switch (f.type) {
          case "account": return <AccountForm key="account" account={f.account} />;
          case "invite": return <InviteForm key="invite" />;
          case "invite-code": return <InviteCodeForm key="invite-code" />;
          case "assign": return <AssignForm key="assign" vehicles={f.vehicles} drivers={f.drivers} />;
          case "compensation": return <CompensationForm key="compensation" percent={f.percent} online={f.online} />;
          case "vehicle": return <VehicleForm key="vehicle" categories={f.categories} />;
          case "own-car": return <OwnCarForm key="own-car" car={f.car} fleets={f.fleets} driverApproved={f.driverApproved} />;
          case "driver-cars": return <DriverCarsForm key="driver-cars" cars={f.cars} categories={f.categories} />;
          case "pricing": return <PricingForm key="pricing" categories={f.categories} />;
          case "hourly": return <HourlyForm key="hourly" enabled={f.enabled} minHours={f.minHours} maxHours={f.maxHours} ratedClasses={f.ratedClasses} />;
          case "child-seats": return <ChildSeatsForm key="child-seats" feeCents={f.feeCents} />;
          case "pickups": return <PickupsForm key="pickups" airportWaitMinutes={f.airportWaitMinutes} standardWaitMinutes={f.standardWaitMinutes} airportNotes={f.airportNotes} />;
          case "fixed-routes": return <FixedRoutesForm key="fixed-routes" routes={f.routes} categories={f.categories} />;
          case "payments": return <PaymentsForm key="payments" settings={f.settings} />;
          case "accent-color": return <AccentColorForm key="accent-color" accent={f.accent} />;
          case "trust-facts": return <TrustFactsForm key="trust-facts" facts={f.facts} defaults={f.defaults} usingDefaults={f.usingDefaults} />;
          case "company": return <CompanyForm key="company" values={f.values} status={f.status} />;
          case "papers": return <PapersForm key="papers" vehicles={f.vehicles} />;
          case "stripe-connect": return <StripeConnectForm key="stripe-connect" role={f.role} state={f.state} owedCents={f.owedCents} />;
          case "license": return <LicenseForm key="license" licenseNumber={f.licenseNumber} licenseState={f.licenseState} licenseExpiresAt={f.licenseExpiresAt} />;
          case "schedule": return <ScheduleCard key="schedule" days={f.days} />;
          case "cancellation": return <CancellationForm key="cancellation" feePercent={f.feePercent} freeHours={f.freeHours} />;
          case "open-jobs": return <OpenJobsCard key="open-jobs" jobs={f.jobs} />;
        }
      })}
    </div>
  );
}

/** Child car seats: what each seat adds to the fare. */
function ChildSeatsForm({ feeCents }: { feeCents: number }) {
  const { pending, error, submit } = useSubmit();
  const [fee, setFee] = useState((feeCents / 100).toFixed(2));
  const cents = Math.round(Number(fee) * 100);
  const valid = fee.trim() !== "" && Number.isFinite(cents) && cents >= 0;
  return (
    <section className={card}>
      <h2 className="text-[15px] font-semibold tracking-tight">Child car seats</h2>
      <p className="mt-1 text-sm text-muted-foreground">Riders can ask for up to 3 infant, toddler or booster seats. The driver brings and installs them. Set 0 to include them free; any fee is added once per seat to the fare.</p>
      <form className="mt-4 flex flex-wrap items-end gap-4" onSubmit={(e) => { e.preventDefault(); submit(() => updateChildSeatFee(cents), "Child seat fee saved"); }}>
        <div className="space-y-1.5">
          <Label htmlFor="child-seat-fee">Fee per seat</Label>
          <div className="flex items-center gap-2"><span className="text-sm text-muted-foreground">$</span><Input id="child-seat-fee" type="number" inputMode="decimal" min={0} max={100} step={0.01} required value={fee} onChange={(e) => setFee(e.target.value)} className="h-9 w-24" /></div>
        </div>
        <Button type="submit" disabled={pending || !valid || cents === feeCents}>{pending && <Loader2 aria-hidden className="size-4 animate-spin" />}Save</Button>
        <p className="w-full text-sm text-muted-foreground">{valid ? (cents === 0 ? "Riders see: Free of charge." : `Riders see: $${(cents / 100).toFixed(2)} per seat.`) : "Enter an amount, or 0 for free."}</p>
        <Problem text={error} />
      </form>
    </section>
  );
}

/** Pickups: how long drivers wait at no extra cost, and where riders meet them at each airport. */
function PickupsForm({ airportWaitMinutes, standardWaitMinutes, airportNotes }: { airportWaitMinutes: number; standardWaitMinutes: number; airportNotes: Record<string, string> }) {
  const { pending, error, submit } = useSubmit();
  const [airportWait, setAirportWait] = useState(String(airportWaitMinutes));
  const [standardWait, setStandardWait] = useState(String(standardWaitMinutes));
  const [notes, setNotes] = useState<Record<string, string>>(airportNotes);
  const a = Number(airportWait), s = Number(standardWait);
  const valid = airportWait.trim() !== "" && standardWait.trim() !== "" && Number.isInteger(a) && Number.isInteger(s) && a >= 0 && a <= 180 && s >= 0 && s <= 60;
  const clean = (n: Record<string, string>) => JSON.stringify(Object.fromEntries(Object.entries(n).map(([k, v]) => [k, v.trim()]).filter(([, v]) => v).sort()));
  const changed = a !== airportWaitMinutes || s !== standardWaitMinutes || clean(notes) !== clean(airportNotes);
  return (
    <section className={card}>
      <h2 className="text-[15px] font-semibold tracking-tight">Pickups</h2>
      <p className="mt-1 text-sm text-muted-foreground">Riders see this when they book and on their ride page; drivers see it on the ride. At airports the wait starts when the flight lands if the rider gave a flight number, otherwise at the pickup time.</p>
      <form className="mt-4 space-y-5" onSubmit={(e) => { e.preventDefault(); submit(() => updatePickupSettings({ airportWaitMinutes: a, standardWaitMinutes: s, airportNotes: notes }), "Pickup settings saved"); }}>
        <div className="flex flex-wrap gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="airport-wait">Free waiting at airports</Label>
            <div className="flex items-center gap-2"><Input id="airport-wait" type="number" inputMode="numeric" min={0} max={180} step={1} required value={airportWait} onChange={(e) => setAirportWait(e.target.value)} className="h-9 w-24" /><span className="text-sm text-muted-foreground">minutes</span></div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="standard-wait">Free waiting elsewhere</Label>
            <div className="flex items-center gap-2"><Input id="standard-wait" type="number" inputMode="numeric" min={0} max={60} step={1} required value={standardWait} onChange={(e) => setStandardWait(e.target.value)} className="h-9 w-24" /><span className="text-sm text-muted-foreground">minutes</span></div>
          </div>
        </div>
        <fieldset className="space-y-3">
          <legend className="text-sm font-medium">Where to meet the driver at each airport</legend>
          <p className="text-sm text-muted-foreground">Optional. Write it the way you want riders to read it, for example the pickup level and what to look for. Leave it blank to show nothing.</p>
          <div className="grid gap-3 md:grid-cols-2">
            {AIRPORTS.map((ap) => (
              <div key={ap.code} className="space-y-1.5">
                <Label htmlFor={`meet-${ap.code}`}>{ap.name} ({ap.code})</Label>
                <Textarea id={`meet-${ap.code}`} rows={2} maxLength={500} value={notes[ap.code] ?? ""} onChange={(e) => setNotes((n) => ({ ...n, [ap.code]: e.target.value }))} />
              </div>
            ))}
          </div>
        </fieldset>
        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit" disabled={pending || !valid || !changed}>{pending && <Loader2 aria-hidden className="size-4 animate-spin" />}Save</Button>
          {!valid && <p className="text-sm text-muted-foreground">Use whole minutes: up to 180 at airports, up to 60 elsewhere.</p>}
        </div>
        <Problem text={error} />
      </form>
    </section>
  );
}

function HourlyForm({ enabled, minHours, maxHours, ratedClasses }: { enabled: boolean; minHours: number; maxHours: number; ratedClasses: number }) {
  const { pending, error, submit } = useSubmit();
  const [on, setOn] = useState(enabled);
  const [min, setMin] = useState(String(minHours));
  const [max, setMax] = useState(String(maxHours));
  const changed = on !== enabled || Number(min) !== minHours || Number(max) !== maxHours;
  return (
    <section className={card}>
      <h2 className="text-[15px] font-semibold tracking-tight">Hourly bookings</h2>
      <p className="mt-1 text-sm text-muted-foreground">A car and driver for a number of hours, going wherever the rider asks. Priced at each class&apos;s hourly rate (set for each class under Vehicle classes, &ldquo;By the hour&rdquo;).</p>
      {on && ratedClasses === 0 && (
        <p className="mt-3 flex items-start gap-2 rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-300">
          <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" />
          No vehicle class has an hourly rate yet, so riders won&apos;t see it. Add a rate to at least one class below.
        </p>
      )}
      <form className="mt-4 space-y-4" onSubmit={(e) => { e.preventDefault(); submit(() => updateHourlySettings({ enabled: on, minHours: Number(min), maxHours: Number(max) }), "Hourly bookings saved"); }}>
        <label className="flex cursor-pointer items-start gap-3">
          <button
            type="button" role="switch" aria-checked={on} onClick={() => setOn(!on)}
            className={cn("relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition-colors", on ? "bg-primary" : "bg-muted-foreground/30")}
          >
            <span className={cn("absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform", on && "translate-x-5")} />
          </button>
          <span className="text-sm">
            <span className="font-medium">Offer hourly bookings</span>
            <span className="block text-muted-foreground">{on ? "Riders see an \"Hourly\" option when booking." : "Off: riders book point to point only."}</span>
          </span>
        </label>
        <div className="flex flex-wrap items-end gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="hourly-min">Shortest booking</Label>
            <div className="flex items-center gap-2"><Input id="hourly-min" type="number" inputMode="numeric" min={1} max={24} step={1} required value={min} onChange={(e) => setMin(e.target.value)} className="h-9 w-20" /><span className="text-sm text-muted-foreground">hours</span></div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="hourly-max">Longest booking</Label>
            <div className="flex items-center gap-2"><Input id="hourly-max" type="number" inputMode="numeric" min={1} max={24} step={1} required value={max} onChange={(e) => setMax(e.target.value)} className="h-9 w-20" /><span className="text-sm text-muted-foreground">hours</span></div>
          </div>
          <Button type="submit" disabled={pending || !changed}>{pending && <Loader2 aria-hidden className="size-4 animate-spin" />}Save</Button>
        </div>
        <Problem text={error} />
      </form>
    </section>
  );
}
