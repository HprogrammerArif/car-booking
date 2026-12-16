import { CalendarClock, CarFront, CreditCard, ShieldCheck, UserRound, Users, type LucideIcon } from "lucide-react";
import { AIRPORTS } from "@/lib/airports";
import { MAX_BAGS, MAX_PASSENGERS } from "@/lib/booking";

export type HelpLink = { label: string; href: string };
export type HelpArticle = { id: string; q: string; a: string; links?: HelpLink[] };
export type HelpTopic = { id: string; label: string; icon: LucideIcon; blurb: string; articles: HelpArticle[] };

const MY_RIDES: HelpLink = { label: "My rides", href: "/dashboard/customer?view=rides" };
const BOOK: HelpLink = { label: "Book a ride", href: "/book" };
const SAFETY: HelpLink = { label: "Safety", href: "/safety" };
const CONTACT: HelpLink = { label: "Contact support", href: "/contact" };

const airportList = AIRPORTS.map((a) => `${a.city} (${a.code})`).join(", ");

/**
 * The help center's articles, by topic. Keep these true to how the product
 * works today: they're what riders rely on when something goes wrong.
 */
export const HELP_TOPICS: HelpTopic[] = [
  {
    id: "booking",
    label: "Booking a ride",
    icon: CalendarClock,
    blurb: "Airports, timing, vehicles and prices.",
    articles: [
      {
        id: "which-airports",
        q: "Where can I be picked up?",
        a: `Rides can start at any address in the US. Type it into the pickup box, or pick one of the ${AIRPORTS.length} Southern California airports listed there: ${airportList}. Your drop-off can be any address in the US.`,
        links: [BOOK],
      },
      {
        id: "ride-now-or-later",
        q: "Can I book for right now, or schedule ahead?",
        a: "Both. Choose Ride now to be picked up as soon as a driver accepts, Schedule to pick a date and time, or Round trip if you need a ride back as well.",
        links: [BOOK],
      },
      {
        id: "passengers-and-bags",
        q: "How many passengers and bags can I bring?",
        a: `Up to ${MAX_PASSENGERS} passengers and ${MAX_BAGS} bags on one booking. Set them when you book and we'll only show vehicle classes with room for everyone. For bigger groups, make two bookings.`,
      },
      {
        id: "choose-vehicle",
        q: "How do I choose a vehicle class?",
        a: "After you enter your trip you'll see every class that fits your group, from Economy to Van, each with its price, seats and luggage space. Pick one and you'll see a final review before you pay.",
        links: [{ label: "Vehicle classes", href: "/categories" }],
      },
      {
        id: "price-held",
        q: "How long is my price held?",
        a: "Prices are held for 15 minutes while you finish booking. If it takes longer, or you change the route, time or group size, we'll price the trip again before you pay.",
      },
      {
        id: "how-price-works",
        q: "How is the price worked out?",
        a: "Each vehicle class has a base fare plus a rate per kilometre, by distance band, and a minimum fare for short trips. The price you see before you book is the price you pay. There's no surge and no meter running.",
        links: [{ label: "How pricing works", href: "/how-it-works#pricing" }],
      },
    ],
  },
  {
    id: "payments",
    label: "Payments & refunds",
    icon: CreditCard,
    blurb: "Charges, deposits, cancellations and receipts.",
    articles: [
      {
        id: "when-charged",
        q: "When am I charged?",
        a: "When you book, by card. Depending on current settings that's the full fare, or a deposit now with the rest charged to the same card when the ride ends. Nothing else is added.",
      },
      {
        id: "unpaid-booking",
        q: "I didn't finish paying. Is my booking still held?",
        a: "An unpaid booking waits for 30 minutes. You can finish paying from its ride page in that time; after that it's released and you'll need to book again.",
        links: [MY_RIDES],
      },
      {
        id: "cancel-ride",
        q: "How do I cancel a ride?",
        a: "Open the ride from My rides and choose Cancel ride. You can cancel until the ride starts. The ride page shows exactly how much you'll get back before you confirm.",
        links: [MY_RIDES],
      },
      {
        id: "refund-rules",
        q: "Will I get my money back if I cancel?",
        a: "Cancel before a driver accepts and you get everything back. After a driver accepts, the deposit share of the fare is kept for them and the rest is refunded.",
      },
      {
        id: "refund-timing",
        q: "When will my refund arrive?",
        a: "Refunds go back to the card you paid with and usually reach it in 5–10 business days, depending on your bank. The ride page shows the amount refunded.",
        links: [MY_RIDES],
      },
      {
        id: "balance-declined",
        q: "My card was declined for the rest of the fare. What now?",
        a: "If we couldn't charge your card for the balance after the ride, the ride page shows the amount due and a secure form to pay it with another card.",
        links: [MY_RIDES],
      },
      {
        id: "receipt",
        q: "Where do I find my receipt?",
        a: "Every finished ride has a receipt on its ride page, with the driver, vehicle, route, times and fare. Use Print or save receipt to keep a copy or save it as a PDF.",
        links: [MY_RIDES],
      },
    ],
  },
  {
    id: "your-ride",
    label: "Your ride",
    icon: CarFront,
    blurb: "Finding your driver, live status and tips.",
    articles: [
      {
        id: "find-my-driver",
        q: "How do I find my driver at the airport?",
        a: "Wait at your terminal's pickup area. Your ride page shows your driver's name, car and plate once they accept. Check the plate before you get in.",
        links: [MY_RIDES],
      },
      {
        id: "live-status",
        q: "How do I know where my ride is up to?",
        a: "Your ride page updates live as your ride moves along: finding a driver, driver confirmed, on the way, at pickup, in progress and arrived. There's no need to refresh.",
        links: [MY_RIDES],
      },
      {
        id: "driver-late",
        q: "My driver is late or I can't find them.",
        a: "Check your ride page first: it shows the latest status. If your driver still hasn't arrived, call or email support with your ride reference (it starts with DRP-) and we'll help straight away.",
        links: [CONTACT],
      },
      {
        id: "no-driver-yet",
        q: "No driver has accepted my ride yet.",
        a: "We keep offering it to verified drivers nearby. If none has accepted and you'd rather not wait, you can cancel for a full refund, as no driver has accepted yet.",
        links: [MY_RIDES],
      },
      {
        id: "lost-item",
        q: "I left something in the car.",
        a: "Contact support with your ride reference and a description of the item. We'll get in touch with your driver and help arrange its return.",
        links: [CONTACT],
      },
      {
        id: "tipping",
        q: "How do tips work?",
        a: "After the ride you can add a tip from the ride page. It's optional, kept separate from the fare, and 100% of it goes to your driver.",
        links: [MY_RIDES],
      },
    ],
  },
  {
    id: "account",
    label: "Account & sign-in",
    icon: UserRound,
    blurb: "Signing up, signing in and your ride history.",
    articles: [
      {
        id: "create-account",
        q: "Do I need an account to book?",
        a: "You can see prices without one. To book, create a free rider account with your name, email, phone and a password. It takes about a minute, and you'll go straight back to the ride you were booking.",
        links: [{ label: "Create an account", href: "/register" }],
      },
      {
        id: "cant-sign-in",
        q: "I can't sign in or forgot my password.",
        a: "Check you're using the email you signed up with. If you still can't get in, contact support from that email address and we'll help you regain access.",
        links: [CONTACT],
      },
      {
        id: "find-rides",
        q: "Where can I see my rides?",
        a: "Sign in and open My rides. Every booking is there, upcoming and past, with its status, receipt and the option to cancel while that's still possible.",
        links: [MY_RIDES],
      },
    ],
  },
  {
    id: "safety",
    label: "Safety",
    icon: ShieldCheck,
    blurb: "Checks, reporting a problem and emergencies.",
    articles: [
      {
        id: "driver-checks",
        q: "How are drivers checked?",
        a: "Every driver uploads their license (both sides), proof of insurance and a selfie, and our team reviews their driving record and background check before they can take rides. Expired documents take them off the road until renewed.",
        links: [SAFETY],
      },
      {
        id: "report-problem",
        q: "How do I report a problem with a ride?",
        a: "Email or call support with your ride reference and what happened. Our team will look into it and follow up with you.",
        links: [CONTACT, SAFETY],
      },
      {
        id: "emergency",
        q: "What should I do in an emergency?",
        a: "If you or anyone else is in danger, call 911 first. Once you're safe, contact us so we can help with everything that follows.",
        links: [SAFETY],
      },
    ],
  },
  {
    id: "drivers-fleets",
    label: "Drivers & fleets",
    icon: Users,
    blurb: "Applying to drive or registering a fleet.",
    articles: [
      {
        id: "become-driver",
        q: "How do I become a driver?",
        a: "Create a driver account, then upload your license (both sides), insurance and a selfie. Once our team approves you and a fleet, owner or our own fleet assigns you a vehicle, you can start accepting jobs.",
        links: [{ label: "Drive with us", href: "/drivers/register" }],
      },
      {
        id: "register-fleet",
        q: "How do I register my fleet?",
        a: "Register your company with its business registration, tax documents and commercial insurance. After approval, add vehicles with their registration, insurance and inspection, invite your drivers, and connect a Stripe account under Payouts so you can be paid.",
        links: [{ label: "Register your fleet", href: "/providers/register" }],
      },
      {
        id: "driver-pay",
        q: "How do drivers and fleets get paid?",
        a: "Riders pay Rezerve when they book. When a ride is completed, Rezerve keeps 20% and the fleet's 80% is split: the driver's percentage, set by the fleet, goes to the driver's Stripe account and the rest to the fleet's. A fleet can instead pay its drivers itself, for example in cash. Drivers see their pay on each job before accepting it. Tips always go 100% to the driver's Stripe account; the fleet and Rezerve take none of them. Drivers and fleets connect Stripe under Payouts in their dashboard.",
        links: [{ label: "How it works", href: "/how-it-works#drivers" }],
      },
    ],
  },
];

/** The shortcuts under the search box. */
export const POPULAR_ARTICLES = ["cancel-ride", "refund-timing", "find-my-driver", "receipt"] as const;
