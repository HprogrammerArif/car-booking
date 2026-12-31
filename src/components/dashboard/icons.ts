import {
  BarChart3, BriefcaseBusiness, Building2, CalendarDays, CarFront, Clock3, CreditCard, FileText, LayoutDashboard, ListChecks,
  Flag, Mail, Plane, Plus, ReceiptText, ScrollText, ShieldCheck, Type, UserRound, Users, Wallet, type LucideIcon,
} from "lucide-react";
import type { IconName } from "@/lib/dashboards/types";

/** Icons for dashboard nav items, shared by the desktop rail and the phone bottom bar. */
export const ICONS: Record<IconName, LucideIcon> = {
  car: CarFront, calendar: CalendarDays, card: CreditCard, receipt: ReceiptText, briefcase: BriefcaseBusiness, list: ListChecks,
  wallet: Wallet, file: FileText, clock: Clock3, users: Users, chart: BarChart3, shield: ShieldCheck, scroll: ScrollText, overview: LayoutDashboard,
  plus: Plus, mail: Mail, building: Building2, text: Type, plane: Plane, user: UserRound, flag: Flag,
};
