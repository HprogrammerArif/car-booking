import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/auth-shell";
import { VerifyEmailForm } from "@/components/auth/verify-email-form";

export const metadata: Metadata = {
  title: "Confirm your email",
  // A page reached only from an email link, with the link's token in its address.
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function Page({ searchParams }: PageProps<"/verify-email">) {
  return (
    <AuthShell
      eyebrow="Your account"
      headline="One last step."
      accent="Confirm your email."
      text="So ride updates, receipts and password resets reach the right inbox."
      title="Confirm your email"
      subtitle="Press the button to confirm this is your email."
    >
      <Suspense fallback={<div aria-hidden className="h-24" />}>
        <Form searchParams={searchParams} />
      </Suspense>
      <p className="mt-7 text-center text-sm"><Link href="/dashboard" className="font-medium text-brand-ink hover:underline">Go to my dashboard</Link></p>
    </AuthShell>
  );
}

async function Form({ searchParams }: Pick<PageProps<"/verify-email">, "searchParams">) {
  const { token } = await searchParams;
  if (typeof token !== "string" || token.length < 20) {
    return (
      <p role="alert" className="rounded-2xl bg-destructive/10 p-4 text-sm text-destructive">
        This link is incomplete. Open it again from the email, or sign in and ask for a new one.
      </p>
    );
  }
  return <VerifyEmailForm token={token} />;
}
