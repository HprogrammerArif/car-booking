/** What a problem report can be about: the same list and labels as the API. */
export const SAFETY_CATEGORIES = {
  UNSAFE_DRIVING: "Unsafe driving",
  HARASSMENT: "Harassment or threats",
  FELT_UNSAFE: "Felt unsafe",
  ACCIDENT: "Accident or injury",
  VEHICLE: "Wrong or unsafe car",
  DAMAGE: "Damage to the car",
  DISCRIMINATION: "Discrimination",
  OTHER: "Something else",
} as const;
export type SafetyCategory = keyof typeof SAFETY_CATEGORIES;

/** The categories that fit each reporter: a rider doesn't report damage to their own car. */
export const CATEGORIES_FOR: Record<"rider" | "driver", SafetyCategory[]> = {
  rider: ["UNSAFE_DRIVING", "HARASSMENT", "FELT_UNSAFE", "ACCIDENT", "VEHICLE", "DISCRIMINATION", "OTHER"],
  driver: ["HARASSMENT", "FELT_UNSAFE", "DAMAGE", "ACCIDENT", "DISCRIMINATION", "OTHER"],
};

export const SAFETY_STATUS = { OPEN: "Received", INVESTIGATING: "Being looked into", RESOLVED: "Resolved" } as const;
