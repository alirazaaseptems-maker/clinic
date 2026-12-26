"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { DateStrip } from "@/components/DateStrip";
import { DoctorPicker } from "@/components/DoctorPicker";
import { Shell } from "@/components/Shell";
import { SlotGrid } from "@/components/SlotGrid";
import { Empty, Notice } from "@/components/ui";
import { api, type Appointment, type Doctor, type Slot } from "@/lib/api";
import { longDay, time12, todayLocal } from "@/lib/format";

export default function BookPage() {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [doctorId, setDoctorId] = useState<number | null>(null);
  const [date, setDate] = useState(todayLocal());
  const [startAt, setStartAt] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [slotCount, setSlotCount] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [booked, setBooked] = useState<Appointment | null>(null);
  const [waitlisted, setWaitlisted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    api<Doctor[]>("/doctors").then(setDoctors).catch((e) => setError(e.message));
  }, []);

  const doctor = doctors.find((d) => d.id === doctorId) ?? null;

  function pickDoctor(id: number) {
    setDoctorId(id);
    setStartAt(null);
    setWaitlisted(false);
    setDate(todayLocal());
  }

  async function confirm() {
    if (!doctor || !startAt) return;
    setBusy(true);
    setError(null);
    try {
      const appt = await api<Appointment>("/appointments", { method: "POST", body: { doctorId: doctor.id, startAt, reason: reason || undefined } });
      setBooked(appt);
    } catch (e) {
      setError((e as Error).message);
      setStartAt(null);
      setRefresh((n) => n + 1);
    } finally {
      setBusy(false);
    }
  }

  async function joinWaitlist() {
    if (!doctor) return;
    setBusy(true);
    setError(null);
    try {
      await api("/waitlist", { method: "POST", body: { doctorId: doctor.id, date } });
      setWaitlisted(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (booked) {
    return (
      <Shell roles={["patient"]} title="You're booked">
        <div className="card stack" style={{ maxWidth: 560 }}>
          <Notice kind="success">Your visit is confirmed. We&apos;ve sent you a message too.</Notice>
          <div>
            <div className="step-label">Doctor</div>
            <div className="doctor-name">Dr {booked.doctor.name}</div>
            <div className="muted">{booked.doctor.specialty}{booked.doctor.room ? ` · ${booked.doctor.room}` : ""}</div>
          </div>
          <div>
            <div className="step-label">When</div>
            <div className="doctor-name">{longDay(booked.startAt)}, {time12(booked.startAt)}</div>
            <div className="muted">Reference #{booked.id}</div>
          </div>
          <p className="muted small" style={{ margin: 0 }}>You&apos;ll get a reminder 24 hours and 1 hour before. If you can&apos;t make it, please cancel so someone on the waitlist can have the slot.</p>
          <div className="row">
            <Link className="btn btn-primary" href="/patient/visits">See my visits</Link>
            <button className="btn" onClick={() => { setBooked(null); setStartAt(null); setReason(""); setRefresh((n) => n + 1); }}>Book another</button>
          </div>
        </div>
      </Shell>
    );
  }

  return (
    <Shell roles={["patient"]} title="Book a visit">
      <div className="stack">
        {error && <Notice kind="error" onClose={() => setError(null)}>{error}</Notice>}

        <section>
          <div className="step-label">1. Choose a doctor</div>
          {doctors.length ? <DoctorPicker doctors={doctors} value={doctorId} onChange={pickDoctor} /> : <Empty>No doctors are taking bookings yet.</Empty>}
        </section>

        {doctor && (
          <section>
            <div className="step-label">2. Choose a day</div>
            <DateStrip doctorId={doctor.id} value={date} refreshKey={refresh} onChange={(d) => { setDate(d); setStartAt(null); setWaitlisted(false); }} />
          </section>
        )}

        {doctor && (
          <section className="card">
            <div className="step-label">3. Choose a time on {longDay(date)}</div>
            <SlotGrid doctorId={doctor.id} date={date} value={startAt} onChange={setStartAt} refreshKey={refresh} onLoaded={(s: Slot[]) => setSlotCount(s.length)} />
            {slotCount === 0 && (
              <div className="stack">
                <p style={{ margin: 0 }}>No free times left with Dr {doctor.name} on this day.</p>
                {waitlisted ? (
                  <Notice kind="success">You&apos;re on the waitlist. If a slot opens, we&apos;ll message you and hold it for you for 30 minutes.</Notice>
                ) : (
                  <div className="row">
                    <button className="btn btn-primary" onClick={joinWaitlist} disabled={busy}>Join the waitlist for this day</button>
                    <span className="muted small">We&apos;ll offer you the first slot that opens.</span>
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {doctor && startAt && (
          <section className="card stack" aria-live="polite">
            <div className="step-label">4. Confirm</div>
            <div>
              <div className="doctor-name">Dr {doctor.name}, {longDay(startAt)} at {time12(startAt)}</div>
              <div className="muted small">{doctor.slotMinutes} minute visit{doctor.room ? ` · ${doctor.room}` : ""}{doctor.feePkr ? ` · Fee Rs ${doctor.feePkr.toLocaleString("en-PK")}` : ""}</div>
            </div>
            <div className="field">
              <label htmlFor="reason">Reason for visit (optional)</label>
              <input id="reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={255} placeholder="e.g. fever for 3 days" />
            </div>
            <div className="row">
              <button className="btn btn-primary" onClick={confirm} disabled={busy}>{busy ? "Booking…" : "Confirm booking"}</button>
              <button className="btn btn-ghost" onClick={() => setStartAt(null)}>Change time</button>
            </div>
          </section>
        )}
      </div>
    </Shell>
  );
}
