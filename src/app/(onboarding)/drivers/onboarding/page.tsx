import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/auth-shell";
import { DriverWizard } from "@/components/onboarding/driver-wizard";
import { SignedInAs } from "@/components/onboarding/signed-in-as";
import { api } from "@/lib/api/server";
import type { DriverCar, DriverProfile, Me, OnboardingDocument } from "@/lib/api/types";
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
  const [me, profile, documents, own] = await Promise.all([
    api<Me>("/me"),
    api<DriverProfile>("/drivers/me"),
    api<OnboardingDocument[]>("/drivers/me/documents"),
    // An older API has no own-car route: the step then starts empty.
    api<{ car: DriverCar | null }>("/drivers/me/car").catch(() => ({ car: null })),
  ]);
  return (
    <>
      <DriverWizard data={{ name: me.name, phone: me.phone, driverId: user.driverId!, profile, documents, car: own.car }} />
      <SignedInAs email={user.email} />
    </>
  );
}
