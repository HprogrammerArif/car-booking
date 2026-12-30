import { cn } from "@/lib/utils";
import type { CarDetails } from "@/lib/api/types";

/** "Jul 18, 2027" from a YYYY-MM-DD (or ISO) date, as the API stores it. */
export const dateLabel = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
export const carName = (c: Pick<CarDetails, "year" | "make" | "model">) => `${c.year} ${c.make} ${c.model}`;
/** "Metro and Zscence": names joined for a sentence. */
export const andList = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0] ?? "");
export const pill = "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium";
export const BOOKABLE = ["APPROVED", "AVAILABLE", "ASSIGNED"];

/** A car's details at a glance: plate, seats, VIN and papers. */
export function CarFacts({ car }: { car: CarDetails }) {
  const facts: [string, string, string?][] = [
    ["Plate", `${car.licensePlate} (${car.registrationState})`],
    ["Color", car.color],
    ["Fits", `${car.passengerCapacity} riders · ${car.luggageCapacity} bags`],
    ["VIN", car.vin, "font-mono text-[13px]"],
    ["Registration expires", dateLabel(car.registrationExpiresAt)],
    ["Insurance", `${car.insuranceProvider} · ${car.insurancePolicyNumber} · expires ${dateLabel(car.insuranceExpiresAt)}`],
  ];
  return (
    <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2.5 text-sm sm:grid-cols-3">
      {facts.map(([k, v, cls]) => (
        <div key={k} className={cn(k === "Insurance" && "col-span-2", k === "VIN" && "col-span-2 sm:col-span-1")}>
          <dt className="text-xs text-muted-foreground">{k}</dt>
          <dd className={cn("mt-0.5", cls)}>{v}</dd>
        </div>
      ))}
    </dl>
  );
}
