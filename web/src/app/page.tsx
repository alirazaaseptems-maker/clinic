"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { CLINIC_NAME } from "@/lib/api";
import { HOME_FOR_ROLE, useAuth } from "@/lib/auth";

export default function Home() {
  const { user, loading } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (!loading && user) router.replace(HOME_FOR_ROLE[user.role]);
  }, [loading, user, router]);

  return (
    <div className="hero">
      <div className="brand" style={{ marginBottom: 28 }}>
        <span className="brand-mark" aria-hidden="true">+</span>
        {CLINIC_NAME}
      </div>
      <h1>Book your doctor in a minute</h1>
      <p>Pick a doctor, choose a free time, and you&apos;re booked. You get a reminder the day before and an hour before. Can&apos;t make it? Cancel or move it here, no phone call needed.</p>
      <div className="row" style={{ marginTop: 24 }}>
        <Link href="/register" className="btn btn-primary">Create an account</Link>
        <Link href="/login" className="btn">Sign in</Link>
      </div>
      <div className="feature-list">
        <div className="feature"><h3>Only free times</h3><p className="muted small">Taken slots never show, so nobody gets double booked.</p></div>
        <div className="feature"><h3>Waitlist</h3><p className="muted small">Fully booked? Join the waitlist and get the next slot that opens.</p></div>
        <div className="feature"><h3>Reminders</h3><p className="muted small">A message 24 hours and 1 hour before your visit.</p></div>
        <div className="feature"><h3>Staff sign in here too</h3><p className="muted small">Front desk, doctors and the owner use the same sign-in.</p></div>
      </div>
    </div>
  );
}
