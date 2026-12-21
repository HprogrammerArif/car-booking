"use server";

import { redirect, RedirectType } from "next/navigation";
import { z } from "zod";
import { api, ApiError, errorMessage } from "@/lib/api/server";

/** `email` is what was typed, so the form keeps it after an error. */
export type ForgotState = { sent?: string; email?: string; error?: string; fields?: Record<string, string> } | undefined;
export type ResetState = { error?: string; expired?: boolean; fields?: Record<string, string> } | undefined;

const fieldErrors = (issues: z.core.$ZodIssue[]) => Object.fromEntries(issues.map((i) => [String(i.path[0]), i.message]));

/**
 * "Forgot password": asks the API to email a reset link. The API answers the
 * same whether or not the email has an account, and so does this.
 */
export async function requestPasswordReset(_: ForgotState, formData: FormData): Promise<ForgotState> {
  const typed = String(formData.get("email") ?? "");
  const parsed = z.object({ email: z.string().trim().email("Enter a valid email") }).safeParse({ email: typed });
  if (!parsed.success) return { email: typed, fields: fieldErrors(parsed.error.issues) };
  try {
    await api("/auth/password/forgot", { method: "POST", body: { email: parsed.data.email }, auth: false });
  } catch (error) {
    return { email: typed, error: errorMessage(error) };
  }
  return { sent: parsed.data.email };
}

const resetSchema = z
  .object({
    token: z.string().min(20, "This reset link is incomplete. Open it again from the email."),
    password: z.string().min(10, "Use at least 10 characters").max(200),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "The passwords don't match" });

/** Sets the new password from the emailed link, then sends the user to log in with it. */
export async function resetPassword(_: ResetState, formData: FormData): Promise<ResetState> {
  const parsed = resetSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fields: fieldErrors(parsed.error.issues) };
  try {
    await api("/auth/password/reset", { method: "POST", body: { token: parsed.data.token, password: parsed.data.password }, auth: false });
  } catch (error) {
    // 400: the link expired or was used; the page offers a new one.
    return { error: errorMessage(error), expired: error instanceof ApiError && error.status === 400 && !error.fields, fields: error instanceof ApiError ? error.fields : undefined };
  }
  redirect("/login?reset=1", RedirectType.replace);
}
