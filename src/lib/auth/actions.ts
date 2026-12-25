"use server";

import { cookies } from "next/headers";
import { redirect, RedirectType } from "next/navigation";
import { z } from "zod";
import { api, ApiError, clearSessionCookies, errorMessage, setSessionCookies } from "@/lib/api/server";
import { REFRESH_COOKIE } from "@/lib/api/tokens";
import type { AuthResult } from "@/lib/api/types";
import { canAccess, homePath, ROLE_INFO, roleFromApi, safeReturnPath } from "./roles";

/** `email` is what was typed, so a failed try doesn't clear it. */
export type FormState = { error?: string; fields?: Record<string, string>; email?: string } | undefined;

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email"),
  password: z.string().min(1, "Enter your password"),
  next: z.string().optional(),
});

/** Signs in with email and password, then goes to the page the user came from or their dashboard. */
export async function login(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  const typed = String(formData.get("email") ?? "");
  if (!parsed.success) return { fields: Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])), email: typed };
  const { email, password, next } = parsed.data;
  let result: AuthResult;
  try {
    result = await api<AuthResult>("/auth/login", { method: "POST", body: { email, password }, auth: false });
  } catch (error) {
    return { error: errorMessage(error), email: typed };
  }
  await setSessionCookies(result);
  const role = roleFromApi(result.user.role);
  const target = safeReturnPath(next);
  // Replace, not push: Back from the destination shouldn't land on /login and bounce forward again.
  redirect(target && canAccess(role, target) ? target : ROLE_INFO[role].path, RedirectType.replace);
}

export type SignUp =
  | { role: "CUSTOMER" | "DRIVER"; name: string; email: string; password: string; phone?: string }
  | { role: "PROVIDER"; name: string; email: string; password: string; phone?: string; companyName: string; legalName?: string };

/**
 * Creates an account and signs it in. Profile details (`profile`) are saved
 * straight after, for drivers and companies applying in one go.
 */
export async function signUp(
  input: SignUp,
  profile?: { path: "/drivers/me" | "/providers/me"; body: Record<string, unknown> },
): Promise<{ ok: true; path: string } | { ok: false; error: string; fields?: Record<string, string> }> {
  let result: AuthResult;
  try {
    result = await api<AuthResult>("/auth/register", { method: "POST", body: input, auth: false });
  } catch (error) {
    return { ok: false, error: errorMessage(error), fields: error instanceof ApiError ? error.fields : undefined };
  }
  await setSessionCookies(result);
  // A new driver or fleet always starts at onboarding.
  const path = homePath(roleFromApi(result.user.role), false);
  if (profile) {
    try {
      // The new access token isn't readable from the cookie jar until the next request, so send it directly.
      await api(profile.path, { method: "PATCH", body: profile.body, token: result.accessToken });
    } catch (error) {
      return {
        ok: false,
        error: `Your account was created, but some details weren't saved: ${errorMessage(error)} You can finish them from your dashboard.`,
        fields: error instanceof ApiError ? error.fields : undefined,
      };
    }
  }
  return { ok: true, path };
}

/**
 * "Sign in with Google": the browser got an ID token from Google, and the API
 * checks it. Signs in an existing account (any role), or creates one with
 * `role`. New drivers and fleets go on to onboarding.
 */
export async function googleSignIn(input: {
  idToken: string;
  role?: "CUSTOMER" | "DRIVER" | "PROVIDER";
  next?: string | null;
}): Promise<{ ok: true; path: string } | { ok: false; error: string }> {
  let result: AuthResult & { created: boolean };
  try {
    result = await api<AuthResult & { created: boolean }>("/auth/google", {
      method: "POST",
      body: { idToken: input.idToken, role: input.role ?? "CUSTOMER" },
      auth: false,
    });
  } catch (error) {
    return { ok: false, error: errorMessage(error) };
  }
  await setSessionCookies(result);
  const role = roleFromApi(result.user.role);
  const target = safeReturnPath(input.next);
  // A new rider goes back to where they were heading (e.g. the booking they were paying for);
  // new drivers and fleets go on to onboarding.
  if (result.created) {
    const back = role === "customer" && target && canAccess(role, target) ? target : null;
    return { ok: true, path: back ?? homePath(role, role === "customer") };
  }
  // An existing account: back to where they were heading, else their dashboard (which sends
  // anyone with unfinished onboarding on to it).
  return { ok: true, path: target && canAccess(role, target) ? target : ROLE_INFO[role].path };
}

export async function logout() {
  const refreshToken = (await cookies()).get(REFRESH_COOKIE)?.value;
  if (refreshToken) {
    await api("/auth/logout", { method: "POST", body: { refreshToken }, auth: false }).catch(() => undefined);
  }
  await clearSessionCookies();
  redirect("/");
}
