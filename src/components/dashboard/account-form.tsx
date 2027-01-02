"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PhoneInput } from "@/components/common/phone-input";
import { changePassword, deleteAccount, saveProfile, setEmailOptOut, setJobAlerts, type AccountResult } from "@/lib/auth/account-actions";
import type { EmailTopic } from "@/lib/api/types";
import type { AccountSettings } from "@/lib/dashboards/types";
import { SavedPlacesCard } from "./saved-places-card";
import { cn } from "@/lib/utils";

const card = "rounded-2xl bg-card p-5 ring-1 ring-foreground/5";

/** Runs an account action and shows the outcome; `fields` holds errors per input. */
function useAction() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const [fields, setFields] = useState<Record<string, string>>({});
  function run(fn: () => Promise<AccountResult>, success: string, then?: () => void) {
    setError(undefined);
    setFields({});
    start(async () => {
      const res = await fn();
      if (!res.ok) {
        setError(res.error);
        setFields(res.fields ?? {});
        toast.error(res.error);
        return;
      }
      toast.success(success);
      then?.();
      router.refresh();
    });
  }
  return { pending, error, fields, run };
}

function Problem({ text }: { text?: string }) {
  return text ? <p role="alert" className="text-sm text-destructive">{text}</p> : null;
}

function FieldError({ text }: { text?: string }) {
  return text ? <p className="text-xs text-destructive">{text}</p> : null;
}

/** The Account view: details, job alerts (drivers), password and deleting the account. */
export function AccountForm({ account }: { account: AccountSettings }) {
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <DetailsCard account={account} />
      {account.places && <SavedPlacesCard places={account.places} />}
      <PasswordCard hasPassword={account.hasPassword} />
      {(account.jobAlerts !== undefined || account.emailOptOut) && <EmailsCard account={account} />}
      <DeleteCard account={account} />
    </div>
  );
}

function DetailsCard({ account }: { account: AccountSettings }) {
  const { pending, error, fields, run } = useAction();
  const [phone, setPhone] = useState(account.phone);
  return (
    <section className={card}>
      <h2 className="text-[15px] font-semibold tracking-tight">Your details</h2>
      <p className="mt-1 text-sm text-muted-foreground">{account.role === "customer" ? "Drivers see your name and phone number when you book." : account.role === "driver" ? "Riders see your name, and can call or text this number during their ride with you." : "How we reach you about your account."}</p>
      <form
        className="mt-4 space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          const name = String(new FormData(e.currentTarget).get("name") ?? "");
          run(() => saveProfile({ name, phone }), "Details saved");
        }}
      >
        <div className="space-y-1.5">
          <Label htmlFor="acc-name">Name</Label>
          <Input id="acc-name" name="name" required defaultValue={account.name} autoComplete="name" aria-invalid={!!fields.name} className="h-9" />
          <FieldError text={fields.name} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="acc-phone">Mobile phone</Label>
          <PhoneInput id="acc-phone" value={phone} onChange={setPhone} aria-invalid={!!fields.phone} />
          <FieldError text={fields.phone} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="acc-email">Email</Label>
          <Input id="acc-email" value={account.email} readOnly disabled className="h-9" />
          <p className="text-xs text-muted-foreground">
            To change your email, <Link href="/contact" className="font-medium text-brand-ink underline-offset-4 hover:underline">contact us</Link>.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Button type="submit" disabled={pending}>{pending && <Loader2 aria-hidden className="size-4 animate-spin" />}Save details</Button>
          <Problem text={error} />
        </div>
      </form>
    </section>
  );
}

function PasswordCard({ hasPassword }: { hasPassword: boolean }) {
  const { pending, error, fields, run } = useAction();
  return (
    <section className={card}>
      <h2 className="text-[15px] font-semibold tracking-tight">{hasPassword ? "Password" : "Add a password"}</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {hasPassword
          ? "Changing it signs you out on your other devices."
          : "You sign in with Google. Add a password to also sign in with your email."}
      </p>
      <form
        className="mt-4 space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const v = Object.fromEntries(new FormData(form)) as Record<string, string>;
          run(
            () => changePassword({ currentPassword: v.currentPassword ?? "", newPassword: v.newPassword ?? "", confirmPassword: v.confirmPassword ?? "" }),
            hasPassword ? "Password changed" : "Password added",
            () => form.reset(),
          );
        }}
      >
        {hasPassword && (
          <div className="space-y-1.5">
            <Label htmlFor="acc-current">Current password</Label>
            <Input id="acc-current" name="currentPassword" type="password" required autoComplete="current-password" aria-invalid={!!fields.currentPassword} className="h-9" />
            <FieldError text={fields.currentPassword} />
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="acc-new">New password</Label>
            <Input id="acc-new" name="newPassword" type="password" required minLength={10} autoComplete="new-password" aria-invalid={!!fields.newPassword} className="h-9" />
            <FieldError text={fields.newPassword ?? undefined} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="acc-confirm">Type it again</Label>
            <Input id="acc-confirm" name="confirmPassword" type="password" required autoComplete="new-password" aria-invalid={!!fields.confirmPassword} className="h-9" />
            <FieldError text={fields.confirmPassword} />
          </div>
        </div>
        <p className="text-xs text-muted-foreground">At least 10 characters.</p>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={pending}>{pending && <Loader2 aria-hidden className="size-4 animate-spin" />}{hasPassword ? "Change password" : "Add password"}</Button>
          <Problem text={error} />
        </div>
      </form>
    </section>
  );
}

/** Emails each role can turn off. Booking, payment and security emails always come. */
const EMAIL_CHOICES: Record<AccountSettings["role"], { topic: EmailTopic; label: string; hint: string }[]> = {
  customer: [{ topic: "receipts", label: "Receipts after each ride", hint: "You can still download every receipt from My rides." }],
  driver: [{ topic: "reminders", label: "Reminders before my license expires", hint: "30 and 7 days before. An expired license stops new jobs." }],
  provider: [
    { topic: "new-bookings", label: "New rides my drivers can take", hint: "Sent when a ride is booked that one of your drivers and cars fits, so you can assign it." },
    { topic: "reminders", label: "Reminders before papers expire", hint: "Your cars' registration and insurance, and your drivers' licenses, 30 and 7 days before." },
  ],
  admin: [
    { topic: "new-bookings", label: "Every new booking", hint: "Sent when a ride is booked (and paid, when paying online)." },
    { topic: "no-driver", label: "Rides starting soon with no driver", hint: "Sent when pickup is under 2 hours away and no driver has accepted." },
  ],
};

function EmailsCard({ account }: { account: AccountSettings }) {
  const { pending, error, run } = useAction();
  const [alerts, setAlerts] = useState(account.jobAlerts);
  const [off, setOff] = useState<EmailTopic[]>(account.emailOptOut ?? []);
  const choices = account.emailOptOut ? EMAIL_CHOICES[account.role] : [];
  return (
    <section className={card}>
      <h2 className="text-[15px] font-semibold tracking-tight">Email notifications</h2>
      <p className="mt-1 text-sm text-muted-foreground">Choose what we email you. Booking, payment and security emails always come.</p>
      <div className="mt-4 space-y-3.5">
        {alerts !== undefined && (
          <div className="flex items-start gap-2.5">
            <Checkbox
              id="acc-alerts" checked={alerts} disabled={pending}
              onCheckedChange={(c) => {
                const next = c === true;
                setAlerts(next);
                run(() => setJobAlerts(next), next ? "Job alerts on" : "Job alerts off");
              }}
            />
            <div>
              <Label htmlFor="acc-alerts" className="text-sm font-normal leading-snug">New jobs I can take</Label>
              <p className="mt-0.5 text-xs text-muted-foreground">Only jobs for your car&apos;s class and size, while you&apos;re on shift. The first driver to accept gets the job.</p>
            </div>
          </div>
        )}
        {choices.map((c) => {
          const id = `acc-email-${c.topic}`;
          return (
            <div key={c.topic} className="flex items-start gap-2.5">
              <Checkbox
                id={id} checked={!off.includes(c.topic)} disabled={pending}
                onCheckedChange={(v) => {
                  const next = v === true ? off.filter((t) => t !== c.topic) : [...off, c.topic];
                  setOff(next);
                  run(() => setEmailOptOut(next), v === true ? "Emails on" : "Emails off");
                }}
              />
              <div>
                <Label htmlFor={id} className="text-sm font-normal leading-snug">{c.label}</Label>
                <p className="mt-0.5 text-xs text-muted-foreground">{c.hint}</p>
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-2"><Problem text={error} /></div>
    </section>
  );
}

function DeleteCard({ account }: { account: AccountSettings }) {
  const { pending, error, fields, run } = useAction();
  const [open, setOpen] = useState(false);
  if (!account.canDelete) {
    return (
      <section className={card}>
        <h2 className="text-[15px] font-semibold tracking-tight">Close your account</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {account.role === "provider"
            ? "A fleet account has cars, drivers and payouts to settle first. "
            : "Admin accounts are closed by another admin. "}
          <Link href="/contact" className="font-medium text-brand-ink underline-offset-4 hover:underline">Contact us</Link> and we&apos;ll help.
        </p>
      </section>
    );
  }
  return (
    <section className={cn(card, "lg:col-span-2")}>
      <h2 className="text-[15px] font-semibold tracking-tight">Delete your account</h2>
      <p className="mt-1 max-w-prose text-sm text-muted-foreground">
        This removes your name, phone number and sign-in for good{account.role === "driver" ? ", along with your license and documents" : ""}.
        Past rides and payments stay in our records without your name, because tax and payment laws require it.
        {account.role === "customer" ? " Cancel any upcoming rides first." : " Finish or release any accepted jobs first."}
      </p>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger render={<Button type="button" variant="outline" className="mt-4 text-destructive hover:text-destructive" />}>
          Delete my account
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete your account?</DialogTitle>
            <DialogDescription>You can&apos;t undo this. You&apos;ll be signed out, and you&apos;d need a new account to book or drive again.</DialogDescription>
          </DialogHeader>
          <form
            id="delete-account"
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              const v = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
              run(() => deleteAccount({ confirm: v.confirm ?? "", password: v.password ?? "" }), "Your account is deleted");
            }}
          >
            {account.hasPassword && (
              <div className="space-y-1.5">
                <Label htmlFor="del-password">Your password</Label>
                <Input id="del-password" name="password" type="password" required autoComplete="current-password" aria-invalid={!!fields.password} className="h-9" />
                <FieldError text={fields.password} />
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="del-confirm">Type DELETE to confirm</Label>
              <Input id="del-confirm" name="confirm" required autoComplete="off" aria-invalid={!!fields.confirm} className="h-9" />
              <FieldError text={fields.confirm} />
            </div>
            <Problem text={error} />
          </form>
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="ghost" />}>Keep my account</DialogClose>
            <Button type="submit" form="delete-account" variant="destructive" disabled={pending}>
              {pending && <Loader2 aria-hidden className="size-4 animate-spin" />}Delete my account
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
