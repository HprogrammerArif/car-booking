"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Check, ExternalLink, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { decideOwnerOperator } from "@/lib/dashboards/actions";
import type { OwnerOperator } from "@/lib/api/types";
import { VERIFICATION } from "@/lib/format";
import { formatPhone } from "@/lib/phone";
import { cn } from "@/lib/utils";
import { CarFacts, carName, dateLabel, pill } from "./car-facts";
import { VehiclePhoto } from "./vehicle-photo";

export type OwnerOperatorReview = OwnerOperator & { pictures: { id: string; src: string }[]; docs: { label: string; href: string }[] };
type Category = { id: string; name: string; passengers: number };

const selectClass = "h-9 w-full rounded-lg border border-input bg-background shadow-xs px-2.5 text-sm outline-none hover:border-foreground/30 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";
const TONE: Record<string, string> = {
  PENDING: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
  APPROVED: "bg-primary/15 text-brand-ink",
  REJECTED: "bg-destructive/10 text-destructive",
  SUSPENDED: "bg-destructive/10 text-destructive",
};

/**
 * Owner-operators: drivers who drive their own car for themselves. The admin
 * checks the TCP permit, commercial insurance and car, picks the car's class,
 * and approves; that sets up their one-car business.
 */
export function AdminOwnerOperators({ items, categories }: { items: OwnerOperatorReview[]; categories: Category[] }) {
  const [showAll, setShowAll] = useState(false);
  const waiting = items.filter((i) => i.status === "PENDING");
  const shown = showAll ? items : waiting;
  return (
    <section className="rounded-2xl bg-card p-5 ring-1 ring-foreground/5" aria-labelledby="oo-admin">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="oo-admin" className="text-[15px] font-semibold tracking-tight">Owner-operators</h2>
        {items.length > waiting.length && (
          <Button type="button" variant="ghost" size="sm" onClick={() => setShowAll((v) => !v)}>
            {showAll ? "Only those waiting" : `Show all (${items.length})`}
          </Button>
        )}
      </div>
      <p className="mt-1 max-w-prose text-sm text-muted-foreground">
        Drivers with their own car, TCP permit and commercial insurance who drive without a fleet. They keep the fleet share of each fare.
      </p>
      {shown.length ? (
        <ul className="mt-4 space-y-3">{shown.map((o) => <Applicant key={o.driverId} o={o} categories={categories} />)}</ul>
      ) : (
        <p className="mt-4 text-sm text-muted-foreground">No owner-operators waiting.</p>
      )}
    </section>
  );
}

function Applicant({ o, categories }: { o: OwnerOperatorReview; categories: Category[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [categoryId, setCategoryId] = useState(o.business?.vehicle?.categoryId ?? "");
  const [asking, setAsking] = useState<"REJECTED" | "SUSPENDED" | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string>();
  const car = o.car;
  const needsClass = !o.business?.vehicle;
  const blocked = o.driverStatus !== "APPROVED"
    ? "Approve their driver profile first (under Drivers)."
    : o.missing.length ? o.missing.join(" ") : undefined;
  const select = `oo-class-${o.driverId}`;

  function decide(decision: "APPROVED" | "REJECTED" | "SUSPENDED") {
    setError(undefined);
    if (decision === "APPROVED" && needsClass && !categoryId) return setError("Pick the vehicle class for their car.");
    start(async () => {
      const res = await decideOwnerOperator(o.driverId, decision, decision === "APPROVED" ? undefined : note, needsClass ? categoryId : undefined);
      if (!res.ok) return setError(res.error);
      toast.success(decision === "APPROVED" ? `${o.name} can take rides with their own car now` : decision === "REJECTED" ? "Application rejected" : "Owner-operator suspended");
      setAsking(null);
      setNote("");
      router.refresh();
    });
  }

  return (
    <li className="rounded-xl p-4 ring-1 ring-foreground/10">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="font-medium">{o.name}</p>
        {o.status && <span className={cn(pill, TONE[o.status])}>{o.status === "PENDING" && o.business ? "New papers" : VERIFICATION[o.status]}</span>}
      </div>
      <p className="mt-0.5 text-sm text-muted-foreground">
        {o.email}{o.phone ? ` · ${formatPhone(o.phone)}` : ""} · driver profile {VERIFICATION[o.driverStatus].toLowerCase()}
        {o.submittedAt ? ` · sent ${dateLabel(o.submittedAt)}` : ""}
      </p>
      {o.note && o.status !== "PENDING" && <p className="mt-1 text-sm text-muted-foreground">Note: {o.note}</p>}
      {o.status === "PENDING" && o.note && <p className="mt-1 text-sm">{o.note}</p>}

      <dl className="mt-3 grid gap-x-6 gap-y-2.5 text-sm sm:grid-cols-3">
        <div><dt className="text-xs text-muted-foreground">TCP permit</dt><dd className="mt-0.5 font-mono text-[13px]">{o.tcpPermitNumber ?? "—"}</dd></div>
        {o.business?.vehicle && <div><dt className="text-xs text-muted-foreground">Class</dt><dd className="mt-0.5">{o.business.vehicle.category.name}</dd></div>}
      </dl>
      {o.docs.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2">
          {o.docs.map((d) => (
            <li key={d.href}>
              <a href={d.href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-lg bg-muted/60 px-2.5 py-1.5 text-xs font-medium hover:bg-muted">
                <ExternalLink aria-hidden className="size-3.5" />{d.label}
              </a>
            </li>
          ))}
        </ul>
      )}

      {car && (
        <div className="mt-4 border-t pt-3">
          <p className="text-sm font-medium">{carName(car)}</p>
          {o.pictures.length > 0 && (
            <ul className="mt-2 flex gap-2 overflow-x-auto pb-1" aria-label={`Photos of the ${carName(car)}`}>
              {o.pictures.map((p, i) => (
                <li key={p.id} className="relative aspect-[4/3] w-32 shrink-0 overflow-hidden rounded-lg bg-muted ring-1 ring-foreground/10">
                  <VehiclePhoto src={p.src} alt={`${carName(car)}, photo ${i + 1}`} sizes="8rem" />
                </li>
              ))}
            </ul>
          )}
          <CarFacts car={o.business?.vehicle ? { ...car, ...o.business.vehicle } : car} />
        </div>
      )}

      {o.status === "PENDING" && blocked && (
        <p className="mt-3 flex items-start gap-2 rounded-lg bg-amber-500/10 p-2.5 text-sm">
          <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0 text-amber-700 dark:text-amber-400" />{blocked}
        </p>
      )}

      <div className="mt-4 border-t pt-4">
        {asking ? (
          <div className="space-y-2">
            <Label htmlFor={`oo-note-${o.driverId}`}>{asking === "REJECTED" ? "Reason for rejecting" : "Reason for suspending"}</Label>
            <Textarea id={`oo-note-${o.driverId}`} value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="They see this on their dashboard." />
            <div className="flex gap-2">
              <Button type="button" variant="destructive" disabled={pending || note.trim().length < 2} onClick={() => decide(asking)}>
                {pending && <Loader2 aria-hidden className="size-4 animate-spin" />}{asking === "REJECTED" ? "Reject" : "Suspend"}
              </Button>
              <Button type="button" variant="ghost" disabled={pending} onClick={() => setAsking(null)}>Cancel</Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            {o.status !== "APPROVED" && needsClass && (
              <div className="flex-1 space-y-1.5">
                <Label htmlFor={select}>Vehicle class for their car</Label>
                <select id={select} value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={selectClass}>
                  <option value="" disabled>Choose a class</option>
                  {categories.map((k) => (
                    <option key={k.id} value={k.id}>{k.name} (up to {k.passengers} riders){car && k.passengers > car.passengerCapacity ? " · needs more seats" : ""}</option>
                  ))}
                </select>
              </div>
            )}
            {o.status !== "APPROVED" && (
              <Button type="button" disabled={pending || !!blocked} title={blocked} onClick={() => decide("APPROVED")}>
                {pending ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Check aria-hidden className="size-4" />}
                {o.status === "SUSPENDED" ? "Reinstate" : "Approve"}
              </Button>
            )}
            {o.status === "PENDING" && (
              <Button type="button" variant="outline" className="text-destructive hover:text-destructive" disabled={pending} onClick={() => setAsking("REJECTED")}>
                <X aria-hidden className="size-4" />Reject
              </Button>
            )}
            {(o.status === "APPROVED" || (o.status === "PENDING" && o.business)) && (
              <Button type="button" variant="ghost" className="text-destructive hover:text-destructive" disabled={pending} onClick={() => setAsking("SUSPENDED")}>Suspend</Button>
            )}
          </div>
        )}
        {error && <p role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
      </div>
    </li>
  );
}
