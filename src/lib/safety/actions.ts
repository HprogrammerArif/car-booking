"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { api, errorMessage } from "@/lib/api/server";
import { SAFETY_CATEGORIES, type SafetyCategory } from "./categories";

const reportSchema = z.object({
  bookingId: z.string().min(1).max(64),
  category: z.enum(Object.keys(SAFETY_CATEGORIES) as [SafetyCategory, ...SafetyCategory[]], "Choose what happened"),
  description: z.string().trim().min(10, "Tell us what happened, in a sentence or two").max(2000, "Keep it under 2,000 characters"),
  urgent: z.boolean(),
});

/** A rider or driver reporting a problem on their ride. The API checks they were on it and emails our team. */
export async function reportProblem(input: z.input<typeof reportSchema>): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = reportSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  try {
    await api("/safety-reports", { method: "POST", body: parsed.data });
  } catch (error) {
    return { ok: false, error: errorMessage(error) };
  }
  revalidatePath(`/rides/${parsed.data.bookingId}`);
  revalidatePath(`/dashboard/driver/rides/${parsed.data.bookingId}`);
  return { ok: true };
}
