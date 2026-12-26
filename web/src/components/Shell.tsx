"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { CLINIC_NAME, type Role } from "@/lib/api";
import { useAuth, useRequireRole } from "@/lib/auth";

const NAV: Record<Role, { href: string; label: string }[]> = {
  patient: [
    { href: "/patient", label: "Book" },
    { href: "/patient/visits", label: "My visits" },
    { href: "/patient/messages", label: "Messages" },
  ],
  reception: [
    { href: "/desk", label: "Today" },
    { href: "/desk/book", label: "Add booking" },
    { href: "/desk/waitlist", label: "Waitlist" },
    { href: "/desk/hours", label: "Doctor hours" },
  ],
  doctor: [
    { href: "/doctor", label: "My day" },
    { href: "/doctor/hours", label: "My hours" },
  ],
  owner: [
    { href: "/owner", label: "Report" },
    { href: "/desk", label: "Today" },
    { href: "/desk/book", label: "Add booking" },
    { href: "/desk/waitlist", label: "Waitlist" },
    { href: "/desk/hours", label: "Doctor hours" },
    { href: "/owner/staff", label: "Staff" },
  ],
};

const ROLE_LABEL: Record<Role, string> = {
  patient: "Patient",
  reception: "Front desk",
  doctor: "Doctor",
  owner: "Owner",
};

export function Shell({ roles, title, children, actions }: { roles: Role[]; title: string; children: ReactNode; actions?: ReactNode }) {
  const { ready, user } = useRequireRole(roles);
  const { logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  if (!ready || !user) {
    return (
      <div className="center-page">
        <p className="muted">Loading…</p>
      </div>
    );
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar-inner">
          <Link href="/" className="brand">
            <span className="brand-mark" aria-hidden="true">+</span>
            {CLINIC_NAME}
          </Link>
          <nav className="nav" aria-label="Main">
            {NAV[user.role].map((item) => (
              <Link key={item.href} href={item.href} className={pathname === item.href ? "nav-link active" : "nav-link"}>
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="who">
            <span className="who-name">
              {user.role === "doctor" ? `Dr ${user.name}` : user.name}
              <small>{ROLE_LABEL[user.role]}</small>
            </span>
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => {
                logout();
                router.replace("/login");
              }}
            >
              Sign out
            </button>
          </div>
        </div>
      </header>
      <main className="main">
        <div className="page-head">
          <h1>{title}</h1>
          {actions}
        </div>
        {children}
      </main>
    </div>
  );
}
