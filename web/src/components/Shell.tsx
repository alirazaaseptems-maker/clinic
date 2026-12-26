"use client";

import { t, tx } from "@/lib/lang";
import { BarChart3, CalendarClock, CalendarPlus, ChevronsLeft, ChevronsRight, ClipboardList, Clock3, Home, Hourglass, MessageSquare, Stethoscope, User as UserIcon, Users, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import type { Notification, Role } from "@/lib/api";
import { HOME_FOR_ROLE, useRequireRole } from "@/lib/auth";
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

const RAIL_KEY = "clinic.rail";
function savedRail(): boolean {
  try {
    const saved = window.localStorage.getItem(RAIL_KEY);
    return saved ? saved === "small" : window.innerWidth < 1280;
  } catch {
    return false;
  }
}

/** The frame around every signed-in page. Patients get a light top bar; staff get the dark side rail. */
export function Shell({ roles, title, children, actions }: { roles: Role[]; title: string; children: ReactNode; actions?: ReactNode }) {
  const { ready, user } = useRequireRole(roles);
  const pathname = usePathname();
  const isPatient = user?.role === "patient";
  const { data: messages } = useLive<Notification[]>(ready && isPatient ? "/notifications/mine" : null, 30);
  const unread = pathname === "/patient/messages" ? 0 : (messages ?? []).filter((n) => !n.read).length;

  // Folded or open, as this person left it on this computer.
  const [folded, setFolded] = useState<boolean | null>(null);
  const small = folded ?? (typeof window !== "undefined" && savedRail());
  const fold = () => {
    setFolded(!small);
    try {
      window.localStorage.setItem(RAIL_KEY, small ? "open" : "small");
    } catch {
      // fine: it lasts until the page changes
    }
  };

  if (!ready || !user) {
    return <div className="center-page"><div style={{ width: 280 }}><Loading rows={2} /></div></div>;
  }

  const home = HOME_FOR_ROLE[user.role];
  const items = NAV[user.role];
  // Five fit across a phone. The rest stay reachable from the overview or the account page.
  const phoneItems = items.slice(0, 5);
  const link = (i: Item, short = false) => (
    <Link key={i.href} href={i.href} aria-current={pathname === i.href ? "page" : undefined} data-tip={!isPatient && !short ? i.label : undefined}>
      {(short || !isPatient) && <i.icon size={short ? 23 : 20} aria-hidden />}
      <span className="nav-label">{tx(short ? (i.short ?? i.label) : i.label)}</span>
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
            <Brand href={home} />
            <nav className="topnav" aria-label={t("Main")}>{items.map((i) => link(i))}</nav>
          </div>
        </header>
        {page}
        {bottom}
      </div>
    );
  }
  return (
    <div className={`staff-app ${small ? "folded" : ""}`}>
      <aside className="rail">
        <Brand onInk href={home} />
        <nav aria-label={t("Main")}>{items.map((i) => link(i))}</nav>
        <div className="rail-foot">
          <Link href="/account" className="rail-me" aria-current={pathname === "/account" ? "page" : undefined} data-tip="My account">
            <span className="initials" aria-hidden>{user.name.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase()}</span>
            <span className="nav-label"><strong>{user.role === "doctor" ? `Dr ${user.name}` : user.name}</strong><span>{ROLE_LABEL[user.role]}, my account</span></span>
          </Link>
          <button type="button" className="rail-fold" aria-expanded={!small} aria-label={small ? "Open the sidebar" : "Fold the sidebar"} data-tip="Open the sidebar" onClick={fold}>
            {small ? <ChevronsRight size={20} aria-hidden /> : <ChevronsLeft size={20} aria-hidden />}
            <span className="nav-label">Fold sidebar</span>
          </button>
        </div>
      </aside>
      <div className="staff-page">
        <header className="staff-top">
          <Brand onInk href={home} />
          <Link href="/account" aria-label="My account"><UserIcon size={22} aria-hidden /></Link>
        </header>
        {page}
      </div>
      {bottom}
    </div>
  );
}
