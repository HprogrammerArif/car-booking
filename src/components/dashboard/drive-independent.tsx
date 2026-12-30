"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { addDays, addYears } from "date-fns";
import { AlertTriangle, BadgeCheck, Camera, Check, CircleDashed, FileText, Loader2, Pause, Play, RefreshCw, Store } from "lucide-react";
import { toast } from "sonner";
import { DatePicker } from "@/components/common/date-picker";
import { DocumentUpload, type UploadedFile } from "@/components/onboarding/document-upload";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  applyIndependent, arrangeOwnBusinessPhotos, renewOwnPapers, setOwnCarAvailability, uploadOwnBusinessPhoto, withdrawIndependent,
} from "@/lib/dashboards/actions";
import { recordDocument } from "@/lib/onboarding/actions";
import type { OnboardingDocument, OwnerOperator } from "@/lib/api/types";
import { VEHICLE_STATUS } from "@/lib/format";
import { cn } from "@/lib/utils";
import { BOOKABLE, carName, dateLabel, pill } from "./car-facts";
import { VehiclePhotos } from "./vehicle-photos";
import { VehiclePhoto } from "./vehicle-photo";

type Pic = { id: string; src: string };
type Paper = "TCP_PERMIT" | "COMMERCIAL_INSURANCE";

const card = "rounded-2xl bg-card p-5 ring-1 ring-foreground/5";
const amber = "bg-amber-500/15 text-amber-700 dark:text-amber-400";
/** `noun`: the name in a sentence ("Upload your TCP permit"). */
const PAPERS: { type: Paper; label: string; noun: string; hint: string }[] = [
  { type: "TCP_PERMIT", label: "TCP permit", noun: "TCP permit", hint: "Your Charter-party Carrier permit from the CPUC." },
  { type: "COMMERCIAL_INSURANCE", label: "Commercial auto insurance", noun: "commercial auto insurance", hint: "The certificate or policy page covering this car for paid rides." },
];
const today = () => new Date().toISOString().slice(0, 10);
const current = (docs: OnboardingDocument[], type: Paper) => docs.find((d) => d.type === type && (!d.expiresAt || d.expiresAt.slice(0, 10) > today()));

/**
 * Drive for yourself: a driver with their own car, TCP permit and commercial
 * insurance takes rides without a fleet. They apply here; once our team
 * approves it, their car becomes their own one-car business on Rezerve.
 */
export function DriveIndependent({ data, photos, payouts }: {
  data: OwnerOperator;
  /** Photos of the car in their business, ready to show. */
  photos: Pic[];
  /** Their Stripe account: payouts need it. */
  payouts: "none" | "incomplete" | "enabled" | null;
}) {
  const [open, setOpen] = useState(false);
  const keep = data.keepPercent ?? 80;
  if (data.status === "APPROVED" || (data.business && data.status === "PENDING")) return <Business data={data} photos={photos} payouts={payouts} keep={keep} />;
  if (data.status === "SUSPENDED") {
    return (
      <section className={card}>
        <Heading status={<span className={cn(pill, "bg-destructive/10 text-destructive")}>Suspended</span>} />
        <p className="mt-2 text-sm text-muted-foreground">
          Our team paused your owner-operator account{data.note ? `: ${data.note}` : "."} You can still drive for fleets you&apos;ve joined. Write to support to talk about it.
        </p>
      </section>
    );
  }
  if (data.status === "PENDING") return <InReview data={data} />;
  if (open || data.status === "REJECTED") return <Apply data={data} keep={keep} onClose={data.status === "REJECTED" ? undefined : () => setOpen(false)} />;
  return <Pitch keep={keep} onStart={() => setOpen(true)} />;
}

function Heading({ status, title = "Drive for yourself" }: { status?: React.ReactNode; title?: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-[15px] font-semibold tracking-tight">{title}</h2>
      {status}
    </div>
  );
}

function Pitch({ keep, onStart }: { keep: number; onStart: () => void }) {
  return (
    <section className={card}>
      <Heading />
      <p className="mt-1 max-w-prose text-sm text-muted-foreground">
        Own your car and hold a TCP permit? Take rides straight from Rezerve, without a fleet. You keep {keep}% of every fare and all your tips, paid to your bank through Stripe.
      </p>
      <div className="mt-4 grid gap-2 sm:grid-cols-3">
        {[
          ["Your own car", "Added under Fleets & cars, with photos"],
          ["A TCP permit", "Your permit number and a copy of it"],
          ["Commercial insurance", "Covering this car for paid rides"],
        ].map(([t, s]) => (
          <div key={t} className="rounded-xl bg-muted/50 p-3 text-sm">
            <span className="block font-medium">{t}</span><span className="text-xs text-muted-foreground">{s}</span>
          </div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button type="button" onClick={onStart}><Store aria-hidden className="size-4" />Apply to drive for yourself</Button>
        <span className="text-xs text-muted-foreground">You can still drive for fleets too.</span>
      </div>
    </section>
  );
}

/** A permit or insurance paper: what's on file, or a new upload with its expiry date. */
type PaperDraft = { file?: UploadedFile; expiresAt: string };

function PaperField({ type, label, noun, hint, onFile, draft, onChange, error }: {
  type: Paper; label: string; noun: string; hint: string; onFile?: OnboardingDocument; draft: PaperDraft; onChange: (d: PaperDraft) => void; error?: string;
}) {
  const [replacing, setReplacing] = useState(!onFile);
  const id = `oo-${type}`;
  if (!replacing && onFile) {
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-xl bg-muted/50 p-3 text-sm">
        <FileText aria-hidden className="size-4 shrink-0 text-brand-ink" />
        <span className="min-w-0 flex-1">
          <span className="block font-medium">{label}</span>
          <span className="text-xs text-muted-foreground">On file{onFile.expiresAt ? `, expires ${dateLabel(onFile.expiresAt)}` : ""}</span>
        </span>
        <Button type="button" size="sm" variant="outline" onClick={() => setReplacing(true)}><RefreshCw aria-hidden className="size-3.5" />Replace</Button>
      </div>
    );
  }
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">{label}</legend>
      <p className="text-xs text-muted-foreground">{hint}</p>
      <DocumentUpload id={id} type={type} value={draft.file} onChange={(file) => onChange({ ...draft, file })} invalid={!!error && !draft.file} />
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-expires`}>Expires</Label>
        <DatePicker
          id={`${id}-expires`} placeholder="Select expiration date" min={addDays(new Date(), 1)} max={addYears(new Date(), 5)}
          rangeMessage={`This ${noun} has expired`} value={draft.expiresAt} onChange={(expiresAt) => onChange({ ...draft, expiresAt })}
          aria-invalid={!!error && !draft.expiresAt}
        />
      </div>
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
      {onFile && <Button type="button" size="sm" variant="ghost" onClick={() => { onChange({ expiresAt: "" }); setReplacing(false); }}>Keep the one on file</Button>}
    </fieldset>
  );
}

/** Sends the new papers the driver picked; null when they're all saved. */
async function savePapers(drafts: Record<Paper, PaperDraft>) {
  for (const { type, label } of PAPERS) {
    const d = drafts[type];
    if (!d.file) continue;
    const res = await recordDocument("driver", { type, storageKey: d.file.storageKey, expiresAt: d.expiresAt });
    if (!res.ok) return `${label}: ${res.error}`;
  }
  return null;
}

function Apply({ data, keep, onClose }: { data: OwnerOperator; keep: number; onClose?: () => void }) {
  const router = useRouter();
  const [permit, setPermit] = useState(data.tcpPermitNumber ?? "");
  const [drafts, setDrafts] = useState<Record<Paper, PaperDraft>>({
    TCP_PERMIT: { expiresAt: "" },
    // Most commercial policies renew with the car's insurance.
    COMMERCIAL_INSURANCE: { expiresAt: data.car?.insuranceExpiresAt.slice(0, 10) ?? "" },
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState<string[]>([]);
  const [pending, start] = useTransition();
  // The API's list, minus the papers this form takes care of.
  const blockers = data.missing.filter((m) => !/^(Upload your|Your (TCP permit|commercial auto insurance) expired)/.test(m));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const found: Record<string, string> = {};
    if (!/^[A-Z0-9-]{3,20}$/.test(permit.trim().toUpperCase())) found.permit = "Enter your TCP permit number, like TCP0012345";
    for (const { type, noun } of PAPERS) {
      const d = drafts[type];
      if (!current(data.documents, type) && !d.file) found[type] = `Upload your ${noun}`;
      else if (d.file && !(d.expiresAt > today())) found[type] = `Pick the date your ${noun} expires`;
    }
    setErrors(found);
    setProblem([]);
    if (Object.keys(found).length) return;
    start(async () => {
      const failed = await savePapers(drafts);
      if (failed) return setProblem([failed]);
      const res = await applyIndependent(permit);
      if (!res.ok) {
        if (res.fields?.tcpPermitNumber) setErrors({ permit: res.fields.tcpPermitNumber });
        setProblem(res.error.split(/(?<=\.)\s+(?=[A-Z])/));
        router.refresh();
        return;
      }
      toast.success("Application sent. Our team checks it, usually within a day.");
      router.refresh();
    });
  }

  return (
    <section className={card} aria-labelledby="oo-title">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="oo-title" className="text-[15px] font-semibold tracking-tight">Apply to drive for yourself</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">You keep {keep}% of every fare. Our team checks your permit, insurance and car.</p>
        </div>
        {onClose && <Button type="button" variant="ghost" size="sm" onClick={onClose} disabled={pending}>Cancel</Button>}
      </div>

      {data.status === "REJECTED" && (
        <p role="status" className="mt-4 flex items-start gap-2 rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
          <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" />
          Our team couldn&apos;t approve your last application{data.note ? `: ${data.note}` : "."} Fix it below and send it again.
        </p>
      )}

      {blockers.length > 0 && (
        <div className="mt-4 rounded-xl bg-amber-500/10 p-3 text-sm">
          <p className="font-medium">Before you send it</p>
          <ul className="mt-1.5 space-y-1">
            {blockers.map((m) => <li key={m} className="flex items-start gap-2 text-muted-foreground"><CircleDashed aria-hidden className="mt-0.5 size-3.5 shrink-0" />{m}</li>)}
          </ul>
        </div>
      )}

      <form className="mt-4 space-y-5" noValidate onSubmit={submit}>
        <div className="max-w-xs space-y-1.5">
          <Label htmlFor="oo-permit">TCP permit number</Label>
          <Input
            id="oo-permit" value={permit} onChange={(e) => { setPermit(e.target.value); setErrors((x) => ({ ...x, permit: "" })); }}
            placeholder="TCP0012345" maxLength={20} autoComplete="off" className="h-10 uppercase" aria-invalid={!!errors.permit}
          />
          {errors.permit && <p role="alert" className="text-xs text-destructive">{errors.permit}</p>}
        </div>
        {PAPERS.map((p) => (
          <PaperField
            key={p.type} {...p} onFile={current(data.documents, p.type)} draft={drafts[p.type]} error={errors[p.type]}
            onChange={(d) => { setDrafts((x) => ({ ...x, [p.type]: d })); setErrors((x) => ({ ...x, [p.type]: "" })); }}
          />
        ))}
        {problem.length > 0 && (
          <div role="alert" className="space-y-1 text-sm text-destructive">{problem.map((m) => <p key={m}>{m}</p>)}</div>
        )}
        <div className="flex flex-wrap items-center gap-3 border-t pt-4">
          <Button type="submit" disabled={pending}>
            {pending ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Check aria-hidden className="size-4" />}
            {data.status === "REJECTED" ? "Send it again" : "Send application"}
          </Button>
          <span className="text-xs text-muted-foreground">You keep driving for your fleets while we check it.</span>
        </div>
      </form>
    </section>
  );
}

function InReview({ data }: { data: OwnerOperator }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  function withdraw() {
    start(async () => {
      const res = await withdrawIndependent();
      if (!res.ok) return void toast.error(res.error);
      toast.success("Application withdrawn");
      router.refresh();
    });
  }
  return (
    <section className={card}>
      <Heading status={<span className={cn(pill, amber)}>In review</span>} />
      <p className="mt-2 max-w-prose text-sm text-muted-foreground">
        Our team is checking your permit, insurance and {data.car ? carName(data.car) : "car"}
        {data.submittedAt ? `, sent ${dateLabel(data.submittedAt)}` : ""}. It usually takes a day. We email you when it&apos;s decided.
      </p>
      <Papers data={data} />
      <div className="mt-4 flex border-t pt-4">
        <Button type="button" variant="ghost" className="text-destructive hover:text-destructive" disabled={pending} onClick={withdraw}>
          {pending && <Loader2 aria-hidden className="size-4 animate-spin" />}Withdraw application
        </Button>
      </div>
    </section>
  );
}

/** The permit number and the papers on file. */
function Papers({ data }: { data: OwnerOperator }) {
  const rows: [string, string][] = [
    ["TCP permit", `${data.tcpPermitNumber ?? "—"}${current(data.documents, "TCP_PERMIT")?.expiresAt ? ` · expires ${dateLabel(current(data.documents, "TCP_PERMIT")!.expiresAt!)}` : ""}`],
    ["Commercial insurance", current(data.documents, "COMMERCIAL_INSURANCE")?.expiresAt ? `Expires ${dateLabel(current(data.documents, "COMMERCIAL_INSURANCE")!.expiresAt!)}` : "On file"],
  ];
  return (
    <dl className="mt-3 grid gap-x-6 gap-y-2.5 text-sm sm:grid-cols-2">
      {rows.map(([k, v]) => <div key={k}><dt className="text-xs text-muted-foreground">{k}</dt><dd className="mt-0.5">{v}</dd></div>)}
    </dl>
  );
}

/** Approved: their own one-car business. */
function Business({ data, photos, payouts, keep }: { data: OwnerOperator; photos: Pic[]; payouts: "none" | "incomplete" | "enabled" | null; keep: number }) {
  const router = useRouter();
  const [panel, setPanel] = useState<"papers" | "permit" | "photos" | null>(null);
  const [pending, start] = useTransition();
  const v = data.business?.vehicle;
  const name = data.car ? carName(data.car) : "Your car";
  const reviewing = data.status === "PENDING";
  const onRoad = v && BOOKABLE.includes(v.status);
  const permitExpires = data.tcpPermitExpiresAt?.slice(0, 10);
  const permitDays = permitExpires ? Math.round((Date.parse(permitExpires) - Date.parse(today())) / 86_400_000) : null;

  const status = reviewing
    ? { label: "Checking new papers", cls: amber, text: "Our team is checking the papers you sent. You can take rides again once they're approved, usually within a day." }
    : !v
      ? { label: "Setting up", cls: amber, text: "Your business is approved. Your car is being added." }
      : v.status === "TEMPORARILY_UNAVAILABLE"
        ? { label: "On a break", cls: "bg-muted text-muted-foreground", text: "Your car is off the road. Riders can't book it until you're back." }
        : v.status === "PENDING_VERIFICATION"
          ? { label: "Car in review", cls: amber, text: "Our team is checking your car's new papers, usually within a day." }
          : v.status === "REJECTED"
            ? { label: "Car not approved", cls: "bg-destructive/10 text-destructive", text: `Our team couldn't approve your car${v.statusNote ? `: ${v.statusNote}` : "."} Renew its papers to send it again.` }
            : onRoad
              ? { label: "Open for rides", cls: "bg-primary/15 text-brand-ink", text: `Riders can book your ${name} in ${v.category.name}. You keep ${keep}% of each fare.` }
              : { label: VEHICLE_STATUS[v.status], cls: amber, text: "Your car can't take rides right now." };

  function availability(next: "AVAILABLE" | "TEMPORARILY_UNAVAILABLE") {
    start(async () => {
      const res = await setOwnCarAvailability(next);
      if (!res.ok) return void toast.error(res.error);
      toast.success(next === "AVAILABLE" ? "You're back on the road" : "Your car is off the road");
      router.refresh();
    });
  }

  return (
    <section className={card}>
      <Heading title="Your own business" status={<span className={cn(pill, status.cls)}>{status.label}</span>} />
      <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-start">
        {photos[0] && (
          <div className="relative aspect-[4/3] w-full shrink-0 overflow-hidden rounded-xl bg-muted sm:w-44">
            <VehiclePhoto src={photos[0].src} alt={name} sizes="(min-width: 640px) 11rem, 90vw" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 font-medium"><BadgeCheck aria-hidden className="size-4 text-brand-ink" />{name}{v && <span className="font-normal text-muted-foreground"> · {v.category.name}</span>}</p>
          <p className="mt-1 text-sm text-muted-foreground">{status.text}</p>
        </div>
      </div>

      {permitDays !== null && permitDays <= 30 && (
        <p role="status" className={cn("mt-4 flex items-start gap-2 rounded-xl p-3 text-sm", permitDays <= 0 ? "bg-destructive/10 text-destructive" : amber)}>
          <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" />
          {permitDays <= 0 ? `Your TCP permit expired on ${dateLabel(permitExpires!)}. Upload the new one to take rides again.` : `Your TCP permit expires on ${dateLabel(permitExpires!)}. Upload the new one once you have it.`}
        </p>
      )}
      {payouts && payouts !== "enabled" && (
        <p className="mt-4 flex flex-wrap items-center gap-2 rounded-xl bg-amber-500/10 p-3 text-sm">
          <AlertTriangle aria-hidden className="size-4 shrink-0 text-amber-700 dark:text-amber-400" />
          <span className="flex-1">Connect Stripe so your ride pay reaches your bank.</span>
          <Link href="/dashboard/driver?view=payouts" className="font-medium text-brand-ink underline-offset-4 hover:underline">{payouts === "incomplete" ? "Finish Stripe setup" : "Connect Stripe"}</Link>
        </p>
      )}

      <Papers data={data} />
      {v && (
        <dl className="mt-2.5 grid gap-x-6 gap-y-2.5 text-sm sm:grid-cols-2">
          <div><dt className="text-xs text-muted-foreground">Registration expires</dt><dd className="mt-0.5">{dateLabel(v.registrationExpiresAt)}</dd></div>
          <div><dt className="text-xs text-muted-foreground">Car insurance</dt><dd className="mt-0.5">{v.insuranceProvider} · expires {dateLabel(v.insuranceExpiresAt)}</dd></div>
        </dl>
      )}

      {panel === "papers" && v && <RenewPapers v={v} onDone={() => setPanel(null)} />}
      {panel === "permit" && <NewPermit data={data} onDone={() => setPanel(null)} />}
      {panel === "photos" && v && (
        <div className="mt-4 border-t pt-4">
          <VehiclePhotos embedded name={name} photos={photos} actions={{ upload: uploadOwnBusinessPhoto, arrange: arrangeOwnBusinessPhotos }} />
          <Button type="button" variant="ghost" size="sm" className="mt-2" onClick={() => setPanel(null)}>Close</Button>
        </div>
      )}

      {panel === null && v && (
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t pt-4">
          {onRoad && !reviewing && (
            <Button type="button" variant="outline" disabled={pending} onClick={() => availability("TEMPORARILY_UNAVAILABLE")}>
              {pending ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Pause aria-hidden className="size-4" />}Take a break
            </Button>
          )}
          {v.status === "TEMPORARILY_UNAVAILABLE" && (
            <Button type="button" disabled={pending} onClick={() => availability("AVAILABLE")}>
              {pending ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Play aria-hidden className="size-4" />}Back on the road
            </Button>
          )}
          <Button type="button" variant="outline" onClick={() => setPanel("papers")}><RefreshCw aria-hidden className="size-4" />Renew car papers</Button>
          <Button type="button" variant="outline" onClick={() => setPanel("permit")}><FileText aria-hidden className="size-4" />New permit or insurance</Button>
          <Button type="button" variant="outline" onClick={() => setPanel("photos")}><Camera aria-hidden className="size-4" />Photos</Button>
        </div>
      )}
    </section>
  );
}

/** New registration and car insurance details: the car goes back to review. */
function RenewPapers({ v, onDone }: { v: NonNullable<NonNullable<OwnerOperator["business"]>["vehicle"]>; onDone: () => void }) {
  const router = useRouter();
  const [values, setValues] = useState({
    registrationExpiresAt: v.registrationExpiresAt.slice(0, 10), insuranceProvider: v.insuranceProvider,
    insurancePolicyNumber: v.insurancePolicyNumber, insuranceExpiresAt: v.insuranceExpiresAt.slice(0, 10),
  });
  const [problem, setProblem] = useState<string>();
  const [pending, start] = useTransition();
  const set = (k: keyof typeof values) => (val: string) => setValues((x) => ({ ...x, [k]: val }));
  function save(e: React.FormEvent) {
    e.preventDefault();
    start(async () => {
      const res = await renewOwnPapers(values);
      if (!res.ok) return setProblem(res.error);
      toast.success("Papers sent. Our team checks them, usually within a day.");
      router.refresh();
      onDone();
    });
  }
  const date = (k: "registrationExpiresAt" | "insuranceExpiresAt", label: string) => (
    <div className="space-y-1.5">
      <Label htmlFor={`renew-${k}`}>{label}</Label>
      <DatePicker id={`renew-${k}`} placeholder="Select expiration date" min={addDays(new Date(), 1)} max={addYears(new Date(), 3)} rangeMessage="That date has passed" value={values[k]} onChange={set(k)} />
    </div>
  );
  return (
    <form className="mt-4 space-y-3 border-t pt-4" noValidate onSubmit={save}>
      <p className="text-sm text-muted-foreground">Your car goes back to review when you save, and riders can&apos;t book it until it&apos;s approved.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {date("registrationExpiresAt", "Registration expires")}
        {date("insuranceExpiresAt", "Car insurance expires")}
        <div className="space-y-1.5"><Label htmlFor="renew-company">Insurance company</Label><Input id="renew-company" className="h-10" value={values.insuranceProvider} onChange={(e) => set("insuranceProvider")(e.target.value)} /></div>
        <div className="space-y-1.5"><Label htmlFor="renew-policy">Policy number</Label><Input id="renew-policy" className="h-10" value={values.insurancePolicyNumber} onChange={(e) => set("insurancePolicyNumber")(e.target.value)} /></div>
      </div>
      {problem && <p role="alert" className="text-sm text-destructive">{problem}</p>}
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>{pending && <Loader2 aria-hidden className="size-4 animate-spin" />}Send for review</Button>
        <Button type="button" variant="ghost" disabled={pending} onClick={onDone}>Cancel</Button>
      </div>
    </form>
  );
}

/** A renewed TCP permit or commercial insurance: the business goes back to review. */
function NewPermit({ data, onDone }: { data: OwnerOperator; onDone: () => void }) {
  const router = useRouter();
  const [drafts, setDrafts] = useState<Record<Paper, PaperDraft>>({ TCP_PERMIT: { expiresAt: "" }, COMMERCIAL_INSURANCE: { expiresAt: "" } });
  const [problem, setProblem] = useState<string>();
  const [pending, start] = useTransition();
  const picked = PAPERS.filter((p) => drafts[p.type].file);
  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!picked.length) return setProblem("Upload the new permit or insurance first.");
    const undated = picked.find((p) => !(drafts[p.type].expiresAt > today()));
    if (undated) return setProblem(`Pick the date your new ${undated.noun} expires.`);
    start(async () => {
      const failed = await savePapers(drafts);
      if (failed) return setProblem(failed);
      toast.success("Sent. Our team checks it, usually within a day.");
      router.refresh();
      onDone();
    });
  }
  return (
    <form className="mt-4 space-y-4 border-t pt-4" noValidate onSubmit={save}>
      <p className="text-sm text-muted-foreground">Our team checks the new paper before your next ride. Until then, riders can&apos;t book your car.</p>
      {PAPERS.map((p) => (
        <PaperField key={p.type} {...p} onFile={current(data.documents, p.type)} draft={drafts[p.type]} onChange={(d) => setDrafts((x) => ({ ...x, [p.type]: d }))} />
      ))}
      {problem && <p role="alert" className="text-sm text-destructive">{problem}</p>}
      <div className="flex gap-2">
        <Button type="submit" disabled={pending || !picked.length}>{pending && <Loader2 aria-hidden className="size-4 animate-spin" />}Send for review</Button>
        <Button type="button" variant="ghost" disabled={pending} onClick={onDone}>Cancel</Button>
      </div>
    </form>
  );
}
