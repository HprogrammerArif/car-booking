import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft, Building2, CarFront, Check, FileText, Mail, Phone, UserRound, X } from "lucide-react";
import { api, ApiError } from "@/lib/api/server";
import type {
  AdminCustomerDetail, AdminDriverDetail, AdminProviderDetail, AdminVehicleDetail, Booking, OnboardingDocument, Page, Vehicle,
} from "@/lib/api/types";
import { requireRole } from "@/lib/auth/session";
import type { SessionUser } from "@/lib/auth/roles";
import { absoluteMediaUrl, getFleet } from "@/lib/catalog";
import { ACCOUNT_NAV, ADMIN_NAV } from "@/lib/dashboards/load";
import {
  accountAction, address, adminHref, adminRideRow, carName, classPhotos, coverOf, decisionActions, driverBlocker, fleetBlocker, fleetDocs, plural, ROLE_DOCS, selfieOf, suspendOrRestore,
} from "@/lib/dashboards/rows";
import type { DashboardSection, RowAction } from "@/lib/dashboards/types";
import { BOOKING_STATUS, day, money, VEHICLE_STATUS, VERIFICATION, when } from "@/lib/format";
import { DOCUMENTS, type DocumentType } from "@/lib/onboarding/files";
import { viewerTimeZone } from "@/lib/time-zone";
import { cn } from "@/lib/utils";
import { formatPhone } from "@/lib/phone";
import { DashboardSubpage } from "./dashboard-shell";
import { StatusPill } from "./panel-view";
import { RideActions } from "./ride-actions";
import { SectionView } from "./section-list";
import { VehiclePhoto } from "./vehicle-photo";

/**
 * Full pages for one driver, fleet, vehicle or rider, for admins: who they are,
 * their papers (shown inline), what's still missing, the people and cars around
 * them, their rides, and what the admin can do.
 */

type Fact = [label: string, value: string | null | undefined];
const RIDES = 10;

/** Reads one record, or shows the 404 page when it doesn't exist. */
async function load<T>(path: string): Promise<T> {
  try {
    return await api<T>(path);
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 400)) notFound();
    throw error;
  }
}

/** The first page of the record's rides, as a list that can search and load more. */
async function ridesSection(filter: Record<string, string>, title = "Rides"): Promise<DashboardSection> {
  const [page, classes, tz] = await Promise.all([
    api<Page<Booking>>("/admin/bookings", { query: { ...filter, limit: RIDES } }).catch(() => null),
    getFleet(),
    viewerTimeZone(),
  ]);
  const photos = classPhotos(classes);
  return {
    title,
    rows: (page?.items ?? []).map((b) => adminRideRow(b, tz, photos)),
    empty: page ? "No rides yet." : "Couldn't load the rides. Try again in a moment.",
    list: page ? { source: "admin.bookings", nextCursor: page.nextCursor, fixed: filter, search: "Search by reference or place" } : undefined,
  };
}

const today = () => new Date().toISOString().slice(0, 10);
const expired = (iso: string | null | undefined) => !!iso && iso.slice(0, 10) <= today();
const docLabel = (t: DocumentType) => { const l = DOCUMENTS[t]?.label ?? "document"; return l[0].toUpperCase() + l.slice(1); };
const isImage = (doc: OnboardingDocument) => /\.(jpe?g|png|webp|gif|heic|avif)$/i.test(doc.storageKey);

// ── Pages ──

export async function DriverRecordPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await connection();
  const user = await requireRole("admin", adminHref.driver(id));
  const d = await load<AdminDriverDetail>(`/admin/drivers/${encodeURIComponent(id)}`);
  const [rides, tz] = await Promise.all([ridesSection({ driverId: d.id }), viewerTimeZone()]);
  const pending = d.verificationStatus === "PENDING";
  const actions: RowAction[] = [
    ...(pending ? decisionActions("drivers", d.id, driverBlocker(d)) : suspendOrRestore("drivers", d.id, d.verificationStatus === "SUSPENDED")),
    accountAction(d.user.id, d.user.status === "SUSPENDED"),
  ];
  const cars = d.assignments ?? [];
  const fleets = d.providers ?? [];
  const licenseLapsed = expired(d.licenseExpiresAt);

  return (
    <RecordFrame user={user} back="people" backLabel="Drivers & fleets">
      <Header
        picture={selfieOf(d.documents)} round icon={UserRound}
        eyebrow="Driver" title={d.user.name} status={VERIFICATION[d.verificationStatus]}
        lines={[d.user.email, formatPhone(d.user.phone)]}
        note={d.verificationNote ? `Note: ${d.verificationNote}` : undefined}
        warn={d.user.status === "SUSPENDED" ? "Account suspended: signed out everywhere and can't sign in." : undefined}
        facts={[
          ["License", d.licenseNumber ? `${d.licenseNumber} (${d.licenseState})` : "Not added"],
          ["License expires", d.licenseExpiresAt ? `${day(d.licenseExpiresAt)}${licenseLapsed ? " (expired)" : ""}` : "—"],
          ["Fleets", String(fleets.length)],
          ["Cars", String(cars.length)],
        ]}
        actions={actions}
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start">
        <div className="space-y-5">
          <Documents docs={d.documents} required={ROLE_DOCS.driver} />
          <SectionView section={rides} />
        </div>
        <div className="space-y-5">
          <Checklist
            items={[
              ...detailChecks([["Date of birth", d.dateOfBirth], ["License number", d.licenseNumber], ["License state", d.licenseState], ["License expiry", d.licenseExpiresAt]]),
              ...docChecks(d.documents, ROLE_DOCS.driver),
              { label: "License still valid", ok: !!d.licenseExpiresAt && !licenseLapsed },
            ]}
          />
          <Card title="Details">
            <Facts facts={[
              ["Date of birth", d.dateOfBirth && day(d.dateOfBirth)],
              ["Address", address(d)],
              ["Emergency contact", [d.emergencyContactName, formatPhone(d.emergencyContactPhone)].filter(Boolean).join(", ")],
              ["Joined", d.user.createdAt && when(d.user.createdAt, tz)],
            ]} />
          </Card>
          <Card title="Fleets">
            <LinkList
              empty="Not with a fleet."
              items={fleets.map((f) => ({ href: adminHref.fleet(f.provider.id), title: f.provider.displayName, icon: Building2 }))}
            />
          </Card>
          <Card title="Cars they drive">
            <LinkList
              empty="No car assigned."
              items={cars.map((a) => ({ href: adminHref.vehicle(a.vehicle.id), title: carName(a.vehicle), meta: a.vehicle.licensePlate, picture: coverOf(a.vehicle) }))}
            />
          </Card>
        </div>
      </div>
    </RecordFrame>
  );
}

export async function FleetRecordPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await connection();
  const user = await requireRole("admin", adminHref.fleet(id));
  const p = await load<AdminProviderDetail>(`/admin/providers/${encodeURIComponent(id)}`);
  const [rides, cars, classes] = await Promise.all([
    ridesSection({ providerId: p.id }),
    api<Page<Vehicle>>("/admin/vehicles", { query: { providerId: p.id, limit: 100 } }).then((r) => r.items).catch(() => [] as Vehicle[]),
    getFleet(),
  ]);
  const photos = classPhotos(classes);
  const carPic = (v: Vehicle) => coverOf(v) ?? photos.get(v.categoryId)?.src;
  const drivers = p.drivers ?? [];
  const pending = p.verificationStatus === "PENDING";
  const actions: RowAction[] = p.isPlatform ? [] : pending
    ? decisionActions("providers", p.id, fleetBlocker(p))
    : suspendOrRestore("providers", p.id, p.verificationStatus === "SUSPENDED");

  return (
    <RecordFrame user={user} back="people" backLabel="Drivers & fleets">
      <Header
        picture={cars.map(carPic).find(Boolean)} icon={Building2}
        eyebrow={p.isPlatform ? "Platform fleet: keeps the full fare" : "Fleet"} title={p.displayName} status={VERIFICATION[p.verificationStatus]}
        lines={[p.legalName && p.legalName !== p.displayName ? p.legalName : undefined, formatPhone(p.phone)]}
        note={p.verificationNote ? `Note: ${p.verificationNote}` : undefined}
        facts={[
          ["Vehicles", String(p._count.vehicles)],
          ["Drivers", String(p._count.drivers)],
          ["EIN", p.ein ?? "Not added"],
          ["City", p.city ?? "—"],
        ]}
        actions={actions}
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start">
        <div className="space-y-5">
          {!p.isPlatform && <Documents docs={p.documents} required={fleetDocs(p)} />}
          <Card title={`Vehicles (${cars.length})`}>
            <LinkList
              empty="No vehicles yet."
              items={cars.map((v) => ({ href: adminHref.vehicle(v.id), title: carName(v), meta: `${v.licensePlate} · ${v.category?.name ?? v.categoryId}`, status: VEHICLE_STATUS[v.status], picture: carPic(v) }))}
            />
          </Card>
          <SectionView section={rides} />
        </div>
        <div className="space-y-5">
          {!p.isPlatform && (
            <Checklist
              items={[
                ...detailChecks([["Legal name", p.legalName], ["EIN", p.ein], ["Street address", p.addressLine], ["City", p.city], ["State", p.state], ["ZIP code", p.postalCode],
                  ...(p.tcpPermitRequired ? [["TCP permit number", p.tcpPermitNumber] as [string, string | null | undefined]] : [])]),
                ...docChecks(p.documents, fleetDocs(p)),
              ]}
            />
          )}
          <Card title="Company">
            <Facts facts={[["Legal name", p.legalName], ["EIN", p.ein], ["Address", address(p)], ["Phone", formatPhone(p.phone) ?? null], ["TCP permit", p.tcpPermitNumber ?? (p.tcpPermitRequired ? "Not added" : null)]]} />
          </Card>
          <Card title="Owners">
            <PeopleList
              empty="No owners on file."
              people={p.owners.map((o) => ({ name: o.user.name, meta: o.user.status === "SUSPENDED" ? "Account suspended" : o.role.toLowerCase(), email: o.user.email, phone: o.user.phone }))}
            />
          </Card>
          <Card title={`Drivers (${drivers.length})`}>
            <LinkList
              empty="No drivers yet."
              items={drivers.map(({ driver }) => ({ href: adminHref.driver(driver.id), title: driver.user.name, meta: driver.user.email, status: VERIFICATION[driver.verificationStatus], icon: UserRound }))}
            />
          </Card>
        </div>
      </div>
    </RecordFrame>
  );
}

export async function VehicleRecordPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await connection();
  const user = await requireRole("admin", adminHref.vehicle(id));
  const v = await load<AdminVehicleDetail>(`/admin/vehicles/${encodeURIComponent(id)}`);
  const [rides, classes] = await Promise.all([ridesSection({ vehicleId: v.id }), getFleet()]);
  const own = (v.photos ?? []).map((ph) => absoluteMediaUrl(ph.url)).filter((u): u is string => !!u);
  const classPhoto = classPhotos(classes).get(v.categoryId)?.src;
  const reviewable = v.status === "PENDING_VERIFICATION" || v.status === "DRAFT";
  const actions: RowAction[] = [
    ...(reviewable ? decisionActions("vehicles", v.id) : suspendOrRestore("vehicles", v.id, v.status === "SUSPENDED")),
    ...(own.length ? [{ label: "Remove photos", tone: "danger" as const, confirm: `Remove all ${plural(own.length, "photo")} of this car?`, op: { kind: "vehicle.clearPhotos" as const, id: v.id } }] : []),
  ];
  const regLapsed = expired(v.registrationExpiresAt);
  const insLapsed = expired(v.insuranceExpiresAt);

  return (
    <RecordFrame user={user} back="vehicles" backLabel="Vehicles">
      <Header
        picture={own[0] ?? classPhoto} pictureNote={own.length ? undefined : "Class photo"} icon={CarFront} wide
        eyebrow={v.provider ? <Link href={adminHref.fleet(v.provider.id)} className="hover:underline">{v.provider.displayName}</Link> : "Vehicle"}
        title={carName(v)} status={VEHICLE_STATUS[v.status]}
        lines={[`${v.color} · ${v.category?.name ?? v.categoryId}`]}
        note={v.statusNote ? `Note: ${v.statusNote}` : undefined}
        plate={v.licensePlate}
        facts={[
          ["Seats", String(v.passengerCapacity)],
          ["Bags", String(v.luggageCapacity)],
          ["Registration to", `${day(v.registrationExpiresAt)}${regLapsed ? " (expired)" : ""}`],
          ["Insurance to", `${day(v.insuranceExpiresAt)}${insLapsed ? " (expired)" : ""}`],
        ]}
        actions={actions}
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start">
        <div className="space-y-5">
          <Card title={`Photos (${own.length} of 6)`}>
            {own.length ? (
              <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {own.map((src, i) => (
                  <li key={src}>
                    <a href={src} target="_blank" rel="noreferrer" className="relative block aspect-[4/3] overflow-hidden rounded-xl bg-muted outline-none ring-offset-2 focus-visible:ring-2 focus-visible:ring-ring">
                      <VehiclePhoto src={src} alt={`${carName(v)}, photo ${i + 1}`} sizes="(min-width: 640px) 14rem, 50vw" />
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">The fleet hasn&apos;t added photos yet. Riders see the {v.category?.name ?? "class"} class photo.</p>
            )}
          </Card>
          <SectionView section={rides} />
        </div>
        <div className="space-y-5">
          <Checklist
            items={[
              { label: "Registration still valid", ok: !regLapsed },
              { label: "Insurance still valid", ok: !insLapsed },
              { label: "At least one photo", ok: own.length > 0, optional: true },
              { label: "A driver assigned", ok: v.drivers.length > 0, optional: true },
            ]}
          />
          <Card title="Registration and insurance">
            <Facts facts={[
              ["Plate", `${v.licensePlate} (${v.registrationState})`],
              ["VIN", v.vin],
              ["Registration expires", day(v.registrationExpiresAt)],
              ["Insurer", v.insuranceProvider],
              ["Policy", v.insurancePolicyNumber],
              ["Insurance expires", day(v.insuranceExpiresAt)],
            ]} />
          </Card>
          <Card title="Drivers">
            <LinkList
              empty="No driver assigned."
              items={v.drivers.map((d) => ({ href: adminHref.driver(d.id), title: d.user.name, meta: d.user.email, icon: UserRound }))}
            />
          </Card>
        </div>
      </div>
    </RecordFrame>
  );
}

export async function RiderRecordPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await connection();
  const user = await requireRole("admin", adminHref.rider(id));
  const c = await load<AdminCustomerDetail>(`/admin/customers/${encodeURIComponent(id)}`);
  const [rides, tz] = await Promise.all([ridesSection({ customerId: c.id }), viewerTimeZone()]);
  const count = (s: (keyof typeof BOOKING_STATUS)[]) => s.reduce((n, k) => n + (c.rides[k] ?? 0), 0);
  const total = Object.values(c.rides).reduce((n, v) => n + (v ?? 0), 0);

  return (
    <RecordFrame user={user} back="riders" backLabel="Riders">
      <Header
        round icon={UserRound}
        eyebrow="Rider" title={c.name} status={c.status === "SUSPENDED" ? "Suspended" : "Active"}
        lines={[c.email, formatPhone(c.phone)]}
        warn={c.deletedAt ? `Deleted their account ${when(c.deletedAt, tz)}.` : c.status === "SUSPENDED" ? "Account suspended: signed out everywhere and can't book." : undefined}
        facts={[
          ["Rides", String(total)],
          ["Completed", String(count(["COMPLETED", "PAYMENT_PENDING", "PAID"]))],
          ["Cancelled", String(count(["CANCELLED"]))],
          ["Paid", money(c.paidCents)],
        ]}
        actions={c.deletedAt ? [] : [accountAction(c.id, c.status === "SUSPENDED")]}
      />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start">
        <SectionView section={rides} />
        <Card title="Account">
          <Facts facts={[["Email", c.email], ["Phone", formatPhone(c.phone) ?? null], ["Joined", when(c.createdAt, tz)], ["Disputed rides", String(count(["DISPUTED"]))]]} />
        </Card>
      </div>
    </RecordFrame>
  );
}

// ── Layout ──

function RecordFrame({ user, back, backLabel, children }: { user: SessionUser; back: string; backLabel: string; children: React.ReactNode }) {
  const nav = [...ADMIN_NAV, ACCOUNT_NAV];
  return (
    <DashboardSubpage user={user} nav={nav} active={back}>
      <Link href={`${user.path}?view=${back}`} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft aria-hidden className="size-4" /> Back to {backLabel.toLowerCase()}
      </Link>
      {children}
    </DashboardSubpage>
  );
}

function Header({ picture, pictureNote, round, wide, icon: Icon, eyebrow, title, status, lines, note, warn, plate, facts, actions }: {
  picture?: string; pictureNote?: string; round?: boolean; wide?: boolean; icon: typeof UserRound;
  eyebrow: React.ReactNode; title: string; status: string; lines: (string | null | undefined)[];
  note?: string; warn?: string; plate?: string; facts: Fact[]; actions: RowAction[];
}) {
  return (
    <section className={cn("overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/5", wide && "lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]")}>
      {wide && (
        <figure className="relative aspect-[16/10] bg-muted lg:aspect-auto lg:min-h-[18rem]">
          {picture
            ? <VehiclePhoto src={picture} alt={title} sizes="(min-width: 1024px) 32rem, 100vw" eager />
            : <div className="grid h-full place-items-center"><Icon aria-hidden className="size-12 text-muted-foreground" /></div>}
          {picture && pictureNote && <figcaption className="absolute bottom-3 left-3 rounded-full bg-background/90 px-2.5 py-1 text-[11px] font-medium shadow-sm backdrop-blur">{pictureNote}</figcaption>}
        </figure>
      )}
      <div className="flex flex-col gap-5 p-5 md:p-6">
        <div className="flex items-start gap-4">
          {!wide && (
            <span className={cn("relative grid size-20 shrink-0 place-items-center overflow-hidden bg-muted md:size-24", round ? "rounded-full" : "rounded-2xl")}>
              {picture ? <VehiclePhoto src={picture} alt="" sizes="96px" eager /> : <Icon aria-hidden className="size-8 text-muted-foreground" />}
            </span>
          )}
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <span>{eyebrow}</span>
              <StatusPill label={status} />
            </div>
            <h1 className="text-2xl font-semibold leading-tight tracking-tight md:text-[1.75rem]">{title}</h1>
            {lines.filter(Boolean).map((l) => <p key={l} className="text-sm text-muted-foreground [overflow-wrap:anywhere]">{l}</p>)}
            {plate && <span className="inline-block rounded-md border border-foreground/15 px-1.5 py-0.5 text-xs font-semibold tracking-wider">{plate}</span>}
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-foreground/[0.06] ring-1 ring-foreground/[0.06] sm:grid-cols-4">
          {facts.map(([k, v]) => (
            <div key={k} className="bg-card px-3.5 py-3">
              <dt className="text-xs text-muted-foreground">{k}</dt>
              <dd className="mt-0.5 truncate text-[15px] font-semibold tabular-nums">{v || "—"}</dd>
            </div>
          ))}
        </dl>

        {(note || warn) && (
          <div className="space-y-2 text-sm">
            {warn && <p className="rounded-xl border border-destructive/20 bg-destructive/5 px-3.5 py-2.5">{warn}</p>}
            {note && <p className="rounded-xl bg-muted/60 px-3.5 py-2.5">{note}</p>}
          </div>
        )}

        {actions.length > 0 && (
          <div className="mt-auto border-t pt-4">
            <RideActions actions={actions} back="" />
          </div>
        )}
      </div>
    </section>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl bg-card p-5 ring-1 ring-foreground/5 md:p-6">
      <h2 className="mb-4 text-[15px] font-semibold tracking-tight">{title}</h2>
      {children}
    </section>
  );
}

function Facts({ facts }: { facts: Fact[] }) {
  const shown = facts.filter(([, v]) => v);
  if (!shown.length) return <p className="text-sm text-muted-foreground">Nothing filled in yet.</p>;
  return (
    <dl className="divide-y divide-foreground/[0.06] text-sm">
      {shown.map(([k, v]) => (
        <div key={k} className="grid grid-cols-[8.5rem_1fr] gap-3 py-2.5 first:pt-0 last:pb-0">
          <dt className="text-muted-foreground">{k}</dt>
          <dd className="min-w-0 break-words font-medium">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The papers someone uploaded: images inline, PDFs as tiles, each opening the file in a new tab. */
function Documents({ docs = [], required }: { docs?: OnboardingDocument[]; required: DocumentType[] }) {
  const missing = required.filter((t) => !docs.some((d) => d.type === t));
  return (
    <Card title="Documents">
      {docs.length === 0 && <p className="text-sm text-muted-foreground">Nothing uploaded yet.</p>}
      {docs.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {docs.map((doc) => {
            const href = `/api/documents/${doc.id}`;
            const label = docLabel(doc.type);
            const lapsed = expired(doc.expiresAt);
            return (
              <li key={doc.id} className="min-w-0">
                <a href={href} target="_blank" rel="noreferrer" className="group block rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <span className="relative block aspect-[4/3] overflow-hidden rounded-xl bg-muted ring-1 ring-foreground/5">
                    {isImage(doc)
                      ? <VehiclePhoto src={href} alt={label} sizes="14rem" className="transition-transform duration-300 group-hover:scale-[1.03]" />
                      : <span className="grid h-full place-items-center"><FileText aria-hidden className="size-8 text-muted-foreground" /></span>}
                  </span>
                  <span className="mt-1.5 block truncate text-sm font-medium group-hover:underline">{label}</span>
                  <span className={cn("block text-xs", lapsed ? "font-medium text-destructive" : "text-muted-foreground")}>
                    {doc.expiresAt ? `${lapsed ? "Expired" : "Expires"} ${day(doc.expiresAt)}` : `Uploaded ${day(doc.createdAt)}`}
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      )}
      {missing.length > 0 && <p className="mt-4 text-sm text-destructive">Not uploaded: {missing.map((t) => DOCUMENTS[t].label).join(", ")}.</p>}
    </Card>
  );
}

type Check = { label: string; ok: boolean; optional?: boolean };
const detailChecks = (details: Fact[]): Check[] => details.map(([label, v]) => ({ label, ok: !!v }));
const docChecks = (docs: OnboardingDocument[] = [], required: DocumentType[]): Check[] =>
  required.map((t) => {
    const doc = docs.find((d) => d.type === t);
    return { label: docLabel(t), ok: !!doc && !expired(doc.expiresAt) };
  });

/** What approval needs, ticked off: the API refuses to approve while a required item is missing. */
function Checklist({ items }: { items: Check[] }) {
  const done = items.filter((i) => i.ok || i.optional).length;
  return (
    <Card title={`Checklist (${done} of ${items.length})`}>
      <ul className="space-y-2 text-sm">
        {items.map((i) => (
          <li key={i.label} className="flex items-center gap-2.5">
            <span className={cn("grid size-5 shrink-0 place-items-center rounded-full", i.ok ? "bg-primary/20 text-brand-ink" : i.optional ? "bg-muted text-muted-foreground" : "bg-destructive/10 text-destructive")}>
              {i.ok ? <Check aria-hidden className="size-3" /> : <X aria-hidden className="size-3" />}
            </span>
            <span className={cn(!i.ok && !i.optional && "font-medium")}>{i.label}</span>
            <span className="sr-only">{i.ok ? "done" : i.optional ? "optional, not done" : "missing"}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function LinkList({ items, empty }: {
  items: { href: string; title: string; meta?: string; status?: string; picture?: string; icon?: typeof UserRound }[];
  empty: string;
}) {
  if (!items.length) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="-my-1 divide-y divide-foreground/[0.06]">
      {items.map((i) => {
        const Icon = i.icon ?? CarFront;
        return (
          <li key={i.href}>
            <Link href={i.href} className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2.5 outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50">
              <span className={cn("relative grid size-10 shrink-0 place-items-center overflow-hidden bg-muted", i.icon ? "rounded-full" : "rounded-lg")}>
                {i.picture ? <VehiclePhoto src={i.picture} alt="" sizes="40px" /> : <Icon aria-hidden className="size-4 text-muted-foreground" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{i.title}</span>
                {i.meta && <span className="block truncate text-xs text-muted-foreground">{i.meta}</span>}
              </span>
              {i.status && <StatusPill label={i.status} />}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function PeopleList({ people, empty }: { people: { name: string; meta: string; email: string; phone: string | null }[]; empty: string }) {
  if (!people.length) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="divide-y divide-foreground/[0.06]">
      {people.map((p) => (
        <li key={p.email} className="py-2.5 first:pt-0 last:pb-0">
          <p className="text-sm font-medium">{p.name} <span className="font-normal text-muted-foreground">· {p.meta}</span></p>
          <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs">
            <a href={`mailto:${p.email}`} className="inline-flex items-center gap-1 text-brand-ink hover:underline"><Mail aria-hidden className="size-3.5" />{p.email}</a>
            {p.phone && <a href={`tel:${p.phone.replace(/[^\d+]/g, "")}`} className="inline-flex items-center gap-1 text-brand-ink hover:underline"><Phone aria-hidden className="size-3.5" />{formatPhone(p.phone)}</a>}
          </p>
        </li>
      ))}
    </ul>
  );
}
