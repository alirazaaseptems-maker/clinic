"use client";

import { Plus, X } from "lucide-react";
import { useState } from "react";
import { api, type Doctor } from "@/lib/api";
import { dayLabel, time12, WEEKDAYS } from "@/lib/format";
import { Notice, useToast } from "./ui";

interface Session { weekday: number; startTime: string; endTime: string }
interface Outside { id: number; startAt: string; patientName: string; patientPhone: string }

const ORDER = [1, 2, 3, 4, 5, 6, 0]; // Monday first

/** Weekly working hours and visit length. Give it key={doctor.id} so it resets when the doctor changes. */
export function HoursEditor({ doctor, onSaved }: { doctor: Doctor; onSaved?: (d: Doctor) => void }) {
  const toast = useToast();
  const [sessions, setSessions] = useState<Session[]>(doctor.hours);
  const [slotMinutes, setSlotMinutes] = useState(doctor.slotMinutes);
  const [outside, setOutside] = useState<Outside[]>([]);
  const [changed, setChanged] = useState(false);
  const [busy, setBusy] = useState(false);

  const edit = (next: Session[]) => { setSessions(next); setChanged(true); };
  const add = (weekday: number) => {
    const last = sessions.filter((s) => s.weekday === weekday).map((s) => s.endTime).sort().pop();
    edit([...sessions, { weekday, startTime: last ? (last < "17:00" ? "17:00" : last) : "09:00", endTime: last ? (last < "20:00" ? "20:00" : "23:00") : "13:00" }]);
  };
  const copyMonday = () => {
    const mon = sessions.filter((s) => s.weekday === 1);
    edit([...sessions.filter((s) => s.weekday === 0), ...[1, 2, 3, 4, 5, 6].flatMap((d) => mon.map((m) => ({ ...m, weekday: d })))]);
  };

  async function save() {
    setBusy(true);
    try {
      const res = await api<{ doctor: Doctor; bookingsOutsideNewHours: Outside[] }>(`/doctors/${doctor.id}/hours`, { method: "PUT", body: { slotMinutes, hours: sessions } });
      setOutside(res.bookingsOutsideNewHours);
      setChanged(false);
      toast.ok("Hours saved. Patients see the new times now.");
      onSaved?.(res.doctor);
    } catch (e) {
      toast.fail(e);
    }
    setBusy(false);
  }

  return (
    <div className="stack">
      {outside.length > 0 && (
        <Notice kind="warn">
          <strong>{outside.length === 1 ? "1 booked visit is" : `${outside.length} booked visits are`} outside the new hours.</strong> They&apos;re still booked, so please call to move them:
          <ul style={{ marginTop: 6 }}>{outside.map((o) => <li key={o.id}>{dayLabel(o.startAt)}, {time12(o.startAt)}: {o.patientName}, <a href={`tel:${o.patientPhone}`}>{o.patientPhone}</a></li>)}</ul>
        </Notice>
      )}
      <div className="between">
        <div className="row">
          <label htmlFor="slot" className="field-label">One visit takes</label>
          <select id="slot" className="input" style={{ minHeight: 44 }} value={slotMinutes} onChange={(e) => { setSlotMinutes(Number(e.target.value)); setChanged(true); }}>
            {[...new Set([10, 15, 20, 30, 45, 60, doctor.slotMinutes])].sort((a, b) => a - b).map((m) => <option key={m} value={m}>{m} minutes</option>)}
          </select>
        </div>
        {sessions.some((s) => s.weekday === 1) && <button className="btn btn-sm btn-plain" onClick={copyMonday} type="button">Use Monday&apos;s hours until Saturday</button>}
      </div>
      <div className="hours">
        {ORDER.map((wd) => {
          const rows = sessions.map((s, i) => ({ s, i })).filter(({ s }) => s.weekday === wd);
          return (
            <div key={wd} className="hours-day">
              <span className="strong">{WEEKDAYS[wd]}</span>
              <div className="stack-sm grow">
                {rows.length === 0 && <span className="muted" style={{ paddingTop: 9 }}>Day off</span>}
                {rows.map(({ s, i }) => (
                  <div key={i} className="session">
                    <input className="input" aria-label={`${WEEKDAYS[wd]} from`} type="time" value={s.startTime} onChange={(e) => edit(sessions.map((x, j) => (j === i ? { ...x, startTime: e.target.value } : x)))} />
                    <span className="muted">to</span>
                    <input className="input" aria-label={`${WEEKDAYS[wd]} to`} type="time" value={s.endTime} onChange={(e) => edit(sessions.map((x, j) => (j === i ? { ...x, endTime: e.target.value } : x)))} />
                    <button className="btn btn-icon btn-plain" onClick={() => edit(sessions.filter((_, j) => j !== i))} type="button" aria-label={`Remove ${WEEKDAYS[wd]} ${s.startTime} to ${s.endTime}`}><X size={18} aria-hidden /></button>
                  </div>
                ))}
              </div>
              <button className="btn btn-sm btn-plain" onClick={() => add(wd)} type="button"><Plus size={17} aria-hidden />{rows.length ? "Session" : "Hours"}<span className="sr-only"> on {WEEKDAYS[wd]}</span></button>
            </div>
          );
        })}
      </div>
      <div className="row">
        <button className="btn btn-primary" onClick={save} disabled={busy || !changed}>{busy ? "Saving…" : "Save hours"}</button>
        {changed && <span className="muted">Not saved yet</span>}
      </div>
    </div>
  );
}
