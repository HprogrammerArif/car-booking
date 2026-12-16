import Link from "next/link";
import { B, P, TODO, UL, type LegalSection } from "@/components/legal/legal-page";
import { AIRPORTS } from "@/lib/airports";
import { MAX_BAGS, MAX_PASSENGERS } from "@/lib/booking";
import { BRAND } from "@/lib/config";

export const TERMS_UPDATED = "December 11, 2026";

/** Draft terms in plain language. Every rule here matches how the product works today. */
export const TERMS: LegalSection[] = [
  {
    id: "about",
    title: "About these terms",
    summary: `By creating an account or booking a ride, you agree to these terms.`,
    body: (
      <>
        <P>These terms are an agreement between you and {BRAND.name} <TODO>legal entity name and registered address</TODO> (&ldquo;{BRAND.name}&rdquo;, &ldquo;we&rdquo;, &ldquo;us&rdquo;). They apply when you use our website, create an account or book a ride.</P>
        <P>Our <Link href="/privacy">Privacy policy</Link> explains how we handle your personal information and forms part of these terms.</P>
      </>
    ),
  },
  {
    id: "service",
    title: "What Rezerve does",
    summary: "We connect riders with verified drivers and fleets, and we also run vehicles of our own.",
    body: (
      <>
        <P>{BRAND.name} is a booking platform for rides from {AIRPORTS.length} Southern California airports and other pickup addresses to destinations in the United States. Rides are carried out by:</P>
        <UL items={[
          "independent drivers and car owners,",
          "fleet and car-service companies, and",
          `${BRAND.name}'s own fleet and drivers.`,
        ]} />
        <P>Independent drivers and fleet companies are not our employees. They provide the ride to you; we provide the platform, take payment, and verify drivers, vehicles and fleets before they can accept rides.</P>
      </>
    ),
  },
  {
    id: "account",
    title: "Your account",
    summary: "Keep your details accurate and your password private. You must be 18 or older.",
    body: (
      <>
        <P>You need an account to book. You can sign up with your email and a password, or with Google. You agree to:</P>
        <UL items={[
          "be at least 18 years old,",
          "give accurate information, including a phone number where we can reach you about your ride,",
          "keep your password private and tell us straight away if you think someone else has used your account.",
        ]} />
        <P>You&apos;re responsible for bookings made from your account.</P>
      </>
    ),
  },
  {
    id: "booking",
    title: "Booking a ride",
    summary: "You choose the trip and vehicle class; the booking is confirmed once you've paid.",
    body: (
      <>
        <P>When you book, you choose your pickup (an airport or an address), drop-off, date and time (or ride now), and the number of passengers and bags. One booking can carry up to {MAX_PASSENGERS} passengers and {MAX_BAGS} bags, and we&apos;ll only offer vehicle classes with room for your group.</P>
        <P>A booking is confirmed when your payment succeeds. An unpaid booking is held for 30 minutes and then released. Once a verified driver accepts, you&apos;ll see their name, vehicle and plate on your ride page.</P>
        <P>Make sure the details you enter are right. Changing the route, time or group size means the trip is priced again.</P>
      </>
    ),
  },
  {
    id: "prices",
    title: "Prices and payment",
    summary: "You see the price before you book, and pay by card when you book.",
    body: (
      <>
        <P>Each price is based on the vehicle class&apos;s base fare and distance rate, with a minimum fare for short trips. The price shown before you book is the fare you pay. It is held for 15 minutes while you complete your booking.</P>
        <P>You pay by card through our payment provider, Stripe. Depending on current settings, you pay either:</P>
        <UL items={[
          <><B>the full fare</B> when you book, or</>,
          <><B>a deposit</B> when you book, with the rest charged to the same card when the ride is complete.</>,
        ]} />
        <P>If we can&apos;t charge the remaining balance after your ride, you agree to pay it from your ride page. We don&apos;t store your full card number.</P>
      </>
    ),
  },
  {
    id: "refunds",
    title: "Cancellations and refunds",
    summary: "Cancel before a driver accepts and you get everything back. After that, the deposit share is kept.",
    body: (
      <>
        <P>You can cancel from your ride page until the ride starts. Before you confirm, the page shows how much you&apos;ll get back.</P>
        <UL items={[
          <><B>Before a driver accepts:</B> you get a full refund.</>,
          <><B>After a driver accepts:</B> the deposit share of the fare is kept, as the driver has set time aside for you, and the rest is refunded.</>,
        ]} />
        <P>Refunds go back to the card you paid with and usually arrive within 5–10 business days, depending on your bank. If something went wrong with a ride, <Link href="/contact">contact us</Link> and we&apos;ll look into it.</P>
      </>
    ),
  },
  {
    id: "tips",
    title: "Tips",
    summary: "Tips are optional and 100% go to your driver.",
    body: (
      <P>After your ride you can add a tip from the ride page. Tipping is entirely optional, is charged separately from the fare, and the full amount goes to your driver.</P>
    ),
  },
  {
    id: "during-ride",
    title: "During your ride",
    summary: "Be ready at pickup, check the plate, and treat your driver and their car with respect.",
    body: (
      <>
        <P>Please be at your terminal&apos;s pickup area at the booked time and check that the car and plate match your ride page before you get in. You agree to:</P>
        <UL items={[
          "follow the law, including wearing a seatbelt,",
          "treat your driver and their vehicle with respect,",
          "not bring more passengers or bags than you booked for,",
          "pay for damage or extra cleaning you cause, beyond normal wear.",
        ]} />
        <P>A driver may refuse or end a ride if they reasonably believe their safety or yours is at risk. If you leave something behind, contact support with your ride reference and we&apos;ll help arrange its return.</P>
      </>
    ),
  },
  {
    id: "drivers-fleets",
    title: "Drivers and fleets",
    summary: "Drivers and fleets are verified before taking rides and must keep their documents current.",
    body: (
      <>
        <P>Drivers, car owners and fleet companies who join {BRAND.name} go through verification before they can take rides. That includes, as relevant, a driver&apos;s license, insurance, a selfie, driving-record and background checks, business registration, tax documents, commercial insurance, and each vehicle&apos;s registration, insurance and inspection.</P>
        <P>Documents must be kept current. When one expires, the driver or vehicle can&apos;t take rides until it&apos;s renewed and approved. Drivers and fleets also agree to separate partner terms during onboarding <TODO>partner terms to be added</TODO>.</P>
      </>
    ),
  },
  {
    id: "acceptable-use",
    title: "Acceptable use",
    body: (
      <>
        <P>You agree not to:</P>
        <UL items={[
          "use the platform for anything illegal or to harm anyone,",
          "make bookings you don't intend to use, or use someone else's account or card without permission,",
          "harass, threaten or discriminate against drivers, riders or our staff,",
          "interfere with, copy or try to break into the website or its systems.",
        ]} />
      </>
    ),
  },
  {
    id: "liability",
    title: "Liability",
    summary: "We do our best to provide a reliable service, but some things are outside our control.",
    body: (
      <>
        <P>We work hard to keep {BRAND.name} available and to match you with a driver, but we can&apos;t guarantee a driver will always be available or that rides will never be delayed by traffic, weather, flight changes or other events outside our control.</P>
        <P>To the extent the law allows, our liability is limited as described here <TODO>limitation of liability and disclaimer wording, to be written by counsel</TODO>. Nothing in these terms limits rights you have under consumer protection law that can&apos;t be limited.</P>
      </>
    ),
  },
  {
    id: "suspension",
    title: "Suspending or closing accounts",
    body: (
      <>
        <P>You can ask us to close your account at any time by contacting support. We may suspend or close an account that breaks these terms, is used for fraud, or puts others at risk. Where it&apos;s safe and lawful, we&apos;ll tell you why.</P>
        <P>Rides already paid for are handled under the cancellation and refund rules above.</P>
      </>
    ),
  },
  {
    id: "changes",
    title: "Changes, law and contact",
    body: (
      <>
        <P>We may update these terms as {BRAND.name} changes. We&apos;ll change the date at the top of this page, and tell you about important changes before they apply. Bookings already made follow the terms in place when you booked.</P>
        <P>These terms are governed by the laws of <TODO>state</TODO>, United States.</P>
        <P>Questions? Email <a href={`mailto:${BRAND.supportEmail}`}>{BRAND.supportEmail}</a> or call {BRAND.supportPhone}.</P>
      </>
    ),
  },
];
