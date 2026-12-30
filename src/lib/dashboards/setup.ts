import type { Assignment, Compensation, DriverCar, DriverInvitation, DriverProfile, Invitation, OwnerOperator, Payouts, Provider, ProviderDriver, Vehicle } from "@/lib/api/types";
import type { SetupChecklist, SetupStep } from "./types";

/** Cars that can take rides once they have a driver. */
const IN_SERVICE: Vehicle["status"][] = ["APPROVED", "AVAILABLE", "ASSIGNED", "ON_TRIP"];

/** Shown only while something is left; null once every step is done. */
const checklist = (title: string, steps: (SetupStep | null)[]): SetupChecklist | null => {
  const shown = steps.filter((s): s is SetupStep => !!s);
  return shown.every((s) => s.state === "done") ? null : { title, steps: shown };
};

/** What a fleet does before its cars take paid rides, in order. Worked out from data, never stored. */
export function fleetSetup(d: {
  company: Provider; vehicles: Vehicle[]; drivers: ProviderDriver[]; invitations: Invitation[];
  assignments: Assignment[]; pay: Compensation[]; payouts: Payouts | null;
}): SetupChecklist | null {
  const { company, vehicles, drivers, invitations, assignments, pay, payouts } = d;
  if (company.isPlatform) return null;
  const carsInService = vehicles.filter((v) => IN_SERVICE.includes(v.status)).length;
  const carsInReview = vehicles.filter((v) => v.status === "PENDING_VERIFICATION").length;
  const invited = invitations.filter((i) => i.status === "PENDING").length;
  return checklist("Get your fleet ready", [
    company.verificationStatus === "APPROVED"
      ? { id: "company", label: "Company approved", state: "done" }
      : company.verificationStatus === "PENDING"
        ? { id: "company", label: "Company approved", state: "waiting", detail: "We're checking your company. You can do the steps below in the meantime." }
        : { id: "company", label: "Company approved", state: "todo", detail: "Fix the details we asked about and save to send it again.", href: "/dashboard/provider?view=company", cta: "Open company details" },
    carsInService
      ? { id: "vehicle", label: "Add a vehicle", state: "done" }
      : carsInReview
        ? { id: "vehicle", label: "Add a vehicle", state: "waiting", detail: `We're checking ${carsInReview === 1 ? "your car" : `${carsInReview} cars`}: registration, insurance and photos.` }
        : { id: "vehicle", label: "Add a vehicle", state: "todo", detail: "Add its registration and insurance. We check every car before it takes rides.", href: "/dashboard/provider?view=add-vehicle", cta: "Add a vehicle" },
    drivers.length
      ? { id: "driver", label: "Invite a driver", state: "done" }
      : invited
        ? { id: "driver", label: "Invite a driver", state: "waiting", detail: `${invited === 1 ? "Your invitation is" : `${invited} invitations are`} waiting for the driver to join.`, href: "/dashboard/provider?view=drivers", cta: "See invitations" }
        : { id: "driver", label: "Invite a driver", state: "todo", detail: "Drivers join your fleet with an invitation from you.", href: "/dashboard/provider?view=drivers", cta: "Invite a driver" },
    assignments.length
      ? { id: "assign", label: "Give a driver a car", state: "done" }
      : { id: "assign", label: "Give a driver a car", state: "todo", detail: "A driver sees rides only for the cars you give them.", href: "/dashboard/provider?view=assignments", cta: "Assign a car" },
    pay.some((c) => c.driverId === null)
      ? { id: "pay", label: "Set driver pay", state: "done" }
      : { id: "pay", label: "Set driver pay", state: "todo", detail: "The part of your share each driver gets for a ride. Until it's set, drivers get $0.", href: "/dashboard/provider?view=company", cta: "Set driver pay" },
    !payouts || payouts.platformFleet ? null
      : payouts.account === "enabled"
        ? { id: "stripe", label: "Connect Stripe to get paid", state: "done" }
        : { id: "stripe", label: "Connect Stripe to get paid", state: "todo", detail: payouts.account === "incomplete" ? "Stripe still needs a few details before it can pay you." : "Your share of each ride is sent to your bank through Stripe.", href: "/dashboard/provider?view=payouts", cta: payouts.account === "incomplete" ? "Finish Stripe setup" : "Connect Stripe" },
  ]);
}

/** What a driver does before they can take rides, in order. */
/** A car to drive: their own (added by their fleet) or one the fleet gives them. */
function driverCarStep(profile: DriverProfile, car: DriverCar | null, inFleet: boolean, independent: OwnerOperator | null): SetupStep {
  const label = "Get a car to drive";
  const fleets = "/dashboard/driver?view=fleets";
  if (profile.eligibleVehicles.length) return { id: "car", label, state: "done" };
  // In their own business: our team reviews it, not a fleet.
  const solo = independent?.business?.vehicle;
  if (solo) {
    return solo.status === "REJECTED"
      ? { id: "car", label, state: "todo", detail: `Our team couldn't approve your car${solo.statusNote ? `: ${solo.statusNote}` : "."}`, href: fleets, cta: "Renew its papers" }
      : { id: "car", label, state: "waiting", detail: "Our team is checking your car, usually within a day." };
  }
  if (car && car.photos?.length && independent?.status === "PENDING") {
    return { id: "car", label, state: "waiting", detail: `Our team checks your ${car.make} ${car.model} with your application.` };
  }
  if (car?.vehicle) {
    return car.vehicle.status === "REJECTED"
      ? { id: "car", label, state: "todo", detail: `Our team couldn't approve your ${car.make} ${car.model}. Ask ${car.vehicle.provider.displayName} to fix its details.` }
      : { id: "car", label, state: "waiting", detail: `${car.vehicle.provider.displayName} added your ${car.make} ${car.model}. Our team is checking it.` };
  }
  if (car && !car.photos?.length) return { id: "car", label, state: "todo", detail: `Add a photo of your ${car.make} ${car.model} to finish it.`, href: fleets, cta: "Add photos" };
  if (car) return { id: "car", label, state: "waiting", detail: inFleet ? `Your fleet can see your ${car.make} ${car.model}. They add it in one click.` : `Join a fleet and they'll see your ${car.make} ${car.model}.` };
  return {
    id: "car", label, state: inFleet ? "waiting" : "todo",
    detail: inFleet ? "Your fleet gives you a car, or you can add your own." : "Drive your own car, or one from the fleet you join.",
    href: fleets, cta: "Add your own car",
  };
}

export function driverSetup(d: {
  profile: DriverProfile; invitations: DriverInvitation[]; payouts: Payouts | null; car: DriverCar | null;
  /** Their application to drive for themselves; null when the API doesn't have it. */
  independent?: OwnerOperator | null;
}): SetupChecklist | null {
  const { profile, invitations, payouts, car } = d;
  const independent = d.independent ?? null;
  const status = profile.verificationStatus;
  if (status === "SUSPENDED") return null;
  // Their own business (owner-operator) isn't a fleet.
  const inFleet = profile.providers.some((p) => !p.soloDriverId);
  const solo = independent?.status === "APPROVED" || (independent?.status === "PENDING" && !!independent.business);
  return checklist("Get ready to drive", [
    status === "APPROVED"
      ? { id: "profile", label: "Profile approved", state: "done" }
      : status === "PENDING"
        ? { id: "profile", label: "Profile approved", state: "waiting", detail: "We're checking your license and documents. You can join a fleet in the meantime." }
        : { id: "profile", label: "Profile approved", state: "todo", detail: "Fix what we asked about and save to send it again.", href: "/dashboard/driver?view=profile", cta: "Open your profile" },
    solo
      ? { id: "fleet", label: "Drive for yourself", state: "done" }
      : inFleet
        ? { id: "fleet", label: "Join a fleet", state: "done" }
        : independent?.status === "PENDING"
          ? { id: "fleet", label: "Drive for yourself", state: "waiting", detail: "Our team is checking your application, usually within a day." }
          : invitations.length
            ? { id: "fleet", label: "Join a fleet", state: "todo", detail: `${invitations[0].provider.displayName} invited you.`, href: "/dashboard/driver?view=fleets", cta: "Accept the invitation" }
            : { id: "fleet", label: "Join a fleet", state: "todo", detail: "Ask a fleet owner for their invite code. Own your car and hold a TCP permit? You can drive for yourself instead.", href: "/dashboard/driver?view=fleets", cta: "Enter an invite code" },
    driverCarStep(profile, car, inFleet || solo, independent),
    !payouts || payouts.payDriversOnline === false ? null
      : payouts.account === "enabled"
        ? { id: "stripe", label: "Connect Stripe to get paid", state: "done" }
        : { id: "stripe", label: "Connect Stripe to get paid", state: "todo", detail: payouts.account === "incomplete" ? "Stripe still needs a few details before it can pay you." : "Your ride pay and tips go to your bank through Stripe.", href: "/dashboard/driver?view=payouts", cta: payouts.account === "incomplete" ? "Finish Stripe setup" : "Connect Stripe" },
  ]);
}
