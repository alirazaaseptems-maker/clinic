"use client";

import { Plus, Search, UserPlus } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { DateStrip } from "./DateStrip";
import { DoctorPicker } from "./DoctorPicker";
import { NewPatientDialog, type FoundPatient } from "./NewPatientDialog";
import { AddFamilyDialog } from "./PersonFields";
import { SlotGrid } from "./SlotGrid";
import { Notice, Segmented, Slip, useToast } from "./ui";
import { api, type Appointment, type Doctor, type Slot } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { longDay, rs, time12, todayLocal } from "@/lib/format";
import { useLive } from "@/lib/hooks";


/**
 * The front desk's booking: patient, doctor, time. Used on its own page and
 * inside a pop-up, so nobody has to leave the queue to add someone.
 */
export function BookingForm({ start, onBooked, onClose }: { start?: FoundPatient; onBooked?: () => void; /** inside a pop-up */ onClose?: () => void }) {
  const { user } = useAuth();
  const toast = useToast();
  const today = todayLocal();
  const doctors = useLive<Doctor[]>(user ? "/doctors" : null, 60);
  const [source, setSource] = useState<"walk_in" | "phone">("walk_in");
  const [q, setQ] = useState("");
  const [found, setFound] = useState<{ q: string; list: FoundPatient[] }>({ q: "", list: [] });
  const [patient, setPatient] = useState<FoundPatient | null>(start ?? null);
  const [memberId, setMemberId] = useState<number | null>(null);
  const [creating, setCreating] = useState(false);
  const [doctorId, setDoctorId] = useState<number | null>(null);
  const [date, setDate] = useState<string | null>(today);
  const [startAt, setStartAt] = useState<string | null>(null);
  const [extra, setExtra] = useState(false);
  const [count, setCount] = useState<{ key: string; n: number } | null>(null);
  const [firstFree, setFirstFree] = useState<Record<number, string | null>>({});
  const [reason, setReason] = useState("");
  const [done, setDone] = useState<Appointment | null>(null);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);

  const walkIn = source === "walk_in";
  const doctor = doctors.data?.find((d) => d.id === doctorId) ?? null;
  const member = patient?.family.find((m) => m.id === memberId) ?? null;
  const dayKey = `${doctorId}|${date}`;
  const full = count?.key === dayKey && count.n === 0;
  const ready = !!patient;

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return;
    const t = setTimeout(() => api<FoundPatient[]>(`/patients/search?q=${encodeURIComponent(term)}`).then((list) => setFound({ q: term, list })).catch(() => {}), 200);
    return () => clearTimeout(t);
  }, [q]);

  // For a walk-in, show each doctor's next free time straight on their card.
  const ids = (doctors.data ?? []).map((d) => d.id).join(",");
  useEffect(() => {
    if (!walkIn || !ids) return;
    Promise.all(ids.split(",").map(async (id) => [id, (await api<Slot[]>(`/doctors/${id}/desk-slots?date=${today}`))[0]?.startAt ?? null]))
      .then((pairs) => setFirstFree(Object.fromEntries(pairs)))
      .catch(() => {});
  }, [walkIn, ids, today, refresh]);

  function clearPatient() {
    setPatient(null); setMemberId(null); setQ("");
  }
  function pickDoctor(id: number) {
    setDoctorId(id);
    setExtra(false);
    setDate(walkIn ? today : null);
    setStartAt(walkIn ? (firstFree[id] ?? null) : null);
  }
  function reset() {
    setDone(null); clearPatient(); setDoctorId(null); setStartAt(null); setExtra(false); setReason(""); setDate(today); setRefresh((n) => n + 1);
  }
  const who = () => ({ patientId: patient!.id, ...(memberId ? { familyMemberId: memberId } : {}) });
  const digits = q.replace(/[^\d+]/g, "");

  async function book() {
    setBusy(true);
    try {
      setDone(await api<Appointment>("/appointments/desk", { method: "POST", body: { doctorId, startAt: startAt ?? `${today} 00:00`, source, reason: reason.trim() || undefined, checkIn: walkIn && date === today, extra: extra || undefined, ...who() } }));
      onBooked?.();
      if (!onClose) window.scrollTo(0, 0);
    } catch (e) {
      toast.fail(e);
      setStartAt(null);
      setRefresh((n) => n + 1);
    }
    setBusy(false);
  }
  async function waitlist() {
    setBusy(true);
    try {
      await api("/waitlist/desk", { method: "POST", body: { doctorId, date, note: reason.trim() || undefined, ...who() } });
      toast.ok(`Added to the waitlist for ${longDay(date!)}`);
      onBooked?.();
      reset();
    } catch (e) {
      toast.fail(e);
    }
    setBusy(false);
  }

  if (done) {
    const inQueue = done.status === "checked_in";
    return (
        <div className="stack">
          <h2 className="done-head">{inQueue ? "Checked in" : "Booked"}</h2>
          <section className="turn">
            <Slip no={done.tokenNo} />
            <div className="stack-sm">
              <p className="turn-head">{done.patient.name}</p>
              <p>Dr {done.doctor.name}{done.doctor.room ? `, ${done.doctor.room}` : ""}</p>
              <p>{longDay(done.startAt)} at {time12(done.startAt)}</p>
              <p className="muted">{inQueue ? "They're in the queue. Tell them their token number." : "They get a message with these details."}</p>
            </div>
          </section>
          <div className="row">
            <button className="btn btn-primary" onClick={reset}>Add another patient</button>
            {onClose ? <button type="button" className="btn" onClick={onClose}>Done</button> : <Link className="btn" href="/desk">Back to the queue</Link>}
          </div>
        </div>
    );
  }

  const results = q.trim().length >= 2 && found.q ? found.list : [];
  return (
    <>
      <div className="book">
        <div className="stack-lg">
          <Segmented label="How they reached us" value={source} onChange={(v) => { setSource(v); setDoctorId(null); setStartAt(null); setExtra(false); }} options={[{ value: "walk_in", label: "Here at the clinic" }, { value: "phone", label: "On the phone" }]} />
          <section className="step">
            <h2>Patient</h2>
            {patient ? (
              <div className="card stack">
                <div className="between">
                  <div><div className="strong">{patient.name}</div><div className="muted">{patient.phone}</div></div>
                  <button type="button" className="btn btn-sm" onClick={clearPatient}>Change</button>
                </div>
                <div className="chips">
                  <button type="button" className="chip" aria-pressed={!memberId} onClick={() => setMemberId(null)}>{patient.name}</button>
                  {patient.family.map((m) => <button key={m.id} type="button" className="chip" aria-pressed={memberId === m.id} onClick={() => setMemberId(m.id)}>{m.name}, {m.relation.toLowerCase()}</button>)}
                  <button type="button" className="btn btn-plain" onClick={() => setAdding(true)}><Plus size={18} aria-hidden />Family member</button>
                </div>
              </div>
            ) : (
              <div className="stack-sm">
                <div className="row" style={{ flexWrap: "nowrap" }}>
                <div className="search grow">
                  <Search size={18} aria-hidden />
                  <input type="search" aria-label="Search by phone or name" placeholder="Phone or name" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
                </div>
                <button type="button" className="btn" style={{ minHeight: 48 }} onClick={() => setCreating(true)}><UserPlus size={19} aria-hidden />New patient</button>
                </div>
                {results.length > 0 && (
                  <div className="card list" style={{ padding: 0, overflow: "hidden" }}>
                    {results.slice(0, 6).map((f) => <button key={f.id} type="button" className="person" onClick={() => { setPatient(f); setMemberId(null); }}><span className="strong">{f.name}</span><span className="muted">{f.phone}</span></button>)}
                  </div>
                )}
                {found.q && q.trim().length >= 2 && results.length === 0 && <p className="muted">No patient matches &quot;{q.trim()}&quot;. Add them as a new patient.</p>}
              </div>
            )}
          </section>
          <section className="step">
            <h2>Doctor</h2>
            <DoctorPicker doctors={doctors.data ?? []} value={doctorId} onChange={pickDoctor} note={walkIn ? (d) => (firstFree[d.id] ? <strong className="num" style={{ color: "var(--ok)" }}>Next free {time12(firstFree[d.id]!)}</strong> : firstFree[d.id] === null ? "No free times left today" : "Checking times…") : undefined} />
          </section>
          {doctor && !walkIn && (
            <section className="step"><h2>Day</h2><DateStrip key={doctor.id} doctorId={doctor.id} value={date} refreshKey={refresh} onChange={(d) => { setDate(d); setStartAt(null); }} /></section>
          )}
          {doctor && date && (
            <section className="step">
              <h2>{walkIn ? "Time today" : `Time on ${longDay(date)}`}</h2>
              <SlotGrid desk doctorId={doctor.id} date={date} value={startAt} onChange={(s) => { setStartAt(s); setExtra(false); }} refreshKey={refresh} onLoaded={(s) => setCount({ key: dayKey, n: s.length })} />
              {full && (
                <div className="card stack">
                  <p><strong>No free times {date === today ? "left today" : "on this day"}.</strong>{doctor.workingDays.length ? "" : " This doctor has no working hours set."}</p>
                  <div className="row">
                    {date === today && <button type="button" className="chip" aria-pressed={extra} onClick={() => setExtra((v) => !v)}>Add after the last patient</button>}
                    <button type="button" className="btn" disabled={!ready || busy} onClick={waitlist}>Add to the waitlist</button>
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
        <section className="summary card stack" aria-label="Booking">
          <h2>Booking</h2>
          <dl className="facts">
            <dt>Patient</dt><dd>{member?.name ?? patient?.name ?? <span className="muted">Not chosen</span>}</dd>
            <dt>Doctor</dt><dd>{doctor ? `Dr ${doctor.name}` : <span className="muted">Not chosen</span>}</dd>
            <dt>Time</dt><dd>{extra ? "After the last patient today" : startAt ? `${startAt.slice(0, 10) === today ? "Today" : longDay(startAt)}, ${time12(startAt)}` : <span className="muted">Not chosen</span>}</dd>
            {doctor?.feePkr ? <><dt>Fee</dt><dd>{rs(doctor.feePkr)}</dd></> : null}
          </dl>
          <div className="field"><label htmlFor="reason">Reason for the visit</label><input id="reason" maxLength={255} placeholder="Optional" value={reason} onChange={(e) => setReason(e.target.value)} /></div>
          {!ready && doctorId && <Notice>Choose the patient, or add a new one.</Notice>}
          <button className="btn btn-primary btn-lg btn-block" disabled={!ready || !doctorId || (!startAt && !extra) || busy} onClick={book}>{busy ? "Saving…" : walkIn ? "Book and check in" : "Book"}</button>
        </section>
      </div>
      {adding && patient && <AddFamilyDialog patientId={patient.id} onClose={() => setAdding(false)} onAdded={(m) => { setPatient({ ...patient, family: [...patient.family, m] }); setMemberId(m.id); }} />}
      {creating && <NewPatientDialog start={digits.length >= 4 ? { phone: digits } : { name: q.trim() }} onClose={() => setCreating(false)} onSaved={(p) => { setPatient(p); setMemberId(null); }} />}
    </>
  );
}
