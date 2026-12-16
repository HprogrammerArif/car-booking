import type { VehicleCategoryId } from "@/types";
import type { RevenueRange } from "./revenue";

/** What each dashboard shows, built on the server from the API for the signed-in user. */
export type IconName =
  | "car" | "calendar" | "card" | "receipt" | "briefcase" | "list" | "wallet" | "file" | "clock" | "users" | "chart" | "shield" | "scroll" | "overview" | "plus" | "mail" | "building" | "text";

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
  | { kind: "vehicle.clearPhotos"; id: string };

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
  /** A small photo shown before the title, e.g. a car's cover photo. */
  image?: string;
  /** "round" for a person's photo; square (rounded corners) otherwise. */
  imageShape?: "round";
  /** Everything about the row, shown in a side panel when the row is clicked. */
  details?: RowDetails;
};

/** A row's details panel: the groups of facts, plus photos (the first one large) and files to open. */
export type RowDetails = WorkDetails & { photos?: string[]; links?: { label: string; href: string }[] };
export type DashboardSection = { title: string; rows: DashboardRow[]; empty?: string };
/** `id` lets a chart replace the figure when its range changes (e.g. "fares"). */
export type DashboardStat = { k: string; v: string; id?: string };
export type DashboardChart = {
  title: string; caption: string; prefix?: string;
  /** `label` is shown on hover; `tick` (default `label`) under the bar, "" for none; `note` under the hovered value. */
  bars: { label: string; value: number; tick?: string; note?: string }[];
  /** Set for the admin's fares chart: it can switch between week, month, year and all time. */
  range?: RevenueRange;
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

/** Forms a panel can show. */
export type PanelForm =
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
  | { type: "payments"; settings: PaymentSettings }
  | { type: "trust-facts"; facts: string[]; defaults: string[]; usingDefaults: boolean };

/** A vehicle class's fare settings, in cents. */
export type PricingCategory = {
  id: string; name: string; active: boolean; baseFareCents: number; minimumFareCents: number; perKmBandCents: number[];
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
  stats: DashboardStat[];
  chart?: DashboardChart;
  forms?: PanelForm[];
  sections: DashboardSection[];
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
};

export type FilterGroup = { key: string; label: string; kind: "checks" | "pills" };

export type WorkspaceData = {
  noun: string;
  priceLabel: string;
  items: WorkItem[];
  filters: FilterGroup[];
  favourites?: boolean;
  closestLabel: string;
  notice?: string;
  empty: { title: string; text: string; href?: string; cta?: string };
};

export type DashboardConfig = {
  /**
   * `short` is the label on the phone bottom bar, where space is tight. With
   * more views than fit there, those marked `tab` get the bar; the rest go under More.
   */
  nav: { id: string; label: string; icon: IconName; short?: string; tab?: boolean }[];
  workspace: WorkspaceData;
  panels: Record<string, PanelData>;
};

/** How riders pay: the full fare upfront, or a deposit with the balance after the ride. */
export type PaymentSettings = { partialPaymentEnabled: boolean; depositPercent: number; paymentsConnected: boolean };
