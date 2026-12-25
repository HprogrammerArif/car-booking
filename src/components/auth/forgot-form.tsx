"use client";

import { useActionState } from "react";
import { Loader2, MailCheck } from "lucide-react";
import { FormField } from "@/components/common/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requestPasswordReset } from "@/lib/auth/password";
import { useErrorToast } from "@/lib/use-error-toast";

export function ForgotForm({ email: initialEmail = "" }: { email?: string }) {
  const [state, action, pending] = useActionState(requestPasswordReset, undefined);
  useErrorToast(state);
  const err = (k: string) => (state?.fields?.[k] ? { type: "server", message: state.fields[k] } : undefined);

  if (state?.sent) {
    return (
      <div role="status" className="space-y-4">
        <div className="flex gap-3 rounded-2xl bg-primary/15 p-4 text-sm">
          <MailCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-brand-ink" />
          <p>
            If <span className="font-medium">{state.sent}</span> has a Rezerve account, a reset link is on its way. It works for 30 minutes.
          </p>
        </div>
        <p className="text-sm text-muted-foreground">
          Nothing after a few minutes? Check your spam folder, or make sure you used the email you signed up with.
        </p>
        <form action={action}>
          <input type="hidden" name="email" value={state.sent} />
          <Button type="submit" variant="outline" size="lg" disabled={pending} className="h-12 w-full rounded-full text-[15px]">
            {pending && <Loader2 aria-hidden className="size-4 animate-spin" />}
            Send the link again
          </Button>
        </form>
      </div>
    );
  }

  return (
    <form action={action} noValidate className="space-y-5">
      <FormField id="email" label="Email" error={err("email")}>
        <Input id="email" name="email" type="email" autoComplete="email" defaultValue={state?.email ?? initialEmail} required aria-invalid={!!err("email")} />
      </FormField>
      {state?.error && <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{state.error}</p>}
      <Button type="submit" size="lg" disabled={pending} className="h-12 w-full rounded-full text-[15px]">
        {pending && <Loader2 aria-hidden className="size-4 animate-spin" />}
        {pending ? "Sending..." : "Send reset link"}
      </Button>
    </form>
  );
}
