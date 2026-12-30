import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/auth-shell";
import { DriverWizard } from "@/components/onboarding/driver-wizard";
import { SignedInAs } from "@/components/onboarding/signed-in-as";
import { api } from "@/lib/api/server";
import type { DriverProfile, Me, OnboardingDocument } from "@/lib/api/types";
import { requireOnboarding } from "@/lib/auth/session";
import { BRAND } from "@/lib/config";

export const metadata: Metadata = { title: "Finish your driver application" };

export default function Page() {
  return (
    <AuthShell
      variant="driver"
      wide
      eyebrow={`Drive with ${BRAND.name}`}
      headline="Almost there."
      accent="Finish your application."
      text="We verify every driver before their first ride: identity, license, insurance and background checks."
    >
      <Suspense fallback={<div aria-hidden className="h-[32rem]" />}>
        <Onboarding />
      </Suspense>
    </AuthShell>
  );
}

async function Onboarding() {
  const user = await requireOnboarding("driver");
  const [me, profile, documents] = await Promise.all([
    api<Me>("/me"),
    api<DriverProfile>("/drivers/me"),
    api<OnboardingDocument[]>("/drivers/me/documents"),
  ]);
  return (
    <>
      <DriverWizard data={{ name: me.name, phone: me.phone, driverId: user.driverId!, profile, documents }} />
      <SignedInAs email={user.email} />
    </>
  );
}
