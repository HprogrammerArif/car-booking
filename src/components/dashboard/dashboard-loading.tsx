import type { Role } from "@/lib/auth/roles";
import { ACCOUNT_NAV, ADMIN_NAV, CUSTOMER_NAV, DRIVER_NAV, PROVIDER_NAV } from "@/lib/dashboards/load";
import { DashboardLoading } from "./dashboard-shell";

const NAV = { admin: ADMIN_NAV, provider: PROVIDER_NAV, driver: DRIVER_NAV, customer: CUSTOMER_NAV } satisfies Record<Role, unknown>;

/** A dashboard page's loading state for this role: its frame and menu, with `active` lit. */
export function LoadingFrame({ role, active = "" }: { role: Role; active?: string }) {
  return <DashboardLoading nav={[...NAV[role], ACCOUNT_NAV]} active={active} path={`/dashboard/${role}`} />;
}
