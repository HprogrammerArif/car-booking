"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addDays, addYears } from "date-fns";
import { AlertTriangle, FileText, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { DatePicker } from "@/components/common/date-picker";
import { DocumentUpload, type UploadedFile } from "@/components/onboarding/document-upload";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { OnboardingDocument } from "@/lib/api/types";
import { updateCompany } from "@/lib/dashboards/actions";
import { recordDocument } from "@/lib/onboarding/actions";
import { cn } from "@/lib/utils";
import { dateLabel } from "./car-facts";

const card = "rounded-2xl bg-card p-5 ring-1 ring-foreground/10";

/**
 * The fleet's CPUC TCP permit: its number, and the permit itself with its
 * expiry date. Required while Rezerve requires it (`required`); optional otherwise.
 */
export function FleetPermitForm({ required, number, document, status }: {
  required: boolean; number: string; document: OnboardingDocument | null; status: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [permit, setPermit] = useState(number);
  const [file, setFile] = useState<UploadedFile | undefined>();
  const [expiresAt, setExpiresAt] = useState("");
  const [replacing, setReplacing] = useState(!document);
  const [error, setError] = useState<string | null>(null);
  const today = new Date().toISOString().slice(0, 10);
  const expired = !!document?.expiresAt && document.expiresAt.slice(0, 10) <= today;
  const missing = !document || expired || !number;
  const suspended = status === "SUSPENDED";
  const changed = permit.trim().toUpperCase() !== number || !!file;

  function save() {
    setError(null);
    if (file && !expiresAt) return setError("Choose the date the permit expires.");
    start(async () => {
      if (permit.trim().toUpperCase() !== number) {
        const res = await updateCompany({ tcpPermitNumber: permit });
        if (!res.ok) return setError(res.fields?.tcpPermitNumber ?? res.error);
      }
      if (file) {
        const res = await recordDocument("provider", { type: "TCP_PERMIT", storageKey: file.storageKey, expiresAt });
        if (!res.ok) return setError(res.error);
      }
      toast.success(required && status === "APPROVED" ? "Permit saved and sent for review" : "Permit saved");
      setFile(undefined);
      setExpiresAt("");
      setReplacing(false);
      router.refresh();
    });
  }

  return (
    <section className={cn(card, required && missing && "ring-amber-500/50")}>
      <h2 className="text-[15px] font-semibold tracking-tight">TCP permit</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {required
          ? "Your company's charter-party carrier permit from the CPUC. Rezerve requires it: your cars take rides only while it's on file and in date. A new permit is checked by our team first."
          : "Your company's charter-party carrier permit from the CPUC. Optional for now; adding it keeps you ready if Rezerve starts requiring it."}
      </p>
      {required && missing && (
        <p className="mt-3 flex items-start gap-2 rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-300">
          <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" />
          {expired ? "Your TCP permit has expired. Your cars can't take rides until you upload the new one." : "Add your TCP permit number and upload the permit. Your cars can't take rides until you do."}
        </p>
      )}
      <form className="mt-4 space-y-4" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <div className="max-w-xs space-y-1.5">
          <Label htmlFor="fleet-tcp-number">Permit number</Label>
          <Input id="fleet-tcp-number" value={permit} onChange={(e) => setPermit(e.target.value)} placeholder="TCP0012345" maxLength={20} disabled={suspended} className="h-9 uppercase" />
        </div>
        {!replacing && document ? (
          <div className="flex flex-wrap items-center gap-3 rounded-xl bg-muted/50 p-3 text-sm">
            <FileText aria-hidden className="size-4 shrink-0 text-brand-ink" />
            <span className="min-w-0 flex-1">
              <span className="block font-medium">TCP permit</span>
              <span className={cn("text-xs", expired ? "text-destructive" : "text-muted-foreground")}>
                {expired ? "Expired" : "On file"}{document.expiresAt ? `, ${expired ? "on" : "expires"} ${dateLabel(document.expiresAt)}` : ""}
              </span>
            </span>
            <Button type="button" size="sm" variant="outline" disabled={suspended} onClick={() => setReplacing(true)}><RefreshCw aria-hidden className="size-3.5" />Replace</Button>
          </div>
        ) : (
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">The permit</legend>
            <DocumentUpload id="fleet-tcp" type="TCP_PERMIT" value={file} onChange={setFile} invalid={!!error && !file} />
            <div className="max-w-xs space-y-1.5">
              <Label htmlFor="fleet-tcp-expires">Expires</Label>
              <DatePicker
                id="fleet-tcp-expires" placeholder="Select expiration date" min={addDays(new Date(), 1)} max={addYears(new Date(), 5)}
                rangeMessage="This permit has expired" value={expiresAt} onChange={setExpiresAt} aria-invalid={!!error && !!file && !expiresAt}
              />
            </div>
            {document && <Button type="button" size="sm" variant="ghost" onClick={() => { setFile(undefined); setExpiresAt(""); setReplacing(false); }}>Keep the one on file</Button>}
          </fieldset>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={pending || suspended || !changed}>{pending && <Loader2 aria-hidden className="size-4 animate-spin" />}Save permit</Button>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </div>
      </form>
    </section>
  );
}
