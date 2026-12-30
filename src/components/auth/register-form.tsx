"use client";

import { useState } from "react";
import { CarFront, UserRound, Users } from "lucide-react";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";
import { AccountForm, type AccountRole } from "./account-form";

const ROLES = [
  { id: "CUSTOMER", label: "Rider", icon: Users },
  { id: "DRIVER", label: "Driver", icon: UserRound },
  { id: "PROVIDER", label: "Fleet", icon: CarFront },
] as const satisfies readonly { id: AccountRole; label: string; icon: unknown }[];

/** What happens after the account is created, for drivers and fleets. */
const NEXT_STEP: Partial<Record<AccountRole, string>> = {
  DRIVER: "Next, you'll add your license (with photos of both sides), your insurance and a selfie. You can't take jobs until that's done and approved. Then drive for a fleet, or for yourself if you have your own car and a TCP permit.",
  PROVIDER: "Next, you'll add your company's details, business registration, EIN letter, commercial insurance, and your ID and a selfie. Your fleet is reviewed before it can take bookings.",
};

export function RegisterForm({ initialRole = "CUSTOMER" }: { initialRole?: AccountRole }) {
  const [role, setRole] = useState<AccountRole>(initialRole);

  return (
    <div className="space-y-7">
      <div role="radiogroup" aria-label="Account type" className="grid grid-cols-3 gap-1 rounded-full border bg-card/60 p-1.5">
        {ROLES.map((r) => {
          const selected = role === r.id;
          return (
            <button
              key={r.id} type="button" role="radio" aria-checked={selected} onClick={() => setRole(r.id)}
              className={cn("relative h-11 rounded-full text-sm font-medium transition-colors", selected ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground")}
            >
              {selected && (
                <motion.span layoutId="role-pill" className="absolute inset-0 rounded-full bg-primary" transition={{ type: "spring", stiffness: 500, damping: 38 }} />
              )}
              <span className="relative inline-flex items-center gap-2"><r.icon className="size-4" />{r.label}</span>
            </button>
          );
        })}
      </div>

      {NEXT_STEP[role] && <p className="text-sm leading-relaxed text-muted-foreground">{NEXT_STEP[role]}</p>}
      {/* Keyed so switching role starts a fresh form with that role's fields. */}
      <AccountForm key={role} role={role} />
    </div>
  );
}
