"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Check, Copy, Mail, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { BRAND } from "@/lib/config";
import { cn } from "@/lib/utils";

const TOPICS = ["A ride", "Payment or refund", "My account", "Driving with us", "Fleets", "Something else"] as const;
const WITH_REFERENCE = new Set<string>(["A ride", "Payment or refund"]);

const schema = z.object({
  topic: z.enum(TOPICS),
  reference: z.string().trim().max(20, "That doesn't look like a ride reference").optional(),
  name: z.string().trim().min(2, "Enter your name"),
  email: z.string().email("Enter a valid email"),
  message: z.string().trim().min(10, "Tell us a bit more (10+ characters)"),
});
type Values = z.infer<typeof schema>;

function compose(v: Values) {
  const ref = WITH_REFERENCE.has(v.topic) && v.reference ? v.reference.toUpperCase() : "";
  const subject = `[${v.topic}] ${ref ? `${ref} · ` : ""}Message from ${v.name}`;
  const body = `${v.message.trim()}\n\n—\nName: ${v.name}\nEmail: ${v.email}${ref ? `\nRide reference: ${ref}` : ""}`;
  return { subject, body, href: `mailto:${BRAND.supportEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}` };
}

const field = "h-12 rounded-xl text-base md:text-sm";

/**
 * Writes the message here, then hands it to the rider's email app, addressed
 * to support and ready to send. Nothing leaves the browser until they press Send.
 */
export function ContactForm({ className, idPrefix = "" }: { className?: string; idPrefix?: string }) {
  const { register, handleSubmit, control, setValue, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { topic: "A ride" },
  });
  const topic = useWatch({ control, name: "topic" });
  const [sent, setSent] = useState<ReturnType<typeof compose> | null>(null);
  const [copied, setCopied] = useState(false);

  const onSubmit = (v: Values) => {
    const mail = compose(v);
    setSent(mail);
    const a = document.createElement("a");
    a.href = mail.href;
    a.click();
  };

  const copy = async () => {
    if (!sent) return;
    try {
      await navigator.clipboard.writeText(`To: ${BRAND.supportEmail}\nSubject: ${sent.subject}\n\n${sent.body}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* Clipboard blocked: the address and text are still on screen. */ }
  };

  if (sent) {
    return (
      <div role="status" className={cn("rounded-2xl border bg-card p-6 md:p-8", className)}>
        <span className="grid size-12 place-items-center rounded-2xl bg-primary/15 text-brand-ink"><MailCheck className="size-6" /></span>
        <h3 className="mt-5 text-xl font-semibold">Your message is ready in your email app.</h3>
        <p className="mt-2 text-muted-foreground">Check it over and press Send. If your email app didn&apos;t open, copy the message and send it to <a href={`mailto:${BRAND.supportEmail}`} className="font-medium text-foreground underline underline-offset-4">{BRAND.supportEmail}</a>.</p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          <a data-mailto href={sent.href} className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground"><Mail className="size-4" />Open email again</a>
          <Button type="button" variant="outline" onClick={copy} className="h-11 rounded-full px-5">
            {copied ? <><Check className="size-4" />Copied</> : <><Copy className="size-4" />Copy message</>}
          </Button>
          <Button type="button" variant="ghost" onClick={() => setSent(null)} className="h-11 rounded-full px-5">Edit message</Button>
        </div>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className={cn("space-y-5 rounded-2xl border bg-card p-5 md:p-8", className)}>
      <fieldset>
        <legend className="mb-2.5 text-sm font-medium">What&apos;s it about?</legend>
        <div role="radiogroup" className="flex flex-wrap gap-2">
          {TOPICS.map((t) => (
            <button
              key={t} type="button" role="radio" aria-checked={topic === t}
              onClick={() => setValue("topic", t)}
              className={cn(
                "min-h-10 rounded-full border px-4 text-sm transition-colors",
                topic === t ? "border-foreground bg-foreground text-background" : "text-muted-foreground hover:border-foreground/40 hover:text-foreground",
              )}
            >
              {t}
            </button>
          ))}
        </div>
      </fieldset>

      {WITH_REFERENCE.has(topic) && (
        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}reference`}>Ride reference <span className="font-normal text-muted-foreground">(optional)</span></Label>
          <Input id={`${idPrefix}reference`} placeholder="RZV-XXXXXX" autoCapitalize="characters" className={cn(field, "font-mono uppercase placeholder:normal-case")} {...register("reference")} aria-invalid={!!errors.reference} />
          {errors.reference
            ? <p role="alert" className="text-xs text-destructive">{errors.reference.message}</p>
            : <p className="text-xs text-muted-foreground">It&apos;s at the top of your ride page and receipt.</p>}
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}name`}>Name</Label>
          <Input id={`${idPrefix}name`} autoComplete="name" className={field} {...register("name")} aria-invalid={!!errors.name} />
          {errors.name && <p role="alert" className="text-xs text-destructive">{errors.name.message}</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}email`}>Email</Label>
          <Input id={`${idPrefix}email`} type="email" autoComplete="email" className={field} {...register("email")} aria-invalid={!!errors.email} />
          {errors.email && <p role="alert" className="text-xs text-destructive">{errors.email.message}</p>}
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}message`}>Message</Label>
        <Textarea id={`${idPrefix}message`} rows={5} placeholder="Tell us what happened and how we can help." className="rounded-xl text-base md:text-sm" {...register("message")} aria-invalid={!!errors.message} />
        {errors.message && <p role="alert" className="text-xs text-destructive">{errors.message.message}</p>}
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Button type="submit" size="lg" className="h-12 rounded-full px-7 text-[15px]"><Mail className="size-4" />Continue in email</Button>
        <p className="text-xs text-muted-foreground">Opens your email app with this message ready. Nothing is sent until you press Send there.</p>
      </div>
    </form>
  );
}
