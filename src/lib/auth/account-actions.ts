"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { api, ApiError, clearSessionCookies, errorMessage, setSessionCookies } from "@/lib/api/server";
import { phoneSchema } from "@/lib/phone";
import { getSessionUser } from "./session";

export type AccountResult = { ok: true } | { ok: false; error: string; fields?: Record<string, string> };

const signedOut = { ok: false as const, error: "Your session has ended. Please sign in again." };

const fieldErrors = (issues: z.core.$ZodIssue[]) => Object.fromEntries(issues.map((i) => [String(i.path[0]), i.message]));

async function call(fn: () => Promise<unknown>): Promise<AccountResult> {
  try {
    await fn();
  } catch (error) {
    return { ok: false, error: errorMessage(error), fields: error instanceof ApiError ? error.fields : undefined };
  }
  revalidatePath("/dashboard", "layout");
  return { ok: true };
}

const placeSchema = z.object({
  label: z.string().trim().min(1, "Name the place, e.g. Home").max(40, "Keep the name under 40 characters"),
  address: z.string().trim().min(3, "Choose the address from the suggestions").max(300),
  lat: z.number({ error: "Choose the address from the suggestions" }).min(-90).max(90),
  lng: z.number({ error: "Choose the address from the suggestions" }).min(-180).max(180),
});

/** Riders: saves an address under a name; the same name again replaces it. */
export async function savePlace(values: { label: string; address: string; lat?: number; lng?: number }): Promise<AccountResult> {
  if (!(await getSessionUser())) return signedOut;
  const parsed = placeSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  return call(() => api("/me/places", { method: "PUT", body: parsed.data }));
}

/** Riders: forgets a saved place. */
export async function removePlace(id: string): Promise<AccountResult> {
  if (!(await getSessionUser())) return signedOut;
  if (!/^[\w-]{1,64}$/.test(id)) return { ok: false, error: "Place not found" };
  return call(() => api(`/me/places/${encodeURIComponent(id)}`, { method: "DELETE" }));
}

const profileSchema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(120, "Keep your name under 120 characters"),
  // Blank removes the number.
  phone: z.union([z.literal("").transform(() => null), phoneSchema]),
});

/** Name and phone number. */
export async function saveProfile(values: { name: string; phone: string }): Promise<AccountResult> {
  if (!(await getSessionUser())) return signedOut;
  const parsed = profileSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: "Please check the highlighted fields.", fields: fieldErrors(parsed.error.issues) };
  return call(() => api("/me", { method: "PATCH", body: parsed.data }));
}

/** Drivers: whether to get an email when a job they can take is posted. */
export async function setJobAlerts(on: boolean): Promise<AccountResult> {
  if (!(await getSessionUser())) return signedOut;
  return call(() => api("/me", { method: "PATCH", body: { newJobEmails: on === true } }));
}

const TOPICS = ["receipts", "reminders", "no-driver", "new-bookings"] as const;

/** The emails the person turned off (the rest still come). */
export async function setEmailOptOut(off: string[]): Promise<AccountResult> {
  if (!(await getSessionUser())) return signedOut;
  const parsed = z.array(z.enum(TOPICS)).max(TOPICS.length).safeParse(off);
  if (!parsed.success) return { ok: false, error: "Unknown email type" };
  return call(() => api("/me", { method: "PATCH", body: { emailOptOut: [...new Set(parsed.data)] } }));
}

/** Drivers: on shift (new-job emails) or off. */
export async function setAvailability(on: boolean): Promise<AccountResult> {
  if (!(await getSessionUser())) return signedOut;
  return call(() => api("/me", { method: "PATCH", body: { availableForJobs: on === true } }));
}

const passwordSchema = z
  .object({
    currentPassword: z.string().max(200),
    newPassword: z.string().min(10, "Use at least 10 characters").max(200),
    confirmPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmPassword, { message: "The passwords don't match", path: ["confirmPassword"] });

/** Sets a new password. Other devices are signed out; this one stays signed in. */
export async function changePassword(values: { currentPassword: string; newPassword: string; confirmPassword: string }): Promise<AccountResult> {
  if (!(await getSessionUser())) return signedOut;
  const parsed = passwordSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: "Please check the highlighted fields.", fields: fieldErrors(parsed.error.issues) };
  const { currentPassword, newPassword } = parsed.data;
  try {
    const tokens = await api<{ accessToken: string; refreshToken: string }>("/me/password", {
      method: "POST",
      body: { ...(currentPassword ? { currentPassword } : {}), newPassword },
    });
    await setSessionCookies(tokens);
  } catch (error) {
    const message = errorMessage(error);
    // Point at the field the API refused.
    return /password is wrong/i.test(message)
      ? { ok: false, error: "Your current password is wrong.", fields: { currentPassword: "This isn't your current password" } }
      : { ok: false, error: message };
  }
  return { ok: true };
}

/** Deletes the account for good, signs out and goes to the home page. */
export async function deleteAccount(values: { confirm: string; password: string }): Promise<AccountResult> {
  if (!(await getSessionUser())) return signedOut;
  if (values.confirm.trim() !== "DELETE") return { ok: false, error: "Type DELETE to confirm.", fields: { confirm: "Type DELETE in capitals" } };
  try {
    await api("/me/delete", { method: "POST", body: { confirm: "DELETE", ...(values.password ? { password: values.password } : {}) } });
  } catch (error) {
    const message = errorMessage(error);
    return /password is wrong/i.test(message)
      ? { ok: false, error: "That password is wrong.", fields: { password: "This isn't your password" } }
      : { ok: false, error: message };
  }
  await clearSessionCookies();
  redirect("/");
}
