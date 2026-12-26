"use client";

import { t, tx } from "@/lib/lang";
import { BarChart3, CalendarClock, CalendarPlus, ClipboardList, Clock3, Home, Hourglass, MessageSquare, Stethoscope, User as UserIcon, Users, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import type { Notification, Role } from "@/lib/api";
import { useRequireRole } from "@/lib/auth";
import { useLive } from "@/lib/hooks";
import { Brand } from "./Brand";
import { Loading } from "./ui";

type Item = { href: string; label: string; short?: string; icon: LucideIcon };

const DESK: Item[] = [
  { href: "/desk", label: "Today's queue", short: "Queue", icon: ClipboardList },
  { href: "/desk/book", label: "New booking", short: "Book", icon: CalendarPlus },
  { href: "/desk/patients", label: "Patients", icon: Users },
  { href: "/desk/waitlist", label: "Waitlist", icon: Hourglass },
  { href: "/desk/hours", label: "Doctor schedules", short: "Schedules", icon: CalendarClock },
];

const NAV: Record<Role, Item[]> = {
  patient: [
    { href: "/patient", label: "Home", icon: Home },
    { href: "/patient/book", label: "Book", icon: CalendarPlus },
    { href: "/patient/visits", label: "My visits", short: "Visits", icon: ClipboardList },
    { href: "/patient/messages", label: "Messages", icon: MessageSquare },
    { href: "/account", label: "Account", icon: UserIcon },
  ],
  reception: DESK,
  doctor: [
    { href: "/doctor", label: "Today", icon: Stethoscope },
    { href: "/doctor/patients", label: "Patient history", short: "Patients", icon: Users },
    { href: "/doctor/numbers", label: "My numbers", short: "Numbers", icon: BarChart3 },
    { href: "/doctor/hours", label: "My schedule", short: "Schedule", icon: Clock3 },
  ],
  owner: [{ href: "/owner", label: "Overview", icon: BarChart3 }, ...DESK, { href: "/owner/staff", label: "Team", icon: Stethoscope }],
};

const ROLE_LABEL: Record<Role, string> = { patient: "Patient", reception: "Front desk", doctor: "Doctor", owner: "Owner" };

/** The frame around every signed-in page. Patients get a light top bar; staff get the dark side rail. */
export function Shell({ roles, title, children, actions }: { roles: Role[]; title: string; children: ReactNode; actions?: ReactNode }) {
  const { ready, user } = useRequireRole(roles);
  const pathname = usePathname();
  const isPatient = user?.role === "patient";
  const { data: messages } = useLive<Notification[]>(ready && isPatient ? "/notifications/mine" : null, 30);
  const unread = pathname === "/patient/messages" ? 0 : (messages ?? []).filter((n) => !n.read).length;

  if (!ready || !user) {
    return <div className="center-page"><div style={{ width: 280 }}><Loading rows={2} /></div></div>;
  }

  const items = NAV[user.role];
  // Five fit across a phone. The rest stay reachable from the overview or the account page.
  const phoneItems = items.slice(0, 5);
  const link = (i: Item, short = false) => (
    <Link key={i.href} href={i.href} aria-current={pathname === i.href ? "page" : undefined}>
      {(short || !isPatient) && <i.icon size={short ? 23 : 20} aria-hidden />}
      {tx(short ? (i.short ?? i.label) : i.label)}
      {i.href === "/patient/messages" && unread > 0 && <span className="dot" aria-label={t("{n} new", { n: unread })}>{unread}</span>}
    </Link>
  );
  const page = (
    <main className="main">
      <div className="page-head">
        <h1>{title}</h1>
        {actions}
      </div>
      {children}
    </main>
  );
  const bottom = <nav className="bottom-nav" aria-label={t("Main")}>{phoneItems.map((i) => link(i, true))}</nav>;

  if (isPatient) {
    return (
      <div className="patient-app">
        <header className="topbar">
          <div className="topbar-inner">
            <Brand />
            <nav className="topnav" aria-label={t("Main")}>{items.map((i) => link(i))}</nav>
          </div>
        </header>
        {page}
        {bottom}
      </div>
    );
  }
  return (
    <div className="staff-app">
      <aside className="rail">
        <Brand onInk />
        <nav aria-label={t("Main")}>{items.map((i) => link(i))}</nav>
        <div className="rail-foot">
          <Link href="/account" className="rail-me">
            <strong>{user.role === "doctor" ? `Dr ${user.name}` : user.name}</strong>
            <span>{ROLE_LABEL[user.role]}, my account</span>
          </Link>
        </div>
      </aside>
      <div>
        <header className="staff-top">
          <Brand onInk />
          <Link href="/account" aria-label="My account"><UserIcon size={22} aria-hidden /></Link>
        </header>
        {page}
      </div>
      {bottom}
    </div>
  );
}
