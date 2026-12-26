"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarPlus, Loader2, Share2 } from "lucide-react";
import { toast } from "sonner";
import { buttonVariants } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { shareTrip } from "@/lib/bookings/actions";

/** Sends a live link to the ride: the phone's share sheet, or the clipboard on a computer. */
export function ShareTrip({ id }: { id: string }) {
  const [pending, start] = useTransition();
  const share = () => start(async () => {
    const res = await shareTrip(id);
    if (!res.ok) return void toast.error(res.error);
    const text = "Follow my Rezerve ride live";
    if (navigator.share) {
      try {
        await navigator.share({ title: text, text, url: res.url });
        return;
      } catch (error) {
        // Closed the share sheet: nothing to do.
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(res.url);
      toast.success("Link copied", { description: "Anyone with it can follow this ride. It stops working 12 hours after the ride ends." });
    } catch {
      toast.message("Your trip link", { description: res.url, duration: 20_000 });
    }
  });
  return (
    <button type="button" onClick={share} disabled={pending} className={buttonVariants({ variant: "outline" })}>
      {pending ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Share2 aria-hidden className="size-4" />} Share trip
    </button>
  );
}

type CalendarRide = { id: string; reference: string; start: string; minutes: number; pickup: string; dropoff: string; url: string };

/** 20261231T090000Z */
const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
/** Text escaped for an .ics field. */
const ics = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

function event(r: CalendarRide) {
  const start = new Date(r.start);
  const end = new Date(start.getTime() + Math.max(30, r.minutes) * 60_000);
  return { start, end, title: `Rezerve ride to ${r.dropoff.split(",")[0]}`, details: `Booking ${r.reference}. Pickup: ${r.pickup}. Your ride: ${r.url}` };
}

function downloadIcs(r: CalendarRide) {
  const e = event(r);
  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Rezerve//Ride//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${r.id}@rezerve`, `DTSTAMP:${stamp(new Date())}`, `DTSTART:${stamp(e.start)}`, `DTEND:${stamp(e.end)}`,
    `SUMMARY:${ics(e.title)}`, `LOCATION:${ics(r.pickup)}`, `DESCRIPTION:${ics(e.details)}`, `URL:${r.url}`,
    // A reminder an hour before pickup.
    "BEGIN:VALARM", "ACTION:DISPLAY", "TRIGGER:-PT1H", `DESCRIPTION:${ics(e.title)}`, "END:VALARM",
    "END:VEVENT", "END:VCALENDAR",
  ];
  const blob = new Blob([lines.join("\r\n") + "\r\n"], { type: "text/calendar;charset=utf-8" });
  const href = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href, download: `rezerve-${r.reference}.ics` });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}

function googleUrl(r: CalendarRide) {
  const e = event(r);
  const q = new URLSearchParams({ action: "TEMPLATE", text: e.title, dates: `${stamp(e.start)}/${stamp(e.end)}`, details: e.details, location: r.pickup });
  return `https://calendar.google.com/calendar/render?${q}`;
}

/** Puts the pickup in the rider's calendar: Google, or a file for Apple Calendar and Outlook. */
export function AddToCalendar(ride: CalendarRide) {
  const [open, setOpen] = useState(false);
  const item = "flex h-11 w-full items-center rounded-md px-3 text-left text-sm hover:bg-muted";
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger className={buttonVariants({ variant: "outline" })}>
        <CalendarPlus aria-hidden className="size-4" /> Add to calendar
      </PopoverTrigger>
      <PopoverContent align="start" sideOffset={6} className="w-60 gap-0 p-1.5">
        <a href={googleUrl(ride)} target="_blank" rel="noopener noreferrer" className={item} onClick={() => setOpen(false)}>Google Calendar</a>
        <button type="button" className={item} onClick={() => { downloadIcs(ride); setOpen(false); }}>Apple Calendar or Outlook</button>
      </PopoverContent>
    </Popover>
  );
}

/** Re-renders the page every so often while the ride is still moving, and only while it's on screen. */
export function AutoRefresh({ everyMs, on }: { everyMs: number; on: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!on) return;
    const tick = () => { if (document.visibilityState === "visible") router.refresh(); };
    const timer = setInterval(tick, everyMs);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", tick); };
  }, [everyMs, on, router]);
  return null;
}
