"use server";

import { z } from "zod";
import { api, ApiError, errorMessage } from "@/lib/api/server";

export type VerifyState = { verified?: boolean; error?: string } | undefined;
export type ResendResult = { ok: true; sent: boolean } | { ok: false; error: string; done?: boolean };

/**
 * Confirms the email from the emailed link. Done by a button, not on page
 * load, so link scanners that open every email link don't confirm it.
 */
export async function verifyEmail(_: VerifyState, formData: FormData): Promise<VerifyState> {
  const token = z.string().min(20).max(200).safeParse(formData.get("token"));
  if (!token.success) return { error: "This link is incomplete. Open it again from the email." };
  try {
    await api("/auth/email/verify", { method: "POST", body: { token: token.data }, auth: false });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  return { verified: true };
}

/** Sends a new "confirm your email" link to the signed-in user. */
export async function resendVerification(): Promise<ResendResult> {
  try {
    const { sent } = await api<{ sent: boolean }>("/me/email/verification", { method: "POST" });
    return { ok: true, sent };
  } catch (error) {
    // 409: already confirmed (in another tab, say).
    return { ok: false, error: errorMessage(error), done: error instanceof ApiError && error.status === 409 };
  }
}
