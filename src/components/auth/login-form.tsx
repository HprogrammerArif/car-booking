"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import { CircleCheck, Loader2 } from "lucide-react";
import { FormField } from "@/components/common/field";
import { PasswordInput } from "@/components/common/password-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { login } from "@/lib/auth/actions";
import { useErrorToast } from "@/lib/use-error-toast";

export function LoginForm() {
  const params = useSearchParams();
  const next = params.get("next") ?? "";
  const justReset = params.get("reset") === "1";
  const [state, action, pending] = useActionState(login, undefined);
  useErrorToast(state);
  const err = (k: string) => (state?.fields?.[k] ? { type: "server", message: state.fields[k] } : undefined);

  return (
    <form action={action} noValidate className="space-y-5">
      {justReset && !state && (
        <p role="status" className="flex items-start gap-2 rounded-xl bg-primary/15 px-4 py-3 text-sm">
          <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-brand-ink" />
          Your password was changed. Log in with your new one.
        </p>
      )}
      <input type="hidden" name="next" value={next} />
      <FormField id="email" label="Email" error={err("email")}>
        <Input id="email" name="email" type="email" autoComplete="email" defaultValue={state?.email} required aria-invalid={!!err("email")} />
      </FormField>
      <FormField id="password" label="Password" error={err("password")}>
        <PasswordInput id="password" name="password" autoComplete="current-password" required aria-invalid={!!err("password")} />
      </FormField>
      <p className="-mt-2 text-right text-sm">
        <Link href="/forgot-password" className="font-medium text-brand-ink hover:underline">Forgot password?</Link>
      </p>
      {state?.error && <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{state.error}</p>}
      <Button type="submit" size="lg" disabled={pending} className="h-12 w-full rounded-full text-[15px]">
        {pending && <Loader2 aria-hidden className="size-4 animate-spin" />}
        {pending ? "Signing in..." : "Log in"}
      </Button>
    </form>
  );
}
