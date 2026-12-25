"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { FormField } from "@/components/common/field";
import { PasswordInput } from "@/components/common/password-input";
import { Button, buttonVariants } from "@/components/ui/button";
import { resetPassword } from "@/lib/auth/password";
import { useErrorToast } from "@/lib/use-error-toast";

/** The new-password form opened from the reset email's link. */
export function ResetForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(resetPassword, undefined);
  useErrorToast(state);
  const err = (k: string) => (state?.fields?.[k] ? { type: "server", message: state.fields[k] } : undefined);

  if (state?.expired) {
    return (
      <div role="alert" className="space-y-4">
        <p className="rounded-2xl bg-destructive/10 p-4 text-sm text-destructive">{state.error}</p>
        <Link href="/forgot-password" className={buttonVariants({ size: "lg", className: "h-12 w-full rounded-full text-[15px]" })}>
          Get a new link
        </Link>
      </div>
    );
  }

  return (
    <form action={action} noValidate className="space-y-5">
      <input type="hidden" name="token" value={token} />
      <FormField id="password" label="New password" hint="At least 10 characters" error={err("password") ?? err("token")}>
        <PasswordInput id="password" name="password" autoComplete="new-password" minLength={10} required aria-invalid={!!err("password")} />
      </FormField>
      <FormField id="confirm" label="Type it again" error={err("confirm")}>
        <PasswordInput id="confirm" name="confirm" autoComplete="new-password" required aria-invalid={!!err("confirm")} />
      </FormField>
      {state?.error && <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{state.error}</p>}
      <Button type="submit" size="lg" disabled={pending} className="h-12 w-full rounded-full text-[15px]">
        {pending && <Loader2 aria-hidden className="size-4 animate-spin" />}
        {pending ? "Saving..." : "Set new password"}
      </Button>
    </form>
  );
}
