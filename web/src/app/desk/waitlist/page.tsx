"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Shell } from "@/components/Shell";
import { Empty, Notice, StatusBadge } from "@/components/ui";
import { api, type Doctor, type Slot, type WaitlistEntry } from "@/lib/api";
import { addDays, dayLabel, longDay, minutesLeft, time12, todayLocal } from "@/lib/format";

export default function DeskWaitlist() {
  const [date, setDate] = useState(todayLocal());
  const [list, setList] = useState<WaitlistEntry[] | null>(null);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [freeByDoctor, setFreeByDoctor] = useState<Record<number, Slot[]>>({});
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api<WaitlistEntry[]>(`/waitlist?date=${date}`)
      .then(async (l) => {
        const ids = [...new Set(l.map((e) => e.doctor.id))];
        const pairs = await Promise.all(ids.map(async (id) => [id, await api<Slot[]>(`/doctors/${id}/slots?date=${date}`)] as const));
        setList(l);
        setFreeByDoctor(Object.fromEntries(pairs));
      })
      .catch((e) => setMsg({ kind: "error", text: (e as Error).message }));
  }, [date]);

  useEffect(() => {
    api<Doctor[]>("/doctors").then(setDoctors).catch(() => {});
  }, []);
  useEffect(() => {
    load();
    const t = setInterval(load, 30_000);
    return () => clearInterval(t);
  }, [load]);

  async function run(fn: () => Promise<unknown>, ok: string) {
    setBusy(true);
    setMsg(null);
    try {
      await fn();
      setMsg({ kind: "success", text: ok });
    } catch (e) {
      setMsg({ kind: "error", text: (e as Error).message });
    } finally {
      setBusy(false);
      load();
    }
  }

  return (
    <Shell roles={["reception", "owner"]} title="Waitlist" actions={<Link href="/desk/book" className="btn">Add a patient to the waitlist</Link>}>
      <div className="stack">
        <p className="muted" style={{ margin: 0 }}>When a visit is cancelled or moved, the slot goes to the first person waiting for that doctor and day. It&apos;s held for them for 30 minutes, then moves on.</p>
        <div className="row">
          <button className="btn btn-sm" onClick={() => setDate(addDays(date, -1))}>Previous day</button>
          <input type="date" aria-label="Date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} style={{ minHeight: 36, padding: "4px 8px", border: "1px solid #b9c3be", borderRadius: 8 }} />
          <button className="btn btn-sm" onClick={() => setDate(addDays(date, 1))}>Next day</button>
          <strong>{longDay(date)}</strong>
        </div>
        {msg && <Notice kind={msg.kind} onClose={() => setMsg(null)}>{msg.text}</Notice>}
        {list === null ? (
          <p className="muted">Loading…</p>
        ) : list.length === 0 ? (
          <Empty>Nobody is waiting for this day.</Empty>
        ) : (
          doctors
            .filter((d) => list.some((e) => e.doctor.id === d.id))
            .map((d) => {
              const entries = list.filter((e) => e.doctor.id === d.id);
              const free = freeByDoctor[d.id] ?? [];
              return (
                <div key={d.id} className="card">
                  <div className="card-head">
                    <h2>Dr {d.name}</h2>
                    <span className="muted small">{free.length} free slot{free.length === 1 ? "" : "s"} now</span>
                  </div>
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr><th>#</th><th>Patient</th><th>Joined</th><th>Status</th><th className="num">Actions</th></tr>
                      </thead>
                      <tbody>
                        {entries.map((e, i) => (
                          <tr key={e.id}>
                            <td>{i + 1}</td>
                            <td>
                              <div style={{ fontWeight: 600 }}>{e.patient.name}</div>
                              <div className="muted small">{e.patient.phone}{e.note ? ` · ${e.note}` : ""}</div>
                            </td>
                            <td className="small">{dayLabel(e.joinedAt)}, {time12(e.joinedAt)}</td>
                            <td>
                              <StatusBadge status={e.status} />
                              {e.status === "offered" && e.offeredStartAt && (
                                <div className="muted small">{time12(e.offeredStartAt)}, {minutesLeft(e.offerExpiresAt!)} min left</div>
                              )}
                            </td>
                            <td>
                              <div className="actions">
                                {e.status === "waiting" && free.length > 0 && (
                                  <select
                                    aria-label={`Offer a slot to ${e.patient.name}`}
                                    defaultValue=""
                                    disabled={busy}
                                    onChange={(ev) => ev.target.value && run(() => api(`/waitlist/${e.id}/offer`, { method: "POST", body: { startAt: ev.target.value } }), `Offered to ${e.patient.name}.`)}
                                    style={{ minHeight: 36, padding: "4px 8px", border: "1px solid #b9c3be", borderRadius: 8 }}
                                  >
                                    <option value="">Offer a slot…</option>
                                    {free.map((s) => <option key={s.startAt} value={s.startAt}>{time12(s.startAt)}</option>)}
                                  </select>
                                )}
                                {e.status === "offered" && (
                                  <button className="btn btn-sm" disabled={busy} onClick={() => run(() => api(`/waitlist/${e.id}/accept`, { method: "POST" }), `Booked ${e.patient.name}.`)}>Book it for them</button>
                                )}
                                <button className="btn btn-sm btn-ghost" disabled={busy} onClick={() => run(() => api(`/waitlist/${e.id}`, { method: "DELETE" }), `${e.patient.name} removed from the waitlist.`)}>Remove</button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })
        )}
      </div>
    </Shell>
  );
}
