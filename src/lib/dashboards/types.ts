import type { AdminFixedRoute, SavedPlace } from "@/lib/api/types";
import type { VehicleCategoryId } from "@/types";
import type { RevenueRange } from "./revenue";

/** What each dashboard shows, built on the server from the API for the signed-in user. */
export type IconName =
  | "car" | "calendar" | "card" | "receipt" | "briefcase" | "list" | "wallet" | "file" | "clock" | "users" | "chart" | "shield" | "scroll" | "overview" | "plus" | "mail" | "building" | "text" | "plane" | "user";

/** A change the dashboard can ask the server to make. See lib/dashboards/actions.ts. */
export type Op =
  | { kind: "job.accept"; id: string }
  | { kind: "job.status"; id: string; status: "DRIVER_EN_ROUTE" | "DRIVER_ARRIVED" | "IN_PROGRESS" | "COMPLETED" }
  | { kind: "job.release"; id: string }
  | { kind: "vehicle.availability"; id: string; status: "AVAILABLE" | "TEMPORARILY_UNAVAILABLE" | "MAINTENANCE" }
  | { kind: "invite.revoke"; id: string }
  | { kind: "assignment.end"; id: string }
  | { kind: "verify"; entity: "drivers" | "providers" | "vehicles"; id: string; decision: "APPROVED" | "REJECTED" | "SUSPENDED" }
  | { kind: "user.status"; id: string; status: "ACTIVE" | "SUSPENDED" }
  | { kind: "vehicle.clearPhotos"; id: string }
  | { kind: "booking.cancel"; id: string };

export type RowAction = {
  label: string;
  op: Op;
  tone?: "primary" | "danger";
  /** Ask for a note first (e.g. a rejection reason). */
  ask?: string;
  /** Not available yet; the text says why, e.g. "You can set off from 1:30 PM". */
  disabled?: string;
  /** Ask "are you sure?" first, with this text. */
  confirm?: string;
};

export type DashboardRow = {
  id: string; title: string; meta: string; value?: string; status?: string; href?: string; actions?: RowAction[];
  /** Files to open in a new tab, e.g. a driver's selfie and insurance for review. */
  links?: { label: string; href: string }[];
  /** Links shown as buttons under the row, e.g. directions to the pickup or calling the rider. */
  buttons?: RowButton[];
  /** A small photo shown before the title, e.g. a car's cover photo. */
  image?: string;
  /** "round" for a person's photo; square (rounded corners) otherwise. */
  imageShape?: "round";
  /** Everything about the row, shown in a side panel when the row is clicked. */
  details?: RowDetails;
};

export type RowButton = { label: string; href: string; icon: "navigate" | "phone" | "message" | "repeat" | "return" | "download" };

/** A row's details panel: the groups of facts, plus photos (the first one large) and files to open. */
export type RowDetails = WorkDetails & { photos?: string[]; links?: { label: string; href: string }[] };

/** Lists that can fetch more rows, or rows matching a search or filter, from the server (lib/dashboards/lists.ts). */
export type ListSource =
  | "customer.rides" | "customer.receipts"
  | "driver.history" | "driver.payouts"
  | "provider.bookings" | "provider.payouts"
  | "admin.drivers" | "admin.providers" | "admin.vehicles" | "admin.audit" | "admin.payouts";

/** A dropdown above a list; `key` is the API's query name (e.g. "status"). The first option should be "All". */
export type ListFilter = { key: string; label: string; options: { value: string; label: string }[] };

export type ListSpec = {
  source: ListSource;
  /** Where the server's next page starts; null when the first page was everything. */
  nextCursor: string | null;
  /** Placeholder for the search box; no box without it. */
  search?: string;
  filters?: ListFilter[];
  /** A month picker (last 12 months, or all time). */
  months?: boolean;
  /** Filters always sent, e.g. one vehicle's rides on its page. */
  fixed?: Record<string, string>;
};

export type DashboardSection = {
  title: string; rows: DashboardRow[]; empty?: string;
  /** The tab's label when the panel shows its sections as tabs. Unset: the title. */
  tab?: string;
  /** Search, filters and "Show more" from the server. Without it the section still shows 10 rows at a time. */
  list?: ListSpec;
  /** A link under the list, e.g. "See all past rides". */
  more?: { label: string; href: string };
};
/** `id` lets a chart replace the figure when its range changes (e.g. "fares"). */
export type DashboardStat = { k: string; v: string; id?: string };
export type DashboardChart = {
  title: string; caption: string; prefix?: string;
  /** `label` is shown on hover; `tick` (default `label`) under the bar, "" for none; `note` under the hovered value. */
  bars: { label: string; value: number; tick?: string; note?: string }[];
  /** Set for the admin's fares chart: it can switch between week, month, year and all time. */
  range?: RevenueRange;
  /** Whose figures the range buttons load: the platform's fares, a driver's earnings or a fleet's fares. */
  source?: "admin" | "driver" | "provider";
};

/** A vehicle's registration and insurance, as the Papers form edits them. Dates are YYYY-MM-DD. */
export type PapersVehicle = {
  id: string; label: string; status: string;
  registrationExpiresAt: string; insuranceProvider: string; insurancePolicyNumber: string; insuranceExpiresAt: string;
  /** e.g. "Registration expired" or "Insurance expires in 12 days"; `expired` stops the vehicle. */
  due: { label: string; expired: boolean } | null;
};

/** The company's registration details, as the Company form edits them. */
export type CompanyValues = {
  displayName: string; legalName: string; ein: string; addressLine: string; city: string; state: string; postalCode: string; phone: string;
};

export type PayoutRole = "provider" | "driver";

export type StripeConnectState = "off" | "platform" | "none" | "incomplete" | "enabled";

/** The signed-in person's own account, for the Account view. */
export type AccountSettings = {
  role: "customer" | "driver" | "provider" | "admin";
  name: string; email: string; phone: string;
  /** False for accounts that only sign in with Google: no current password to ask for. */
  hasPassword: boolean;
  /** Drivers only: emailed when a job they can take is posted. */
  jobAlerts?: boolean;
  /** Riders and drivers delete their own account; fleets and admins go through support. */
  canDelete: boolean;
  /** Riders only: saved addresses offered first when booking. */
  places?: SavedPlace[];
};

/** Forms a panel can show. */
export type PanelForm =
  | { type: "account"; account: AccountSettings }
  | { type: "invite" }
  | { type: "invite-code" }
  | { type: "assign"; vehicles: { id: string; label: string }[]; drivers: { id: string; label: string }[] }
  /** `online`: drivers are paid through Stripe; null when payouts couldn't be loaded. */
  | { type: "compensation"; percent: number | null; online: boolean | null }
  | { type: "license"; licenseNumber: string; licenseState: string; licenseExpiresAt: string }
  | { type: "papers"; vehicles: PapersVehicle[] }
  | { type: "company"; values: CompanyValues; status: "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED" }
  /** Connect the fleet's Stripe account. `off`: the platform has no Stripe keys; `platform`: our own fleet, never paid out. */
  | { type: "stripe-connect"; role: PayoutRole; state: StripeConnectState; owedCents: number }
  | { type: "vehicle"; categories: { id: string; name: string; passengers: number }[] }
  | { type: "pricing"; categories: PricingCategory[] }
  /** Hourly bookings: on or off, and the hours riders may book. */
  | { type: "hourly"; enabled: boolean; minHours: number; maxHours: number; ratedClasses: number }
  | { type: "fixed-routes"; routes: AdminFixedRoute[]; categories: { id: string; name: string }[] }
  | { type: "payments"; settings: PaymentSettings }
  | { type: "trust-facts"; facts: string[]; defaults: string[]; usingDefaults: boolean };

/** A vehicle class's fare settings, in cents. */
export type PricingCategory = {
  id: string; name: string; active: boolean; baseFareCents: number; minimumFareCents: number; perKmBandCents: number[];
  /** Hourly bookings: price per hour; null when the class isn't offered by the hour. */
  hourlyRateCents: number | null;
  /** What the website shows for the class. */
  display: CategoryDisplay;
};

export type CategoryDisplay = {
  description: string; examples: string; etaLabel: string; passengers: number; luggage: number;
  imageAlt: string; photoCredit: string;
  /** The photo riders see now: the uploaded one, else the built-in one. */
  imageSrc: string;
  /** True when an admin uploaded the photo (it can be removed to go back to the built-in one). */
  uploaded: boolean;
};

export type PanelData = {
  title: string;
  text: string;
  /** A notice above the panel, e.g. what is still needed for approval. */
  notice?: string;
  /** A button beside the title, e.g. "Book a ride". */
  action?: { label: string; href: string };
  /** One item made large above the rest, e.g. the rider's next ride. */
  spotlight?: Spotlight;
  stats: DashboardStat[];
  chart?: DashboardChart;
  forms?: PanelForm[];
  sections: DashboardSection[];
  /** Show the sections as tabs, one at a time, instead of side by side. */
  tabs?: boolean;
};

/** The rider's next ride, shown large: when, where, the car and driver once known. */
export type Spotlight = {
  heading: string;
  title: string;
  when: string;
  /** "Tomorrow", "In 3 hours". */
  soon: string;
  status: string;
  image?: string;
  /** Says the picture is the class's, not the actual car. */
  imageNote?: string;
  details: [label: string, value: string][];
  href: string;
  cta: string;
};

export type WorkItem = {
  id: string;
  title: string;
  subtitle: string;
  vehicle: VehicleCategoryId;
  tint: string;
  price: number;
  unit: string;
  distance: number;
  meta: string;
  rating?: number;
  reviews?: number;
  status?: string;
  facets: Record<string, string>;
  href?: string;
  /** Label of the link strip shown when the card has an `href`. */
  cta?: string;
  action?: { label: string; done: string; op: Op };
  /** Buttons at the bottom of the details panel, e.g. an admin cancelling a ride. */
  actions?: RowAction[];
  /**
   * Quick facts for a compact card with no picture (drivers' jobs): when, how far,
   * riders, bags. The first one spans the card's width.
   */
  facts?: { icon: "clock" | "route" | "users" | "bag"; text: string }[];
  /** A real photo of the vehicle class; without one the card draws the car. */
  photo?: { src: string; alt: string };
  /** Everything about the item, shown in a side panel when the card is opened (cards without an `href`). */
  details?: WorkDetails;
};

export type WorkDetails = {
  title: string;
  subtitle?: string;
  status?: string;
  groups: { heading: string; rows: [label: string, value: string][]; empty?: string }[];
  /** A ride's id: its step-by-step timeline is fetched when the panel opens. */
  timeline?: string;
};

/** One step of a ride, as the details panel shows it. */
export type TimelineStep = { label: string; at: string; by?: string; note?: string };

export type FilterGroup = { key: string; label: string; kind: "checks" | "pills" };

export type WorkspaceData = {
  noun: string;
  /** The noun for exactly one, e.g. "job available" for "jobs available". */
  nounOne: string;
  priceLabel: string;
  items: WorkItem[];
  filters: FilterGroup[];
  favourites?: boolean;
  closestLabel: string;
  notice?: string;
  /** The admin's bookings: search by text, month, driver or fleet on the server, and load older ones. */
  server?: { nextCursor: string | null; search: string };
  empty: { title: string; text: string; href?: string; cta?: string };
  /** The drivers' jobs: reload the list this often (ms) while the page is open, and say when a new one appears. */
  refreshEvery?: number;
  /** Drivers: whether they're taking jobs now. New-job emails go out only while it's on. */
  availability?: { on: boolean; emails: boolean };
};

export type DashboardConfig = {
  /**
   * `short` is the label on the phone bottom bar, where space is tight. With
   * more views than fit there, those marked `tab` get the bar; the rest go under More.
   */
  nav: { id: string; label: string; icon: IconName; short?: string; tab?: boolean }[];
  workspace: WorkspaceData;
  panels: Record<string, PanelData>;
  /** The view the dashboard opens on (its plain address). Unset: the first. */
  home?: string;
  /** The menu item that shows the workspace. Unset: the first. */
  workspaceView?: string;
};

/** How riders pay: the full fare upfront, or a deposit with the balance after the ride. */
export type PaymentSettings = { partialPaymentEnabled: boolean; depositPercent: number; paymentsConnected: boolean };
