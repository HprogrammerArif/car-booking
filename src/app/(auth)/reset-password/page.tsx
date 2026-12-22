import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/auth-shell";
import { ResetForm } from "@/components/auth/reset-form";

export const metadata: Metadata = {
  title: "Set a new password",
  // A page reached only from an email link, with the link's token in its address.
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function Page({ searchParams }: PageProps<"/reset-password">) {
  return (
    <AuthShell
      eyebrow="Account recovery"
      headline="Almost there."
      accent="Pick a new password."
      text="Once it's saved, you'll be signed out on your other devices, to keep your account safe."
      title="Set a new password"
      subtitle="Choose one you don't use anywhere else."
    >
      <Suspense fallback={<div aria-hidden className="h-64" />}>
        <Form searchParams={searchParams} />
      </Suspense>
      <p className="mt-7 text-center text-sm"><Link href="/login" className="font-medium text-brand-ink hover:underline">Back to log in</Link></p>
    </AuthShell>
  );
}

async function Form({ searchParams }: Pick<PageProps<"/reset-password">, "searchParams">) {
  const { token } = await searchParams;
  if (typeof token !== "string" || token.length < 20) {
    return (
      <div role="alert" className="space-y-3 text-sm">
        <p className="rounded-2xl bg-destructive/10 p-4 text-destructive">This link is incomplete. Open it again from the email, or ask for a new one.</p>
        <p><Link href="/forgot-password" className="font-medium text-brand-ink hover:underline">Get a new reset link</Link></p>
      </div>
    );
  }
  return <ResetForm token={token} />;
}
