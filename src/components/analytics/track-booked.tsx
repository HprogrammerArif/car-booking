"use client";

import { useEffect } from "react";
import { trackEvent } from "@/lib/analytics";

/** Records "Booked" once per ride, on the ride page the rider lands on right after booking (or paying). */
export function TrackBooked({ bookingId, fareCents, trip }: { bookingId: string; fareCents: number; trip: string }) {
  useEffect(() => {
    const key = `rzv-booked:${bookingId}`;
    // The script loads after the page: wait for it briefly.
    let tries = 0;
    const timer = window.setInterval(() => {
      if (sessionStorage.getItem(key)) return window.clearInterval(timer);
      if (window.umami) {
        sessionStorage.setItem(key, "1");
        trackEvent("Booked", { trip: trip.toLowerCase(), revenue: fareCents / 100, currency: "USD" });
      }
      if (window.umami || ++tries > 20) window.clearInterval(timer);
    }, 500);
    return () => window.clearInterval(timer);
  }, [bookingId, fareCents, trip]);
  return null;
}
