"use client";

import { useCallback, useEffect, useState } from "react";
import { api, type Appointment } from "@/lib/api";
import { SOURCE_LABEL, time12, todayLocal } from "@/lib/format";
import { Empty, Notice, StatusBadge } from "./ui";

/** One day's visits with check-in, seen, no-show and cancel actions. */
export function DayList({ date, doctorId, showDoctor, canCancel }: { date: string; doctorId?: number; showDoctor: boolean; canCancel: boolean }) {
  const [list, setList] = useState<Appointment[] | null>(null);
  const [showCancelled, setShowCancelled] = useState(false);
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [busy, setBusy] = useState<number | null>(null);

  const load = useCallback(() => {
    api<Appointment[]>(`/appointments/day?date=${date}${doctorId ? `&doctorId=${doctorId}` : ""}`)
      .then(setList)
      .catch((e) => setMsg({ kind: "error", text: e.message }));
  }, [date, doctorId]);

  useEffect(() => {
    load();
    const t = setInterval(load, 30_000);
    return () => clearInterval(t);
  }, [load]);

  async function setStatus(a: Appointment, status: string) {
    setBusy(a.id);
    try {
      await api(`/appointments/${a.id}/status`, { method: "PATCH", body: { status } });
      load();
    } catch (e) {
      setMsg({ kind: "error", text: (e as Error).message });
    } finally {
      setBusy(null);
    }
  }

  async function cancel(a: Appointment) {
    if (!window.confirm(`Cancel ${a.patient.name}'s visit at ${time12(a.startAt)}? They will get a message.`)) return;
    setBusy(a.id);
    try {
      const res = await api<{ slotOfferedToWaitlist: string | null }>(`/appointments/${a.id}/cancel`, { method: "PATCH" });
      setMsg({ kind: "success", text: res.slotOfferedToWaitlist ? `Cancelled. The slot was offered to ${res.slotOfferedToWaitlist} from the waitlist.` : "Cancelled. The slot is free again." });
      load();
    } catch (e) {
      setMsg({ kind: "error", text: (e as Error).message });
    } finally {
      setBusy(null);
    }
  }

  const isToday = date === todayLocal();
  const shown = (list ?? []).filter((a) => showCancelled || a.status !== "cancelled");
  const cancelledCount = (list ?? []).filter((a) => a.status === "cancelled").length;

  return (
    <div className="stack">
      {msg && <Notice kind={msg.kind} onClose={() => setMsg(null)}>{msg.text}</Notice>}
      {list === null ? (
        <p className="muted">Loading…</p>
      ) : shown.length === 0 ? (
        <Empty>No visits on this day{cancelledCount ? " (apart from cancelled ones)" : ""}.</Empty>
      ) : (
        <div className="table-wrap card" style={{ padding: 0 }}>
          <table>
            <thead>
              <tr>
                <th>Time</th>
                <th>Patient</th>
                {showDoctor && <th>Doctor</th>}
                <th>Booked by</th>
                <th>Status</th>
                <th className="num">Actions</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((a) => (
                <tr key={a.id} className={a.status === "cancelled" ? "dim" : ""}>
                  <td className="time-cell">{time12(a.startAt)}</td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{a.patient.name}</div>
                    <div className="muted small">{a.patient.phone}{a.reason ? ` · ${a.reason}` : ""}</div>
                  </td>
                  {showDoctor && <td>Dr {a.doctor.name}</td>}
                  <td><span className="tag">{SOURCE_LABEL[a.source]}</span></td>
                  <td><StatusBadge status={a.status} /></td>
                  <td>
                    <div className="actions">
                      {a.status === "booked" && (
                        <button className="btn btn-sm" disabled={busy === a.id} onClick={() => setStatus(a, "checked_in")}>Check in</button>
                      )}
                      {(a.status === "booked" || a.status === "checked_in") && isToday && (
                        <>
                          <button className="btn btn-sm" disabled={busy === a.id} onClick={() => setStatus(a, "completed")}>Seen</button>
                          <button className="btn btn-sm" disabled={busy === a.id} onClick={() => setStatus(a, "no_show")}>No-show</button>
                        </>
                      )}
                      {(a.status === "completed" || a.status === "no_show" || a.status === "checked_in") && (
                        <button className="btn btn-sm btn-ghost" disabled={busy === a.id} onClick={() => setStatus(a, "booked")}>Undo</button>
                      )}
                      {canCancel && a.status === "booked" && (
                        <button className="btn btn-sm btn-danger" disabled={busy === a.id} onClick={() => cancel(a)}>Cancel</button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {cancelledCount > 0 && (
        <button className="btn btn-ghost btn-sm" style={{ alignSelf: "flex-start" }} onClick={() => setShowCancelled((v) => !v)}>
          {showCancelled ? "Hide" : "Show"} {cancelledCount} cancelled
        </button>
      )}
    </div>
  );
}
