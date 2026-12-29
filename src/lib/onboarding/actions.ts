"use server";

import { api, ApiError, errorMessage } from "@/lib/api/server";
import type { Me } from "@/lib/api/types";
import { homePath, roleFromApi } from "@/lib/auth/roles";
import type { DocumentType } from "./files";

export type StepResult = { ok: true } | { ok: false; error: string; fields?: Record<string, string> };

async function attempt(run: () => Promise<unknown>): Promise<StepResult> {
  try {
    await run();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: errorMessage(error), fields: error instanceof ApiError ? error.fields : undefined };
  }
}

/**
 * Saves one onboarding step: account details (`account`, on `/me`) and/or the
 * driver or company profile (`profile`). The API checks the signed-in role.
 */
export async function saveOnboardingStep(input: {
  account?: { name?: string; phone?: string };
  profile?: { path: "/drivers/me" | "/providers/me"; body: Record<string, unknown> };
}): Promise<StepResult> {
  return attempt(async () => {
    if (input.account && Object.keys(input.account).length) await api("/me", { method: "PATCH", body: input.account });
    if (input.profile) await api(input.profile.path, { method: "PATCH", body: input.profile.body });
  });
}

/**
 * The driver's own car, for their fleet to add: saved, or (null) taken back.
 * Taking back a car that was never saved is fine.
 */
export async function saveOwnCar(car: Record<string, string | number> | null): Promise<StepResult> {
  return attempt(async () => {
    if (car) await api("/drivers/me/car", { method: "PUT", body: car });
    else
      await api("/drivers/me/car", { method: "DELETE" }).catch((error: unknown) => {
        if (!(error instanceof ApiError && error.status === 404)) throw error;
      });
  });
}

/** Records a registration document the browser has uploaded to the private Blob store. */
export async function recordDocument(
  role: "driver" | "provider",
  input: { type: DocumentType; storageKey: string; expiresAt?: string },
): Promise<StepResult> {
  return attempt(() => api(role === "driver" ? "/drivers/me/documents" : "/providers/me/documents", { method: "POST", body: input }));
}

/**
 * The last step's Submit: sends the application to review with the boxes the
 * applicant ticked (the API refuses it while anything is missing), then says
 * where to go next.
 */
export async function finishOnboarding(
  consent: { role: "driver"; consentBackground: boolean; consentAccuracy: boolean } | { role: "provider"; consent: boolean },
): Promise<{ ok: true; path: string } | { ok: false; error: string }> {
  try {
    const { role, ...body } = consent;
    await api(role === "driver" ? "/drivers/me/submit" : "/providers/me/submit", { method: "POST", body });
    const me = await api<Me>("/me");
    if (!me.onboarding.complete) return { ok: false, error: `We still need your ${me.onboarding.missing.join(", ")}.` };
    return { ok: true, path: homePath(roleFromApi(me.role), true) };
  } catch (error) {
    return { ok: false, error: errorMessage(error) };
  }
}
