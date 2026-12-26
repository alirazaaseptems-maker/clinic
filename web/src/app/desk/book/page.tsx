"use client";

import { useEffect, useState } from "react";
import { DateStrip } from "@/components/DateStrip";
import { DoctorPicker } from "@/components/DoctorPicker";
import { Shell } from "@/components/Shell";
import { SlotGrid } from "@/components/SlotGrid";
import { Notice } from "@/components/ui";
import { api, type Appointment, type Doctor } from "@/lib/api";
import { longDay, time12, todayLocal } from "@/lib/format";

interface Found {
  id: number;
  name: string;
  phone: string;
}

export default function DeskBook() {
  const [source, setSource] = useState<"walk_in" | "phone">("walk_in");
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [found, setFound] = useState<Found[]>([]);
  const [patient, setPatient] = useState<Found | null>(null);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [doctorId, setDoctorId] = useState<number | null>(null);
  const [date, setDate] = useState(todayLocal());
  const [startAt, setStartAt] = useState<string | null>(null);
  const [slotCount, setSlotCount] = useState<number | null>(null);
  const [reason, setReason] = useState("");
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    api<Doctor[]>("/doctors").then(setDoctors).catch(() => {});
  }, []);

  const searching = !patient && phone.replace(/\D/g, "").length >= 4;
  useEffect(() => {
    if (!searching) return;
    const t = setTimeout(() => api<Found[]>(`/patients/search?q=${encodeURIComponent(phone)}`).then(setFound).catch(() => {}), 250);
    return () => clearTimeout(t);
  }, [phone, searching]);

  function reset() {
    setPhone("");
    setName("");
    setPatient(null);
    setStartAt(null);
    setReason("");
    setRefresh((n) => n + 1);
  }

  async function book() {
    if (!doctorId || !startAt) return;
    setBusy(true);
    setMsg(null);
    try {
      const appt = await api<Appointment>("/appointments/desk", {
        method: "POST",
        body: { doctorId, startAt, source, reason: reason || undefined, ...(patient ? { patientId: patient.id } : { phone, name }) },
      });
      setMsg({ kind: "success", text: `Booked ${appt.patient.name} with Dr ${appt.doctor.name}, ${longDay(appt.startAt)} at ${time12(appt.startAt)}. Ref #${appt.id}.` });
      reset();
    } catch (e) {
      setMsg({ kind: "error", text: (e as Error).message });
      setStartAt(null);
      setRefresh((n) => n + 1);
    } finally {
      setBusy(false);
    }
  }

  async function waitlist() {
    if (!doctorId) return;
    setBusy(true);
    setMsg(null);
    try {
      await api("/waitlist/desk", { method: "POST", body: { doctorId, date, ...(patient ? { patientId: patient.id } : { phone, name }) } });
      setMsg({ kind: "success", text: `Added to the waitlist for ${longDay(date)}. They'll get a message if a slot opens.` });
      reset();
    } catch (e) {
      setMsg({ kind: "error", text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  const patientReady = !!patient || (phone.replace(/\D/g, "").length >= 10 && name.trim().length >= 2);

  return (
    <Shell roles={["reception", "owner"]} title="Add a booking">
      <div className="stack">
        {msg && <Notice kind={msg.kind} onClose={() => setMsg(null)}>{msg.text}</Notice>}

        <div className="card stack">
          <div className="row">
            <div className="step-label" style={{ margin: 0 }}>Patient came in by</div>
            <div className="segmented" role="group" aria-label="Booking type">
              <button aria-pressed={source === "walk_in"} onClick={() => setSource("walk_in")}>Walk-in</button>
              <button aria-pressed={source === "phone"} onClick={() => setSource("phone")}>Phone call</button>
            </div>
          </div>
          {patient ? (
            <div className="row">
              <div>
                <div style={{ fontWeight: 700 }}>{patient.name}</div>
                <div className="muted small">{patient.phone}</div>
              </div>
              <button className="btn btn-sm" onClick={() => { setPatient(null); setPhone(""); }}>Change patient</button>
            </div>
          ) : (
            <div className="grid-2">
              <div className="field">
                <label htmlFor="phone">Phone number</label>
                <input id="phone" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Search or enter a new number" />
                {searching && found.length > 0 && (
                  <div className="stack" style={{ gap: 6 }}>
                    <span className="muted small">Existing patients:</span>
                    {found.map((f) => (
                      <button key={f.id} className="btn btn-sm" style={{ justifyContent: "flex-start" }} onClick={() => setPatient(f)}>
                        {f.name} · {f.phone}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="field">
                <label htmlFor="name">Name (new patient)</label>
                <input id="name" value={name} onChange={(e) => setName(e.target.value)} />
              </div>
            </div>
          )}
        </div>

        <section>
          <div className="step-label">Doctor</div>
          <DoctorPicker doctors={doctors} value={doctorId} onChange={(id) => { setDoctorId(id); setStartAt(null); setDate(todayLocal()); }} />
        </section>

        {doctorId && (
          <>
            <DateStrip doctorId={doctorId} value={date} refreshKey={refresh} onChange={(d) => { setDate(d); setStartAt(null); }} />
            <div className="card">
              <div className="step-label">Free times on {longDay(date)}</div>
              <SlotGrid doctorId={doctorId} date={date} value={startAt} onChange={setStartAt} refreshKey={refresh} onLoaded={(s) => setSlotCount(s.length)} />
              {slotCount === 0 && (
                <div className="row">
                  <span>No free times on this day.</span>
                  <button className="btn" disabled={!patientReady || busy} onClick={waitlist}>Add patient to the waitlist</button>
                </div>
              )}
            </div>
          </>
        )}

        {doctorId && startAt && (
          <div className="card stack">
            <div className="field">
              <label htmlFor="reason">Reason (optional)</label>
              <input id="reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={255} />
            </div>
            <div className="row">
              <button className="btn btn-primary" disabled={!patientReady || busy} onClick={book}>
                Book {time12(startAt)} on {longDay(startAt)}
              </button>
              {!patientReady && <span className="muted small">Add the patient&apos;s phone and name first.</span>}
            </div>
          </div>
        )}
      </div>
    </Shell>
  );
}
