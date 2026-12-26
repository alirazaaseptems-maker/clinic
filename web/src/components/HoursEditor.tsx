"use client";

import { useState } from "react";
import { api, type Doctor } from "@/lib/api";
import { dayLabel, time12, WEEKDAYS } from "@/lib/format";
import { Notice } from "./ui";

interface Session {
  weekday: number;
  startTime: string;
  endTime: string;
}

const ORDER = [1, 2, 3, 4, 5, 6, 0]; // Monday first

/** Weekly working sessions and visit length for one doctor. Give it key={doctor.id} so it resets when the doctor changes. */
export function HoursEditor({ doctor, onSaved }: { doctor: Doctor; onSaved?: (d: Doctor) => void }) {
  const [sessions, setSessions] = useState<Session[]>(doctor.hours);
  const [slotMinutes, setSlotMinutes] = useState(doctor.slotMinutes);
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [outside, setOutside] = useState<{ id: number; startAt: string; patientName: string; patientPhone: string }[]>([]);
  const [busy, setBusy] = useState(false);

  const update = (i: number, patch: Partial<Session>) => setSessions((s) => s.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const remove = (i: number) => setSessions((s) => s.filter((_, j) => j !== i));
  const add = (weekday: number) => setSessions((s) => [...s, { weekday, startTime: "09:00", endTime: "13:00" }]);
  const copyMonday = () => {
    const mon = sessions.filter((s) => s.weekday === 1);
    if (!mon.length) return;
    setSessions([...mon, ...[2, 3, 4, 5, 6].flatMap((d) => mon.map((m) => ({ ...m, weekday: d })))]);
  };

  async function save() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await api<{ doctor: Doctor; bookingsOutsideNewHours: typeof outside }>(`/doctors/${doctor.id}/hours`, {
        method: "PUT",
        body: { slotMinutes, hours: sessions },
      });
      setOutside(res.bookingsOutsideNewHours);
      setMsg({ kind: "success", text: "Hours saved. Patients now see the new times." });
      onSaved?.(res.doctor);
    } catch (e) {
      setMsg({ kind: "error", text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack">
      {msg && <Notice kind={msg.kind} onClose={() => setMsg(null)}>{msg.text}</Notice>}
      {outside.length > 0 && (
        <Notice kind="info">
          <strong>{outside.length} booked visit{outside.length > 1 ? "s are" : " is"} outside the new hours.</strong> They are still booked. Please call these patients to move them:
          <ul style={{ margin: "8px 0 0", paddingLeft: 18 }}>
            {outside.map((o) => (
              <li key={o.id}>{dayLabel(o.startAt)}, {time12(o.startAt)}: {o.patientName} ({o.patientPhone})</li>
            ))}
          </ul>
        </Notice>
      )}
      <div className="row">
        <div className="field" style={{ maxWidth: 220 }}>
          <label htmlFor="slot">Length of one visit</label>
          <select id="slot" value={slotMinutes} onChange={(e) => setSlotMinutes(Number(e.target.value))}>
            {[10, 15, 20, 30, 45, 60].map((m) => <option key={m} value={m}>{m} minutes</option>)}
          </select>
        </div>
        <button className="btn btn-sm" style={{ alignSelf: "flex-end" }} onClick={copyMonday} type="button">Copy Monday to Tue–Sat</button>
      </div>
      <div className="table-wrap">
        <table>
          <tbody>
            {ORDER.map((wd) => {
              const rows = sessions.map((s, i) => ({ s, i })).filter(({ s }) => s.weekday === wd);
              return (
                <tr key={wd}>
                  <th style={{ width: 130, background: "transparent", textTransform: "none", fontSize: "0.95rem", color: "var(--text)" }}>{WEEKDAYS[wd]}</th>
                  <td>
                    <div className="stack" style={{ gap: 8 }}>
                      {rows.length === 0 && <span className="muted small">Day off</span>}
                      {rows.map(({ s, i }) => (
                        <div key={i} className="row" style={{ gap: 8 }}>
                          <input aria-label={`${WEEKDAYS[wd]} start`} type="time" value={s.startTime} onChange={(e) => update(i, { startTime: e.target.value })} style={{ minHeight: 40, padding: "4px 8px", border: "1px solid #b9c3be", borderRadius: 8 }} />
                          <span className="muted">to</span>
                          <input aria-label={`${WEEKDAYS[wd]} end`} type="time" value={s.endTime} onChange={(e) => update(i, { endTime: e.target.value })} style={{ minHeight: 40, padding: "4px 8px", border: "1px solid #b9c3be", borderRadius: 8 }} />
                          <button className="btn btn-sm btn-ghost" onClick={() => remove(i)} type="button" aria-label={`Remove ${WEEKDAYS[wd]} session`}>Remove</button>
                        </div>
                      ))}
                    </div>
                  </td>
                  <td className="num" style={{ width: 150 }}>
                    <button className="btn btn-sm" onClick={() => add(wd)} type="button">{rows.length ? "Add session" : "Add hours"}</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div>
        <button className="btn btn-primary" onClick={save} disabled={busy}>{busy ? "Saving…" : "Save hours"}</button>
      </div>
    </div>
  );
}
