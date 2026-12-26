import { CalendarCheck, CarFront, MapPin, ShieldCheck, Star, Wallet } from "lucide-react";

export const HOW_IT_WORKS = [
  { icon: MapPin, title: "Tell us where", text: "Enter your airport or pickup location, airport or destination drop-off, and date & time." },
  { icon: CarFront, title: "Pick and pay", text: "Compare vehicle classes with upfront prices, then pay by card to book." },
  { icon: CalendarCheck, title: "Get confirmed", text: "A verified driver accepts. You see their name, car and plate." },
  { icon: Wallet, title: "Ride, then tip if you like", text: "Your receipt is on the ride page. Tips are optional and all go to your driver." },
] as const;

export const SAFETY_FEATURES = [
  { icon: ShieldCheck, title: "Verified drivers", text: "Identity, license, driving record and background checks before any ride." },
  { icon: CarFront, title: "Approved vehicles", text: "Registration, insurance and inspection documents are tracked and monitored for expiry." },
  { icon: MapPin, title: "See details first", text: "Driver and vehicle information is visible to you before your pickup." },
  { icon: Star, title: "Emergency & reporting", text: "Support is a message away during your ride, and every issue is followed up by our team." },
] as const;

/** Sample placeholder quotes — replace with real customer, driver and provider reviews before launch. */
export const TESTIMONIALS = [
  { name: "Priya K.", role: "Rider", detail: "Airport pickup · LAX", rating: 5, text: "I booked my LAX pickup before boarding and knew exactly who was meeting me at arrivals." },
  { name: "James R.", role: "Driver", detail: "Independent driver · 2 years", rating: 4, text: "I can browse jobs that fit my area and vehicle, and tips show up clearly in my earnings." },
  { name: "Metro Limo Co.", role: "Fleet", detail: "Fleet company · 18 vehicles", rating: 5, text: "Managing vehicles and drivers in one place has made our operation far easier." },
  { name: "Sarah M.", role: "Rider", detail: "Family trip · SUV", rating: 5, text: "Booked an SUV for the family in under a minute. Driver was on time and the car spotless." },
  { name: "Daniel O.", role: "Driver", detail: "Fleet driver · Burbank", rating: 5, text: "Every tip goes straight to me, and I can see it separately from my ride pay." },
  { name: "Bayline Transit", role: "Fleet", detail: "Fleet company · 42 vehicles", rating: 4, text: "We see our share the moment a ride completes. No chasing spreadsheets at month end." },
  { name: "Marcus T.", role: "Rider", detail: "Airport pickup · SNA", rating: 5, text: "Nothing was charged until I got out of the car. That alone made me switch." },
  { name: "Elena V.", role: "Driver", detail: "Independent driver · 6 months", rating: 4, text: "The checks took a few days, but riders trust you more because everyone goes through them." },
  { name: "Grace L.", role: "Rider", detail: "Late arrival · SAN", rating: 5, text: "Seeing the driver's name, plate and rating before pickup makes late rides feel safe." },
] as const;

export const FAQS = [
  { q: "When am I charged?", a: "When you book. Depending on current settings you pay the full fare then, or a deposit with the rest charged to the same card when the ride ends. The price you see before booking is the price you pay." },
  { q: "Can I cancel and get my money back?", a: "Yes. Cancel before a driver accepts and you get everything back. After a driver accepts, the deposit share of the fare is kept and the rest is refunded. Refunds reach your card in 5–10 business days." },
  { q: "Can I schedule a ride in advance?", a: "Yes. Book a ride now or schedule one up to 90 days ahead. At checkout you can add a ride back, from any place and at any time." },
  { q: "How are drivers verified?", a: "Drivers submit identity and license documents and complete background and driving-record checks before they can accept jobs." },
  { q: "How do tips work?", a: "After the ride you can add a tip from the ride page. It's optional, kept separate from the fare, and 100% of it goes to your driver." },
  { q: "Can I cancel a booking?", a: "Yes. Cancellations follow the platform's cancellation and refund policy shown at booking." },
  { q: "I want to drive or list my fleet. How do I start?", a: "Use the Drive with us or Register your fleet pages to begin onboarding and document verification." },
] as const;

/* ---------- Landing page ---------- */

export const TRUST_FACTS = [
  "Upfront prices, paid securely by card",
  "100% of tips go to drivers",
  "Background-checked drivers",
  "Insured, inspected vehicles",
  "Ride now or schedule ahead",
  "One-way or round-trip",
  "Six vehicle classes",
  "Upfront fare estimates",
] as const;

/** Mirrors the customer-visible subset of booking statuses (PRD §4.3). */
export const LIFECYCLE_STEPS = [
  { status: "Searching for a driver", title: "We find your driver", text: "Your trip goes to verified drivers with an approved car in the class you chose." },
  { status: "Driver assigned", title: "A real person accepts", text: "You see their name, photo, car and plate as soon as they accept." },
  { status: "Driver on the way", title: "They head to you", text: "Your ride page updates by itself, so you always know where things stand." },
  { status: "Driver arrived", title: "Check the plate, then get in", text: "We let you know when they're there. Match the car and plate before you get in." },
  { status: "Completed", title: "No surprise at the end", text: "You paid upfront, so there's nothing more to pay. Your receipt is on the ride page, and every cent of a tip goes to your driver." },
] as const;

export const VERIFICATION_CHECKS = [
  { group: "Driver", items: ["Government ID", "Driver's license", "Driving record", "Background check"] },
  { group: "Vehicle", items: ["Registration", "Insurance policy", "Inspection"] },
  { group: "Provider", items: ["Business registration", "Tax documents", "Commercial insurance"] },
] as const;

export const DRIVER_JOBS = [
  { from: "LAX Terminal 4", to: "Santa Monica Pier", mi: 9.1, mins: 28, pay: 41.2, type: "Scheduled · 6:40 PM" },
  { from: "John Wayne Airport (SNA)", to: "Irvine Spectrum", mi: 7.7, mins: 18, pay: 32.5, type: "Immediate" },
  { from: "Burbank Airport (BUR)", to: "Universal City", mi: 6.1, mins: 16, pay: 24.8, type: "Round-trip" },
] as const;

export const FLEET_ROWS = [
  { vehicle: "Tahoe · 8KZM214", category: "SUV", driver: "J. Rivera", status: "On trip" },
  { vehicle: "Camry · 7LPQ903", category: "Comfort", driver: "A. Chen", status: "Available" },
  { vehicle: "S-Class · 9BDX551", category: "Luxury", driver: "—", status: "Unassigned" },
] as const;
