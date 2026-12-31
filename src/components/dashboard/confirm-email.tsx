"use client";

import { useEffect, useState, useTransition } from "react";
import { Loader2, MailCheck, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { resendVerification } from "@/lib/auth/verify-email";

const DISMISSED = "rezerve:confirm-email-dismissed";

/**
 * A reminder to confirm the account's email, with a button for a new link.
 * Nothing is locked while it's unconfirmed. "Not now" hides it for this visit.
 */
export function ConfirmEmail({ email }: { email: string }) {
  // Hidden until mounted, so a dismissed reminder doesn't flash in.
  const [hidden, setHidden] = useState(true);
  // Reading this visit's choice once on mount; there is no event for it.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setHidden(!!sessionStorage.getItem(DISMISSED)), []);
  const [sent, setSent] = useState(false);
  const [pending, start] = useTransition();
  if (hidden) return null;

  const dismiss = () => { sessionStorage.setItem(DISMISSED, "1"); setHidden(true); };
  const resend = () => start(async () => {
    const res = await resendVerification();
    if (!res.ok) {
      if (res.done) { toast.success("Your email is already confirmed"); return setHidden(true); }
      toast.error(res.error);
      return;
    }
    if (!res.sent) { toast.error("We couldn't send the email just now. Try again later."); return; }
    setSent(true);
    toast.success(`Sent to ${email}`);
  });

  return (
    <div role="region" aria-label="Confirm your email" className="flex items-center gap-3 border-b bg-card px-4 py-2.5 md:px-6">
      <MailCheck aria-hidden className="size-5 shrink-0 text-brand-ink" />
      <div className="min-w-0 flex-1 text-sm leading-snug">
        <p className="font-medium">Confirm your email</p>
        <p className="truncate text-xs text-muted-foreground">
          {sent ? `Check ${email} for the link (and your spam folder).` : `Open the link we sent to ${email}, so ride updates and receipts reach you.`}
        </p>
      </div>
      {!sent && (
        <Button size="sm" variant="outline" disabled={pending} onClick={resend} className="shrink-0">
          {pending && <Loader2 aria-hidden className="size-4 animate-spin" />}Send a new link
        </Button>
      )}
      <button type="button" onClick={dismiss} aria-label="Not now" className="-mr-1 grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted">
        <X aria-hidden className="size-4" />
      </button>
    </div>
  );
}
