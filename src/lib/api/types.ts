import type { DocumentType } from "@/lib/onboarding/files";

/** Shapes the Rezerve API returns. Money is in integer cents; dates are ISO strings. */

export type ApiRole = "CUSTOMER" | "DRIVER" | "PROVIDER" | "ADMIN";
export type VerificationStatus = "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED";

/** The driver's last position from their phone; `heading` is degrees from north. */
export type DriverLocation = { lat: number; lng: number; heading: number | null; at: string };

export type BookingStatus =
  | "PENDING" | "SEARCHING" | "AWAITING_PROVIDER" | "DRIVER_ASSIGNED" | "CONFIRMED" | "DRIVER_EN_ROUTE" | "DRIVER_ARRIVED"
  | "IN_PROGRESS" | "COMPLETED" | "PAYMENT_PENDING" | "PAID" | "DISPUTED" | "CANCELLED" | "REFUNDED";

export type VehicleStatus =
  | "DRAFT" | "PENDING_VERIFICATION" | "APPROVED" | "AVAILABLE" | "ASSIGNED" | "ON_TRIP" | "TEMPORARILY_UNAVAILABLE"
  | "MAINTENANCE" | "REJECTED" | "SUSPENDED" | "EXPIRED_DOCUMENTS";

export type Page<T> = { items: T[]; nextCursor: string | null };

export type Me = {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  role: ApiRole;
  status: "ACTIVE" | "SUSPENDED";
  /** False for accounts that only sign in with Google. */
  hasPassword: boolean;
  /** When the email was confirmed (Google sign-ups at once); null until then. Older API: missing. */
  emailVerifiedAt?: string | null;
  /** Drivers: emailed when a job they can take is posted. */
  newJobEmails: boolean;
  /** Drivers: on shift. Off, no new-job emails. Older API: missing. */
  availableForJobs?: boolean;
  /** Emails the person turned off. Older API: missing. */
  emailOptOut?: EmailTopic[];
  driverId: string | null;
  providerId: string | null;
  /** Drivers and fleets must finish onboarding before using their dashboard. Always complete for others. */
  onboarding: { complete: boolean; missing: string[] };
};

export type AuthResult = { user: Omit<Me, "driverId" | "providerId" | "onboarding">; accessToken: string; refreshToken: string };

/** A registration document a driver or company uploaded. `storageKey` is its pathname in the private Blob store. */
export type OnboardingDocument = {
  id: string;
  type: DocumentType;
  storageKey: string;
  status: "PENDING" | "APPROVED" | "REJECTED" | "EXPIRED";
  expiresAt: string | null;
  createdAt: string;
};

export type Category = {
  id: string;
  name: string;
  description: string;
  passengers: number;
  luggage: number;
  baseFareCents: number;
  /** Per-km rate for each 50 km band: [0–50 km, 50–100 km, ...]. The last one applies beyond. */
  perKmBandCents: number[];
  minimumFareCents: number;
  examples: string;
  active: boolean;
  sortOrder?: number;
  /** Uploaded photo: a path on the API ("/media/…") or an absolute CDN URL. Null: the built-in photo. */
  imageUrl?: string | null;
  imageAlt?: string;
  photoCredit?: string;
  /** Typical wait shown on the website, e.g. "3 min". */
  etaLabel?: string;
  /** Price per hour for hourly bookings; null: not offered by the hour. */
  hourlyRateCents?: number | null;
};

export type Place = { address: string; lat: number; lng: number };

/** How a fare is made up; the parts add up to the fare. Base and distance cover both legs of a round trip. */
export type FareBreakdown = {
  legs: 1 | 2;
  distanceKm: number;
  baseCents: number;
  distanceCents: number;
  /** What brings a short ride up to the class's minimum fare. */
  minimumTopUpCents: number;
  /** A fixed airport price: all of the fare, with the route's name. */
  fixedCents?: number;
  fixedRouteName?: string;
  /** Hourly bookings: the hours, the class's rate, and rate × hours. */
  hours?: number;
  hourlyRateCents?: number;
  hourlyCents?: number;
  /** Child car seats: how many, and what they add. */
  childSeats?: number;
  childSeatCents?: number;
  totalCents: number;
};

/** A fixed airport price as riders see it: each priced class's fare. */
export type FixedRoute = {
  id: string;
  name: string;
  airportCode: string;
  airport: { lat: number; lng: number };
  areaName: string;
  area: { lat: number; lng: number };
  bothWays: boolean;
  prices: { categoryId: string; categoryName: string; fareCents: number }[];
};

/** A fixed airport price as admins edit it. */
export type AdminFixedRoute = {
  id: string;
  name: string;
  airportCode: string;
  airportLat: number;
  airportLng: number;
  airportRadiusKm: number;
  areaName: string;
  areaLat: number;
  areaLng: number;
  areaRadiusKm: number;
  pricesCents: Record<string, number>;
  bothWays: boolean;
  active: boolean;
  sortOrder: number;
};

export type Quote = {
  categoryId: string;
  categoryName: string;
  passengers: number;
  luggage: number;
  fareCents: number;
  /** Missing from APIs older than the breakdown. */
  breakdown?: FareBreakdown;
  quoteToken: string;
};

export type QuoteRoute = {
  distanceMiles: number;
  distanceKm: number;
  durationMinutes: number;
  roundTrip: boolean;
  /** Stops the route goes through, in order. */
  via: { lat: number; lng: number }[];
  /** The driving path as [lng, lat] pairs. */
  geometry: [number, number][];
  /** True when the road route couldn't be loaded and this is a straight-line estimate. */
  estimated?: boolean;
  /** Hourly bookings: there's no route, just the hours booked. */
  hours?: number;
};

export type QuoteResponse = {
  route: QuoteRoute;
  expiresAt: string;
  quotes: Quote[];
};

/** The other half of a trip booked with a ride back. */
export type LinkedRide = { id: string; reference: string; status: BookingStatus; scheduledAt: string; pickupAddress: string; dropoffAddress: string; pickupLat: number; pickupLng: number };

/**
 * A chargeback (or an inquiry before one) on a ride's payment, on the admin's
 * ride page. While open, the payouts it funds wait; if lost, the fleet's and
 * driver's part is taken back.
 */
/** Money an admin gave back after the ride, from one payment, and what the payouts gave back for it. */
export type RideRefund = {
  id: string;
  amountCents: number;
  reason: string;
  takeBack: boolean;
  recoveredCents: number;
  /** Taking it back failed (a balance too low); retried hourly. */
  recoveryError: string | null;
  recoveredAt: string | null;
  createdAt: string;
};

/** A problem a rider or driver reported on a ride, as the reporter sees it. The note shows once it's resolved. */
export type SafetyReport = {
  id: string;
  bookingId: string | null;
  category: string;
  categoryLabel: string;
  description: string;
  urgent: boolean;
  status: "OPEN" | "INVESTIGATING" | "RESOLVED";
  resolutionNote: string | null;
  createdAt: string;
  resolvedAt: string | null;
};

/** A problem report as admins see it: who sent it, and the ride. */
export type AdminSafetyReport = SafetyReport & {
  updatedAt: string;
  reporter: { id: string; name: string; email: string; phone: string | null; role: ApiRole; as: "rider" | "driver" };
  booking: {
    id: string; reference: string; status: BookingStatus; scheduledAt: string; pickupAddress: string; dropoffAddress: string;
    customer: { id: string; name: string };
    driver: { id: string; user: { name: string } } | null;
    provider: { id: string; displayName: string } | null;
  } | null;
};

export type AdminDispute = {
  id: string;
  amountCents: number;
  reason: string;
  /** The reason in plain words. */
  reasonText: string;
  status: string;
  evidenceDueBy: string | null;
  recoveredCents: number;
  recoveryError: string | null;
  closedAt: string | null;
  createdAt: string;
  payment: { kind: "ADVANCE" | "BALANCE" | "TIP" };
  open: boolean;
  outcome: "won" | "lost" | null;
  /** Answering it, in Stripe's dashboard. */
  stripeUrl: string;
};

export type Booking = {
  /** Admins only: chargebacks on this ride's payments. */
  disputes?: AdminDispute[];
  /** Admins only: money given back after the ride, and what's left to give back. Older API: missing. */
  refunds?: RideRefund[];
  refundableCents?: number;
  /** The driver's view once they've arrived: when they may mark the rider a no-show. */
  noShowAt?: string;
  id: string;
  /** A ride back: the ride it goes back from. Older API: missing. */
  returnOf?: LinkedRide | null;
  /** Booked with a ride back: that ride. Older API: missing. */
  returnRide?: LinkedRide | null;
  /** Hourly bookings: the hours booked. */
  hours?: number | null;
  /** Booked for someone else: who rides. Null when the rider rides. */
  passengerName?: string | null;
  passengerPhone?: string | null;
  /** Airport pickups: the rider's arrival flight, "AA 1234". */
  flightNumber?: string | null;
  /** Where the driver is, while on the way or on the ride (the rider's view only). */
  driverLocation?: DriverLocation | null;
  /** Child car seats asked for, by type. */
  infantSeats?: number;
  toddlerSeats?: number;
  boosterSeats?: number;
  reference: string;
  status: BookingStatus;
  timing: "IMMEDIATE" | "SCHEDULED";
  tripType: "ONE_WAY" | "ROUND_TRIP" | "HOURLY";
  passengers: number;
  luggage?: number;
  pickupAddress: string;
  dropoffAddress: string;
  pickupLat: number;
  pickupLng: number;
  dropoffLat: number;
  dropoffLng: number;
  scheduledAt: string;
  distanceMiles: number;
  distanceKm: number;
  durationMinutes: number;
  quotedFareCents: number;
  finalFareCents: number | null;
  /** Null when the booking was made without online payment. */
  paymentMode: "FULL" | "DEPOSIT" | null;
  depositPercent: number | null;
  /** The cancellation policy the ride was booked under; null on older rides (they keep the deposit share). Older API: missing. */
  cancelFeePercent?: number | null;
  freeCancelHours?: number | null;
  amountDueNowCents: number | null;
  /** Payments that went through (or were refunded), oldest first. */
  payments?: BookingPayment[];
  tip?: { amountCents: number; createdAt: string } | null;
  /** The driver's own jobs only: their pay from the fleet's pay rule (null: the fleet hasn't set it). Older API: missing. */
  estimatedPayCents?: number | null;
  /** The driver's own jobs only: the ride pay recorded for a finished ride paid online. */
  paidCents?: number | null;
  /** The rider's stars for the driver and the car, once given. */
  rating?: RideRating | null;
  notes: string | null;
  cancelReason: string | null;
  cancelledAt: string | null;
  completedAt: string | null;
  createdAt: string;
  category: { id: string; name: string };
  provider: { id: string; displayName: string } | null;
  driver: { id: string; user: { name: string } } | null;
  vehicle: { id: string; make: string; model: string; color: string; licensePlate: string; year: number; photos?: CarPhoto[] } | null;
  /** Who booked: the admin sees it all; a driver gets the name, and the phone while the job is under way. */
  customer?: { id?: string; name: string; email?: string; phone?: string | null };
};

export type RideRating = { driverScore: number; vehicleScore: number; comment: string | null; createdAt: string };

/** A rider's saved address, offered first when booking. */
export type SavedPlace = { id: string; label: string; address: string; lat: number; lng: number };

export type BookingPayment = {
  kind: "ADVANCE" | "BALANCE" | "TIP";
  status: "CAPTURED" | "REFUNDED" | "PARTIALLY_REFUNDED" | "AUTHORIZED";
  capturedCents: number;
  refundedCents: number;
  createdAt: string;
};

/** How riders pay, from `GET /payments/config`. */
export type PaymentConfig = { connected: boolean; partialPaymentEnabled: boolean; depositPercent: number };

/** A payment for the browser to finish with Stripe.js. */
export type PaymentStart = { clientSecret: string | null; amountCents: number };

export type BookingEvent = {
  id: string;
  fromStatus: BookingStatus | null;
  toStatus: BookingStatus;
  note: string | null;
  createdAt: string;
  /** Who made the change; null for the system. */
  actor?: { name: string; role: ApiRole } | null;
};

export type Job = {
  id: string;
  reference: string;
  categoryId: string;
  timing: "IMMEDIATE" | "SCHEDULED";
  tripType: "ONE_WAY" | "ROUND_TRIP" | "HOURLY";
  hours?: number | null;
  passengers: number;
  luggage?: number;
  /** Child car seats the rider asked for; the driver brings them. */
  infantSeats?: number;
  toddlerSeats?: number;
  boosterSeats?: number;
  pickupAddress: string;
  pickupLat: number;
  pickupLng: number;
  dropoffAddress: string;
  scheduledAt: string;
  distanceMiles: number;
  distanceKm: number;
  durationMinutes: number;
  category: { name: string };
  estimatedPayCents: number | null;
  /** The pay arrives through Stripe; false means the fleet pays it itself. */
  paidOnline?: boolean;
  provider: { id: string; name: string };
};

export type DriverProfile = {
  id: string;
  dateOfBirth: string | null;
  addressLine: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  licenseNumber: string | null;
  licenseState: string | null;
  licenseExpiresAt: string | null;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  /** When the driver pressed Submit on the last onboarding step; null while still applying. */
  submittedAt?: string | null;
  verificationStatus: VerificationStatus;
  verificationNote: string | null;
  /** `soloDriverId`: set on an owner-operator's own business (theirs), not a fleet. */
  providers: { id: string; displayName: string; verificationStatus: VerificationStatus; soloDriverId?: string | null }[];
  eligibleVehicles: { id: string; categoryId: string; make: string; model: string; licensePlate: string; photos?: CarPhoto[]; registrationExpiresAt?: string; insuranceExpiresAt?: string; provider: { displayName: string; soloDriverId?: string | null } }[];
  canAcceptJobs: boolean;
  /** Riders' average stars for this driver (null before the first rating). */
  rating?: { average: number | null; count: number };
};

/** An invitation as the inviting company sees it. `token` is only returned when it is created. */
export type Invitation = {
  id: string;
  email: string;
  status: "PENDING" | "ACCEPTED" | "REVOKED" | "EXPIRED";
  expiresAt: string;
  createdAt: string;
  token?: string;
};

/** An invitation as the invited driver sees it. */
export type DriverInvitation = { id: string; expiresAt: string; createdAt: string; provider: { id: string; displayName: string } };

export type Provider = {
  id: string;
  displayName: string;
  legalName: string | null;
  ein: string | null;
  addressLine: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  phone: string | null;
  isPlatform: boolean;
  /** The company's CPUC TCP permit number. */
  tcpPermitNumber?: string | null;
  /** True while the platform requires fleets to hold a TCP permit (never for the platform's own fleet). */
  tcpPermitRequired?: boolean;
  /** When the owner pressed Submit on the last onboarding step; null while still applying. */
  submittedAt?: string | null;
  verificationStatus: VerificationStatus;
  verificationNote: string | null;
};

/** A fleet's photo of its car. `url` is an API path ("/media/…") or an absolute CDN URL. */
export type CarPhoto = { id: string; url: string };

export type Vehicle = {
  id: string;
  providerId: string;
  categoryId: string;
  make: string;
  model: string;
  year: number;
  vin: string;
  licensePlate: string;
  registrationState: string;
  color: string;
  passengerCapacity: number;
  luggageCapacity: number;
  registrationExpiresAt: string;
  insuranceProvider: string;
  insurancePolicyNumber: string;
  insuranceExpiresAt: string;
  status: VehicleStatus;
  statusNote: string | null;
  category?: { name: string };
  provider?: { id: string; displayName: string; soloDriverId?: string | null };
  /** Active assignments: which drivers can drive it. */
  assignments?: { id: string; driverId: string }[];
  /** The fleet's photos of the car; the first is the cover. */
  photos?: CarPhoto[];
  /** Set when the car is one of our drivers' own (fleet views only). */
  driverCar?: { driverId: string; driver: { user: { name: string } } } | null;
};

/** What a driver types in about their own car: everything but the class, which the fleet picks. */
export type CarDetails = {
  make: string;
  model: string;
  year: number;
  vin: string;
  licensePlate: string;
  registrationState: string;
  color: string;
  passengerCapacity: number;
  luggageCapacity: number;
  registrationExpiresAt: string;
  insuranceProvider: string;
  insurancePolicyNumber: string;
  insuranceExpiresAt: string;
};

/** A driver's own car. `vehicle`: the fleet car made from it, once a fleet added it. */
export type DriverCar = CarDetails & {
  id: string;
  addedAt: string | null;
  updatedAt: string;
  /** The driver's photos; the first is the cover. Empty once a fleet added the car (they move to it). */
  photos?: CarPhoto[];
  vehicle: { id: string; status: VehicleStatus; statusNote: string | null; photos?: CarPhoto[]; provider: { displayName: string } } | null;
};

/**
 * An owner-operator: a driver who drives their own car for themselves, with
 * their own TCP permit and commercial insurance. GET /drivers/me/independent
 * (their own), GET /admin/owner-operators (all). `status` null: never applied.
 */
export type OwnerOperator = {
  driverId: string;
  name: string;
  email: string;
  phone: string | null;
  driverStatus: VerificationStatus;
  status: VerificationStatus | null;
  note: string | null;
  submittedAt: string | null;
  decidedAt: string | null;
  tcpPermitNumber: string | null;
  tcpPermitExpiresAt: string | null;
  documents: OnboardingDocument[];
  car: (CarDetails & { id: string; photos?: CarPhoto[] }) | null;
  business: {
    id: string; displayName: string; verificationStatus: VerificationStatus;
    vehicle: {
      id: string; categoryId: string; category: { name: string }; status: VehicleStatus; statusNote: string | null;
      registrationExpiresAt: string; insuranceProvider: string; insurancePolicyNumber: string; insuranceExpiresAt: string;
      photos?: CarPhoto[];
    } | null;
  } | null;
  /** What's still needed to apply (or to be approved), in plain words. */
  missing: string[];
  /** The driver's own view only: what they keep of each fare, in percent. */
  keepPercent?: number;
};

/** A driver's own car, as the fleets they work with see it before adding it. */
export type DriverCarOffer = CarDetails & {
  id: string;
  updatedAt: string;
  photos?: CarPhoto[];
  driver: { id: string; verificationStatus: VerificationStatus; user: { name: string } };
};

/** A driver working with the company. `id` is the driver profile id. */
export type ProviderDriver = {
  id: string;
  verificationStatus: VerificationStatus;
  licenseExpiresAt: string | null;
  user: { name: string; email: string; phone: string | null };
  assignments: { id: string; vehicleId: string }[];
  joinedAt: string;
  /** Their own car, as we see it. Missing from an older API; null when they haven't added one. */
  ownCar?: FleetDriverCar | null;
};

/**
 * A driver's own car, as one of their fleets sees it. NEEDS_PHOTO: the driver
 * hasn't finished it; READY: waiting for a fleet to add it; ADDED: in our
 * fleet; OTHER_FLEET: another fleet added it (we see no details).
 */
export type FleetDriverCar =
  | { state: "OTHER_FLEET" | "INDEPENDENT" }
  | {
      state: "NEEDS_PHOTO" | "READY" | "ADDED";
      id: string; year: number; make: string; model: string; licensePlate: string; registrationState: string; updatedAt: string;
      photos?: CarPhoto[];
      vehicle: { id: string; status: VehicleStatus; statusNote: string | null; photos?: CarPhoto[] } | null;
    };

export type Assignment = {
  id: string;
  startsAt: string;
  vehicle: { id: string; make: string; model: string; licensePlate: string; status: VehicleStatus };
  driver: { id: string; verificationStatus: VerificationStatus; user: { name: string } };
};

export type Compensation = {
  id: string;
  driverId: string | null;
  type: "PERCENT" | "FIXED";
  value: number;
  effectiveAt: string;
};

/** A driver in the admin's lists. `providers` and `assignments` are the active links (fleets joined, cars assigned). */
export type AdminDriver = Omit<DriverProfile, "providers" | "eligibleVehicles" | "canAcceptJobs"> & {
  user: { id: string; name: string; email: string; phone?: string | null; status: string; createdAt?: string };
  documents?: OnboardingDocument[];
  createdAt?: string;
  providers?: { provider: { id: string; displayName: string } }[];
  assignments?: { vehicle: { id: string; year: number; make: string; model: string; licensePlate: string; categoryId?: string; photos?: CarPhoto[] } }[];
};
/** A fleet in the admin's lists, with its active drivers. */
export type AdminProvider = Provider & {
  _count: { vehicles: number; drivers: number };
  documents?: OnboardingDocument[];
  createdAt?: string;
  drivers?: { driver: { id: string; verificationStatus: VerificationStatus; user: { name: string; email: string } } }[];
};

export type AdminUser = { id: string; email: string; name: string; role: ApiRole; status: "ACTIVE" | "SUSPENDED"; createdAt: string };

export type AuditEntry = {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  createdAt: string;
  actor: { name: string; email: string } | null;
};

/** One kind of payout (held or sent), for the admin overview: each payee's share and the latest 20. */
export type PayoutSummary = {
  totalCents: number;
  byPayee: { payee: { type: "PROVIDER" | "DRIVER"; id: string; name: string }; amountCents: number; count: number }[];
  latest: {
    id: string; payee: { type: "PROVIDER" | "DRIVER"; id: string; name: string }; amountCents: number;
    status: PayoutStatus; reference: string | null; failureReason: string | null; createdAt: string; paidAt: string | null;
  }[];
};

/** GET /admin/payouts. `held` and `paid` are missing from older APIs. */
export type PayoutTotals = { heldCents: number; paidCents: number; held?: PayoutSummary; paid?: PayoutSummary };

/** Stripe Connect payouts, for a fleet (GET /providers/me/payouts) or a driver (GET /drivers/me/payouts). */
/** CANCELLED: never sent, because the rider won a chargeback on the payment that funded it. */
export type PayoutStatus = "PENDING" | "IN_TRANSIT" | "PAID" | "FAILED" | "CANCELLED";

export type Payouts = {
  connected: boolean;
  platformFleet: boolean;
  /** Fleets: drivers get their share through Stripe (false: the fleet pays them itself). */
  payDriversOnline: boolean;
  account: "none" | "incomplete" | "enabled";
  owedCents: number;
  paidCents: number;
  items: {
    id: string; reference: string | null; amountCents: number;
    kind: "ride" | "tip";
    /** In a fleet's list: the driver paid, or null for the fleet's own payout. */
    driverName: string | null;
    status: PayoutStatus;
    failureReason: string | null; paidAt: string | null; createdAt: string;
    /** Taken back after the rider won a chargeback. Older API: missing. */
    reversedCents?: number;
  }[];
};

/** One payout in a paged history (GET …/payouts/history, /admin/payouts/list). */
export type PayoutItem = Payouts["items"][number] & {
  payeeType: "PROVIDER" | "DRIVER"; payeeId: string; payeeName: string; bookingId: string | null;
};

/** Money over a range (GET /drivers/me/earnings, /providers/me/earnings). */
export type Earnings = {
  range: "week" | "month" | "year" | "all";
  unit: "day" | "month" | "year";
  totalCents: number;
  rides: number;
  buckets: { start: string; cents: number; rides: number; tipCents?: number }[];
};
export type DriverEarnings = Earnings & { payCents: number; tipCents: number };
export type FleetEarnings = Earnings & {
  byDriver: { id: string; name: string; cents: number; rides: number }[];
  byVehicle: { id: string; name: string; cents: number; rides: number }[];
};

/** GET /drivers/me/history: fleets joined (and left) and cars driven. */
export type DriverHistory = {
  fleets: { id: string; status: "ACTIVE" | "ENDED"; createdAt: string; endedAt: string | null; provider: { id: string; displayName: string; verificationStatus: VerificationStatus; soloDriverId?: string | null } }[];
  cars: {
    id: string; status: "ACTIVE" | "ENDED"; startsAt: string; endedAt: string | null; completedRides: number;
    vehicle: { id: string; year: number; make: string; model: string; color: string; licensePlate: string; categoryId: string; provider: { displayName: string }; photos?: { url: string }[] };
  }[];
};

/** GET /providers/me/history: drivers who left and assignments that ended. */
export type FleetHistory = {
  formerDrivers: { id: string; createdAt: string; endedAt: string | null; driver: { id: string; user: { name: string; email: string } } }[];
  pastAssignments: {
    id: string; startsAt: string; endedAt: string | null;
    driver: { id: string; user: { name: string } };
    vehicle: { id: string; year: number; make: string; model: string; licensePlate: string };
  }[];
};

/** GET /admin/stats: every ride by status, and the verification queue. */
export type AdminStats = {
  bookings: Partial<Record<BookingStatus, number>>;
  pending: { drivers: number; providers: number; vehicles: number; ownerOperators?: number };
  /** Rides starting soon (within `urgentWindowMinutes`) that still have no driver. Older API: missing. */
  urgent?: number;
  urgentWindowMinutes?: number;
  /** Chargebacks still open, and lost ones whose payouts couldn't all be taken back yet. Older API: missing. */
  disputes?: { open: number; recoveryFailed: number };
  /** Problem reports not resolved yet; urgent: happening now or someone was hurt. Older API: missing. */
  safety?: { open: number; urgent: number };
};

/** Emails a person can turn off. */
export type EmailTopic = "receipts" | "reminders" | "no-driver" | "new-bookings";

/** A rider in the admin's list. */
export type AdminCustomer = {
  id: string; name: string; email: string; phone: string | null; status: "ACTIVE" | "SUSPENDED"; createdAt: string;
  _count: { customerBookings: number };
};
/** One rider in full: rides by status and what they paid (after refunds). */
export type AdminCustomerDetail = Omit<AdminCustomer, "_count"> & {
  deletedAt: string | null;
  rides: Partial<Record<BookingStatus, number>>;
  paidCents: number;
};
/** One driver in full (GET /admin/drivers/:id). */
export type AdminDriverDetail = AdminDriver;
/** One fleet in full, with the people who run it. */
export type AdminProviderDetail = AdminProvider & {
  owners: { role: string; user: { id: string; name: string; email: string; phone: string | null; status: "ACTIVE" | "SUSPENDED" } }[];
};
/** One vehicle in full, with the drivers who may drive it. */
export type AdminVehicleDetail = Vehicle & { drivers: { id: string; user: { name: string; email: string } }[] };

/** A driver an admin can put on a ride, with the car they'd use. `busyWith`: another ride at that time. */
export type AssignCandidate = {
  driverId: string; driverName: string; driverPhone: string | null;
  vehicleId: string; vehicle: string; licensePlate: string; fleet: string;
  busyWith: string | null;
  /** The ride's driver and car now (when changing the driver). */
  current?: boolean;
};

/** An open ride one of the fleet's drivers could take (GET /providers/me/open-jobs). Rider details stay hidden. */
export type OpenJob = {
  id: string; reference: string; timing: "IMMEDIATE" | "SCHEDULED"; tripType: "ONE_WAY" | "ROUND_TRIP" | "HOURLY"; hours: number | null;
  passengers: number; luggage: number; pickupAddress: string; pickupLat: number; pickupLng: number; dropoffAddress: string;
  infantSeats?: number; toddlerSeats?: number; boosterSeats?: number;
  scheduledAt: string; distanceMiles: string | number; durationMinutes: number; createdAt: string; category: { name: string };
  fleetShareCents: number; candidates: AssignCandidate[];
};

/** An email about a ride: sent, waiting or why it wasn't. */
export type EmailLogEntry = {
  id: string; template: string; createdAt: string; sentAt: string | null; attempts: number; lastError: string | null;
  user: { name: string; email: string; role: ApiRole } | null;
};

/** A fleet's completed rides for one month (GET /providers/me/statement). */
export type FleetStatement = {
  /** The fleet's legal name, else its display name. */
  fleet: string;
  month: string; tz: string; from: string; to: string;
  rides: {
    reference: string; completedAt: string; route: string; driver: string | null; licensePlate: string | null; paidOnline: boolean;
    fareCents: number; riderPaidCents: number; commissionCents: number; fleetShareCents: number; driverPayCents: number; tipCents: number; sentToFleetCents: number;
  }[];
  totals: { rides: number; fareCents: number; riderPaidCents: number; commissionCents: number; fleetShareCents: number; driverPayCents: number; tipCents: number; sentToFleetCents: number };
};
