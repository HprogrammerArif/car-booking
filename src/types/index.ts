export type VehicleCategoryId =
  | "economy"
  | "comfort"
  | "premium"
  | "suv"
  | "luxury"
  | "van";

export interface VehicleCategory {
  /** One of the built-in ids, or any id an admin created. */
  id: string;
  name: string;
  description: string;
  passengers: number;
  luggage: number;
  /** Display-only. Real pricing is computed by the backend (PRD §15 rule 18). */
  baseFare: number;
  /** Per-km rate for the first 50 km. */
  perKm: number;
  /** Photo URL: a built-in one in /public, or one an admin uploaded (served by the API). */
  image: string;
  /** Short description of the photo, for alt text. */
  imageAlt: string;
  /** Who took the photo; `href` links to them when known. */
  photoCredit: { label: string; href?: string } | null;
  examples: string;
  eta: string;
}

/** "hourly": a car and driver for a number of hours, going where the rider asks. */
export type TripType = "immediate" | "scheduled" | "one-way" | "hourly";

/**
 * A ride back booked with the ride: its own pickup and drop-off (the ride's
 * drop-off and pickup unless the rider changes them) and its own date and time,
 * on the clock of its pickup. Same class, passengers, bags and child seats.
 */
export interface ReturnDraft {
  pickupCode?: string;
  pickup: string;
  pickupLat?: number;
  pickupLng?: number;
  destination: string;
  destinationLat?: number;
  destinationLng?: number;
  /** YYYY-MM-DD and HH:mm; empty until the rider picks them. */
  date: string;
  time: string;
}

/** PRD §4.3 */
export type BookingStatus =
  | "Pending"
  | "Searching for provider"
  | "Awaiting provider acceptance"
  | "Driver assigned"
  | "Confirmed"
  | "Driver on the way"
  | "Driver arrived"
  | "Ride in progress"
  | "Completed"
  | "Payment pending"
  | "Paid"
  | "Cancelled"
  | "Disputed"
  | "Refunded";

export interface BookingDraft {
  /** Set when the pickup is one of our airports (see `AIRPORTS`): its address and coordinates come from it. Otherwise the pickup is any searched address. */
  pickupCode?: string;
  pickup: string;
  pickupLat?: number;
  pickupLng?: number;
  destination: string;
  destinationLat?: number;
  destinationLng?: number;
  /** YYYY-MM-DD and HH:mm in the rider's local time. */
  date: string;
  time: string;
  /** The same pickup time as an ISO timestamp, worked out in the rider's browser (their time zone). */
  at?: string;
  tripType: TripType;
  passengers: number;
  /** Bags the group brings; only classes with room for them are offered. */
  bags?: number;
  /** Points the rider dragged the route through, in order. */
  via?: { lat: number; lng: number }[];
  categoryId?: string;
  /** Hourly bookings: how many hours. */
  hours?: number;
  /** A ride back, booked together with this ride (set on the review step). */
  ret?: ReturnDraft;
  /** Child car seats asked for, by type. Each adds the seat fee to the fare. */
  infantSeats?: number;
  toddlerSeats?: number;
  boosterSeats?: number;
}

