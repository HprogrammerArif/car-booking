import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/auth-shell";
import { AuthSwitchLink } from "@/components/auth/auth-switch-link";
import { GoogleButton, OrDivider } from "@/components/auth/google-button";
import { LoginForm } from "@/components/auth/login-form";
import { SignedInRedirect } from "@/components/auth/signed-in-redirect";

export const metadata: Metadata = { title: "Log in" };

export default function Page({ searchParams }: PageProps<"/login">) {
  return (
    <AuthShell
      eyebrow="Welcome back"
      headline="Your next ride"
      accent="starts here."
      text="Verified drivers, approved vehicles, and upfront prices. Cancel before a driver accepts for a full refund."
      title="Log in"
      subtitle="Sign in to book rides, take jobs or manage your fleet."
    >
      <Suspense fallback={<div aria-hidden className="h-72" />}>
        <SignedInRedirect searchParams={searchParams} />
        <div className="space-y-6">
          <GoogleSignIn searchParams={searchParams} />
          <OrDivider />
          <LoginForm />
        </div>
        <p className="mt-7 text-center text-sm text-muted-foreground">New here? <AuthSwitchLink href="/register">Create an account</AuthSwitchLink></p>
      </Suspense>
    </AuthShell>
  );
}

/** New Google accounts made from here are riders; drivers and fleets sign up on their own pages. */
async function GoogleSignIn({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const { next } = await searchParams;
  return <GoogleButton next={typeof next === "string" ? next : null} />;
}
