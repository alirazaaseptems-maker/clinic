"use client";

import { Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { api, type Appointment, type Doctor, type TimeOff } from "@/lib/api";
import { dayLabel, longDay, time12, todayLocal } from "@/lib/format";
import { useLive } from "@/lib/hooks";
import { DateField } from "./DateField";
import { DelayButton } from "./DelayButton";
import { HoursEditor } from "./HoursEditor";
import { Dialog, Notice, useToast } from "./ui";

function TimeOffDialog({ doctor, onClose, onSaved }: { doctor: Doctor; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [from, setFrom] = useState(todayLocal());
  const [to, setTo] = useState(todayLocal());
  const [reason, setReason] = useState("");
  const [affected, setAffected] = useState<Appointment[] | null>(null);
  const [tell, setTell] = useState(true);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const body = { fromDate: from, toDate: to, reason: reason.trim() || undefined };
    try {
      if (affected === null) {
        // First look at who is booked on those days. Nothing changes yet.
        const r = await api<{ affected: Appointment[] }>(`/doctors/${doctor.id}/time-off`, { method: "POST", body: { ...body, dryRun: true } });
        if (r.affected.length) {
          setAffected(r.affected);
          setBusy(false);
          return;
        }
      }
      const r = await api<{ cancelled: number }>(`/doctors/${doctor.id}/time-off`, { method: "POST", body: { ...body, cancelBookings: tell } });
      toast.ok(r.cancelled ? `Days off saved. ${r.cancelled} ${r.cancelled === 1 ? "visit" : "visits"} cancelled and patients told.` : "Days off saved");
      onSaved();
      onClose();
    } catch (err) {
      toast.fail(err);
      setBusy(false);
    }
  }

  return (
    <Dialog title={`Days off for Dr ${doctor.name}`} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <div className="two">
          <div className="field"><label htmlFor="off-from">First day off</label><DateField id="off-from" min={todayLocal()} value={from} onChange={(d) => { setFrom(d); if (to < d) setTo(d); setAffected(null); }} /></div>
          <div className="field"><label htmlFor="off-to">Last day off</label><DateField id="off-to" min={from} value={to} onChange={(d) => { setTo(d); setAffected(null); }} /></div>
        </div>
        <div className="field"><label htmlFor="off-why">Reason</label><input id="off-why" maxLength={120} placeholder="Optional, only staff see it" value={reason} onChange={(e) => setReason(e.target.value)} /></div>
        {affected && (
          <>
            <Notice kind="warn">
              <strong>{affected.length} {affected.length === 1 ? "patient is" : "patients are"} booked on {from === to ? "that day" : "those days"}:</strong>
              <ul style={{ marginTop: 6, maxHeight: 160, overflowY: "auto" }}>{affected.map((a) => <li key={a.id}>{dayLabel(a.startAt)}, {time12(a.startAt)}: {a.patient.name}, {a.patient.phone}</li>)}</ul>
            </Notice>
            <label className="check"><input type="checkbox" checked={tell} onChange={(e) => setTell(e.target.checked)} /><span><strong>Cancel these visits and message the patients</strong><br /><span className="muted">Leave this off if you&apos;ll call them yourself.</span></span></label>
          </>
        )}
        <div className="dialog-foot">
          <button type="button" className="btn" onClick={onClose}>Close</button>
          <button className={`btn ${affected && tell ? "btn-danger" : "btn-primary"}`} disabled={busy}>{affected ? (tell ? `Save and cancel ${affected.length} ${affected.length === 1 ? "visit" : "visits"}` : "Save days off") : "Save days off"}</button>
        </div>
      </form>
    </Dialog>
  );
}

/** Everything about when a doctor is in: running late today, days off, weekly hours. */
export function ScheduleEditor({ doctor, onChanged }: { doctor: Doctor; onChanged: () => void }) {
  const toast = useToast();
  const off = useLive<TimeOff[]>(`/doctors/${doctor.id}/time-off`, 0);
  const [adding, setAdding] = useState(false);
  async function remove(t: TimeOff) {
    try {
      await api(`/doctors/${doctor.id}/time-off/${t.id}`, { method: "DELETE" });
      toast.ok("Removed. Patients can book these days again.");
    } catch (e) {
      toast.fail(e);
    }
    off.reload();
  }
  return (
    <div className="split schedule">
      <section className="card stack">
        <div><h2>Weekly hours</h2><p className="muted">Patients can only book inside these hours. A day can have more than one session.</p></div>
        <HoursEditor key={doctor.id} doctor={doctor} onSaved={onChanged} />
      </section>
      <div className="stack">
      <section className="card between">
        <div>
          <h2>Today</h2>
          <p className="muted">{doctor.delayMinutes ? `Running about ${doctor.delayMinutes} minutes late. Patients can see this.` : "On time. If that changes, tell waiting patients in one tap."}</p>
        </div>
        <DelayButton doctorId={doctor.id} name={doctor.name} minutes={doctor.delayMinutes} onSaved={onChanged} />
      </section>
      <section className="card stack">
        <div className="between">
          <h2>Days off</h2>
          <button className="btn btn-sm" onClick={() => setAdding(true)}><Plus size={18} aria-hidden />Add days off</button>
        </div>
        {(off.data ?? []).length === 0 ? <p className="muted">None planned.</p> : (
          <div className="list">
            {off.data!.map((t) => (
              <div key={t.id} className="list-row">
                <div className="grow"><span className="strong">{t.fromDate === t.toDate ? longDay(t.fromDate) : `${longDay(t.fromDate)} to ${longDay(t.toDate)}`}</span>{t.reason && <div className="muted">{t.reason}</div>}</div>
                <button className="btn btn-sm btn-plain" onClick={() => remove(t)}>Remove</button>
              </div>
            ))}
          </div>
        )}
      </section>
      </div>
      {adding && <TimeOffDialog doctor={doctor} onClose={() => setAdding(false)} onSaved={off.reload} />}
    </div>
  );
}
