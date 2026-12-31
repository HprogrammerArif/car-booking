"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Flag, PhoneCall } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { SafetyReport } from "@/lib/api/types";
import { when } from "@/lib/format";
import { CATEGORIES_FOR, SAFETY_CATEGORIES, SAFETY_STATUS, type SafetyCategory } from "@/lib/safety/categories";
import { reportProblem } from "@/lib/safety/actions";
import { cn } from "@/lib/utils";

/**
 * "Report a problem" on a ride, for its rider or driver: what happened, and
 * whether it's happening now. Our team is emailed. `reports`: what they've
 * already sent about this ride, with where each stands.
 */
export function ReportProblem({ bookingId, as, reports = [], tz }: {
  bookingId: string; as: "rider" | "driver"; reports?: SafetyReport[]; tz?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<SafetyCategory | "">("");
  const [description, setDescription] = useState("");
  const [urgent, setUrgent] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  const list = reports.length > 0 && (
    <ul className="space-y-2">
      {reports.map((r) => (
        <li key={r.id} className="rounded-lg bg-muted/60 px-3 py-2 text-sm">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span className="font-medium">{r.categoryLabel}</span>
            <span className={cn("text-xs", r.status === "RESOLVED" ? "text-brand-ink" : "text-muted-foreground")}>{SAFETY_STATUS[r.status]} · {when(r.createdAt, tz)}</span>
          </div>
          {r.resolutionNote && <p className="mt-1 text-muted-foreground">Our team: {r.resolutionNote}</p>}
        </li>
      ))}
    </ul>
  );

  if (!open) {
    return (
      <div className="space-y-3">
        {list}
        <Button variant="outline" onClick={() => setOpen(true)}><Flag aria-hidden className="size-4" /> Report a problem</Button>
      </div>
    );
  }

  return (
    <div className="space-y-4 rounded-2xl border bg-card p-5">
      <div>
        <h2 className="text-base font-semibold">Report a problem</h2>
        <p className="mt-1 text-sm text-muted-foreground">Our safety team reads every report. {as === "rider" ? "The driver doesn't see who reported." : "The rider doesn't see who reported."}</p>
      </div>
      <p className="flex items-start gap-2 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
        <PhoneCall aria-hidden className="mt-0.5 size-4 shrink-0" />
        <span>In danger right now? Call <a href="tel:911" className="font-semibold underline">911</a> first, then tell us here.</span>
      </p>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">What happened?</legend>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES_FOR[as].map((c) => (
            <button
              key={c} type="button" aria-pressed={category === c} onClick={() => setCategory(c)}
              className={cn("rounded-full border px-3 py-1.5 text-sm transition-colors", category === c ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted")}
            >
              {SAFETY_CATEGORIES[c]}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="space-y-1.5">
        <Label htmlFor={`report-${bookingId}`}>Tell us more</Label>
        <Textarea
          id={`report-${bookingId}`} rows={4} maxLength={2000} value={description} onChange={(e) => setDescription(e.target.value)}
          placeholder="What happened, and when during the ride?"
        />
      </div>
      <label className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm">
        <input type="checkbox" checked={urgent} onChange={(e) => setUrgent(e.target.checked)} className="mt-0.5 size-4 accent-primary" />
        <span>
          <span className="font-medium">It&apos;s happening now, or someone was hurt</span>
          <span className="block text-muted-foreground">We put it at the top of the list and contact you first.</span>
        </span>
      </label>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button
          disabled={pending}
          onClick={() => start(async () => {
            if (!category) return setError("Choose what happened.");
            const res = await reportProblem({ bookingId, category, description, urgent });
            if (!res.ok) return setError(res.error);
            toast.success("Thanks for telling us. Our team will look into it.");
            setOpen(false);
            setCategory("");
            setDescription("");
            setUrgent(false);
            setError(undefined);
            router.refresh();
          })}
        >
          {pending ? "Sending..." : "Send report"}
        </Button>
        <Button variant="ghost" disabled={pending} onClick={() => setOpen(false)}>Cancel</Button>
      </div>
    </div>
  );
}
