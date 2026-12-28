import { isPossiblePhoneNumber, parsePhoneNumberFromString } from "libphonenumber-js/min";
import { z } from "zod";

/**
 * A stored number (E.164) the way people read it: "+1 (213) 555-0142" for the
 * US, "+44 20 7946 0958" elsewhere. Anything it can't read comes back as is.
 */
export function formatPhone(phone: string): string;
export function formatPhone(phone: string | null | undefined): string | undefined;
export function formatPhone(phone: string | null | undefined) {
  if (!phone) return phone ?? undefined;
  const parsed = parsePhoneNumberFromString(phone);
  if (!parsed) return phone;
  return parsed.country === "US" ? `+1 ${parsed.formatNational()}` : parsed.formatInternational();
}

/** A full international number (E.164) that is possible for its country. */
export const phoneSchema = z.custom<string>(
  (v) => typeof v === "string" && isPossiblePhoneNumber(v),
  "Enter a valid phone number",
);
