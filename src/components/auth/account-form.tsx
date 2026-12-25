"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { FormField } from "@/components/common/field";
import { PasswordInput } from "@/components/common/password-input";
import { PhoneInput } from "@/components/common/phone-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { signUp } from "@/lib/auth/actions";
import { canAccess, safeReturnPath } from "@/lib/auth/roles";
import { phoneSchema } from "@/lib/phone";
import { GoogleButton, OrDivider } from "./google-button";

export type AccountRole = "CUSTOMER" | "DRIVER" | "PROVIDER";

const base = {
  name: z.string().trim().min(2, "Enter your full name"),
  email: z.string().email("Enter a valid email"),
  phone: phoneSchema,
  password: z.string().min(10, "Use at least 10 characters").max(200),
};
const personSchema = z.object(base);
const companySchema = z.object({ ...base, companyName: z.string().trim().min(2, "Enter your company name").max(200) });
type Values = z.infer<typeof companySchema>;

const SUBMIT: Record<AccountRole, string> = {
  CUSTOMER: "Create account",
  DRIVER: "Create account and continue",
  PROVIDER: "Create account and continue",
};

/**
 * The account step of sign-up: Google, or name, email, phone and password.
 * Riders go on to their dashboard (or the ride they were booking); drivers and
 * fleets go on to onboarding, which they must finish before anything else.
 */
export function AccountForm({ role }: { role: AccountRole }) {
  const router = useRouter();
  const next = safeReturnPath(useSearchParams().get("next"));
  const [pending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string>();
  const { register, control, handleSubmit, setError, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(role === "PROVIDER" ? companySchema : personSchema) as never,
  });

  const submit = (v: Values) =>
    startTransition(async () => {
      setServerError(undefined);
      const account = { name: v.name, email: v.email, password: v.password, phone: v.phone };
      const res = await signUp(role === "PROVIDER" ? { role, ...account, companyName: v.companyName } : { role, ...account });
      if (!res.ok) {
        for (const [k, message] of Object.entries(res.fields ?? {})) {
          const field = k === "displayName" ? "companyName" : k;
          if (field in v) setError(field as keyof Values, { message });
        }
        setServerError(res.error);
        toast.error(res.error);
        return;
      }
      toast.success("Your account is ready");
      // A rider goes back to the ride they were booking, if that's where they came from.
      router.replace(role === "CUSTOMER" && next && canAccess("customer", next) ? next : res.path);
      router.refresh();
    });

  return (
    <div className="space-y-6">
      <GoogleButton role={role} next={role === "CUSTOMER" ? next : null} context="signup" />
      <OrDivider />
      <form noValidate onSubmit={handleSubmit(submit)} className="space-y-5">
        <FormField id="name" label="Full name" error={errors.name}><Input id="name" autoComplete="name" {...register("name")} aria-invalid={!!errors.name} /></FormField>
        {role === "PROVIDER" && (
          <FormField id="companyName" label="Company name" error={errors.companyName} hint="Shown to riders and drivers"><Input id="companyName" autoComplete="organization" {...register("companyName")} aria-invalid={!!errors.companyName} /></FormField>
        )}
        <FormField id="email" label="Email" error={errors.email}><Input id="email" type="email" autoComplete="email" {...register("email")} aria-invalid={!!errors.email} /></FormField>
        <FormField id="phone" label="Mobile phone" error={errors.phone}><Controller name="phone" control={control} render={({ field }) => <PhoneInput id="phone" value={field.value} onChange={field.onChange} onBlur={field.onBlur} ref={field.ref} aria-invalid={!!errors.phone} />} /></FormField>
        <FormField id="password" label="Password" error={errors.password} hint="At least 10 characters"><PasswordInput id="password" autoComplete="new-password" {...register("password")} aria-invalid={!!errors.password} /></FormField>
        {serverError && <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{serverError}</p>}
        <Button type="submit" size="lg" disabled={pending} className="h-12 w-full rounded-full text-[15px]">
          {pending && <Loader2 aria-hidden className="size-4 animate-spin" />}
          {pending ? "Creating account..." : SUBMIT[role]}
        </Button>
      </form>
    </div>
  );
}
