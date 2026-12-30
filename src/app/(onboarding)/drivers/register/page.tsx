import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountForm } from "@/components/auth/account-form";
import { AuthShell } from "@/components/auth/auth-shell";
import { AuthSwitchLink } from "@/components/auth/auth-switch-link";
import { SignedInRedirect } from "@/components/auth/signed-in-redirect";
import { BRAND } from "@/lib/config";

export const metadata: Metadata = { title: "Drive with us" };

export default function Page() {
  return (
    <AuthShell
      variant="driver"
      eyebrow={`Drive with ${BRAND.name}`}
      headline="Start driving."
      accent="Apply in minutes."
      text="Drive for a fleet with their car or yours, or for yourself if you have your own car, a TCP permit and commercial insurance."
      title="Create your driver account"
      subtitle="Next, you'll add your license (photos of both sides), your insurance and a selfie. You can't take jobs until that's done and approved. Then drive for a fleet, or for yourself if you have your own car and a TCP permit."
    >
      <Suspense fallback={<div aria-hidden className="h-96" />}>
        <SignedInRedirect />
        <AccountForm role="DRIVER" />
        <p className="mt-7 text-center text-sm text-muted-foreground">Already applied? <AuthSwitchLink href="/login">Log in to continue</AuthSwitchLink></p>
      </Suspense>
    </AuthShell>
  );
}
