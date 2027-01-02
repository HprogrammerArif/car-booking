import Link from "next/link";
import { B, P, TODO, UL, type LegalSection } from "@/components/legal/legal-page";
import { BRAND } from "@/lib/config";

export const PRIVACY_UPDATED = "January 2, 2027";

/** Draft privacy policy in plain language, matching what the product collects today. */
export const PRIVACY: LegalSection[] = [
  {
    id: "overview",
    title: "Overview",
    summary: "We collect what we need to book, run and pay for rides, and to keep them safe. We don't sell your data.",
    body: (
      <>
        <P>This policy explains what personal information {BRAND.name} <TODO>legal entity name</TODO> collects, why, who we share it with and the choices you have. It applies to riders, drivers and fleet companies using our website.</P>
        <P>It should be read alongside our <Link href="/terms">Terms &amp; conditions</Link>.</P>
      </>
    ),
  },
  {
    id: "collect",
    title: "What we collect",
    body: (
      <>
        <UL items={[
          <><B>Account details:</B> your name, email, phone number and password (stored only as a secure hash). If you sign in with Google, we receive your name, email and Google account ID.</>,
          <><B>Trip details:</B> pickup airport or address, drop-off address and their locations on the map, date and time, passengers, bags, vehicle class, ride status updates and any tip.</>,
          <><B>Payment details:</B> card payments are handled by Stripe. We receive a payment reference and the outcome, not your full card number.</>,
          <><B>Driver and fleet information:</B> for partners only, documents such as a driver&apos;s license (both sides), insurance, a selfie, driving-record and background check results, business registration, tax documents, commercial insurance, and vehicle registration and inspection, plus their expiry dates.</>,
          <><B>Messages to support:</B> what you tell us when you email or call.</>,
          <><B>Technical data:</B> sign-in cookies, your light or dark theme choice, and basic logs such as IP address and browser type, used to keep the service secure and working.</>,
        ]} />
      </>
    ),
  },
  {
    id: "use",
    title: "How we use it",
    body: (
      <UL items={[
        "to create and secure your account,",
        "to price, book and dispatch your ride and show its live status,",
        "to take payments, issue refunds and pass tips to drivers,",
        "to verify drivers, vehicles and fleets, and watch for expiring documents,",
        "to answer your questions and resolve problems,",
        "to prevent fraud and misuse, and to meet legal obligations.",
      ]} />
    ),
  },
  {
    id: "drivers",
    title: "What riders and drivers see",
    summary: "Your driver sees your trip, name and phone number. You see your driver's name, car and plate, and can call them during the ride.",
    body: (
      <>
        <P>When a driver is offered or accepts your ride, they see the trip details they need: pickup, drop-off, time, number of passengers and bags, and the vehicle class.</P>
        <P>Once a driver accepts, they also see your name and phone number, and those of anyone you booked the ride for, so they can reach you about the ride.</P>
        <P>You see your driver&apos;s name, their vehicle and its plate so you can find the right car. In our app you can also call or text them on their phone number, from when they accept until the ride ends.</P>
      </>
    ),
  },
  {
    id: "sharing",
    title: "Who we share it with",
    summary: "Only with the services that help us run Rezerve. We never sell your information.",
    body: (
      <>
        <UL items={[
          <><B>Stripe</B>, to process payments and refunds.</>,
          <><B>Google</B>, only if you choose to sign in with Google.</>,
          <><B>Mapbox</B>, to show maps and work out routes and distances.</>,
          <><B>Hosting and storage providers</B>, which run our website and database and store uploaded documents.</>,
          <><B>Authorities</B>, when the law requires it or to protect someone&apos;s safety.</>,
        ]} />
        <P>These providers may only use your information to provide their service to us. We don&apos;t sell personal information or share it for advertising.</P>
      </>
    ),
  },
  {
    id: "cookies",
    title: "Cookies",
    body: (
      <P>We use cookies that are needed to keep you signed in and secure, and your browser stores your theme choice. We don&apos;t use advertising or cross-site tracking cookies.</P>
    ),
  },
  {
    id: "retention",
    title: "How long we keep it",
    body: (
      <>
        <P>We keep your account information while your account is open. Ride and payment records are kept for as long as needed for receipts, refunds, disputes, and tax and accounting rules <TODO>retention periods</TODO>.</P>
        <P>Driver and fleet documents are kept while the partner is active and for a limited period afterwards, as needed for safety and legal reasons.</P>
      </>
    ),
  },
  {
    id: "security",
    title: "Security",
    body: (
      <P>We protect your information with encrypted connections, hashed passwords, access limited to people who need it, and uploaded documents kept in private storage. No system is perfectly secure, so please use a strong password that you don&apos;t use elsewhere.</P>
    ),
  },
  {
    id: "rights",
    title: "Your choices and rights",
    summary: "Ask us to see, correct or delete your information at any time.",
    body: (
      <>
        <P>You can ask us to:</P>
        <UL items={[
          "give you a copy of the personal information we hold about you,",
          "correct anything that's wrong,",
          "delete your account and information, unless we have to keep some of it by law (for example, payment records),",
          "explain how your information is used.",
        ]} />
        <P>Email <a href={`mailto:${BRAND.supportEmail}`}>{BRAND.supportEmail}</a> from the address on your account. Depending on where you live, such as California, you may have additional rights under local law <TODO>state-specific rights wording</TODO>.</P>
      </>
    ),
  },
  {
    id: "children",
    title: "Children",
    body: (
      <P>Accounts are for people aged 18 and over. Children may ride with an adult who made the booking, but we don&apos;t knowingly collect information from children.</P>
    ),
  },
  {
    id: "changes",
    title: "Changes and contact",
    body: (
      <>
        <P>We&apos;ll update the date at the top of this page when this policy changes, and tell you about important changes in advance.</P>
        <P>Questions or requests? Email <a href={`mailto:${BRAND.supportEmail}`}>{BRAND.supportEmail}</a> or call {BRAND.supportPhone}.</P>
      </>
    ),
  },
];
