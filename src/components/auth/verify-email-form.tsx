"use client";

import Link from "next/link";
import { useActionState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { verifyEmail } from "@/lib/auth/verify-email";

/** The "Confirm my email" button opened from the email's link. */
export function VerifyEmailForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(verifyEmail, undefined);

  if (state?.verified) {
    return (
      <div role="status" className="space-y-5">
        <p className="flex items-start gap-3 rounded-2xl bg-brand-ink/10 p-4 text-sm">
          <CheckCircle2 aria-hidden className="mt-0.5 size-5 shrink-0 text-brand-ink" />
          Your email is confirmed. Ride updates, receipts and password resets will reach you here.
        </p>
        <Link href="/dashboard" className={buttonVariants({ size: "lg", className: "h-12 w-full rounded-full text-[15px]" })}>
          Go to my dashboard
        </Link>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="token" value={token} />
      {state?.error && (
        <p role="alert" className="rounded-2xl bg-destructive/10 p-4 text-sm text-destructive">
          {state.error}
        </p>
      )}
      <Button type="submit" size="lg" disabled={pending} className="h-12 w-full rounded-full text-[15px]">
        {pending && <Loader2 aria-hidden className="size-4 animate-spin" />}
        {pending ? "Confirming..." : "Confirm my email"}
      </Button>
    </form>
  );
}
