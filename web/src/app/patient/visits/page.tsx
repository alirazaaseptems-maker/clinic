"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { DateStrip } from "@/components/DateStrip";
import { Shell } from "@/components/Shell";
import { SlotGrid } from "@/components/SlotGrid";
import { Empty, Notice, StatusBadge } from "@/components/ui";
import { api, type Appointment, type WaitlistEntry } from "@/lib/api";
import { dayLabel, longDay, minutesLeft, relativeDay, SOURCE_LABEL, time12 } from "@/lib/format";

export default function VisitsPage() {
  const [data, setData] = useState<{ upcoming: Appointment[]; past: Appointment[] } | null>(null);
  const [waitlist, setWaitlist] = useState<WaitlistEntry[]>([]);
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [moving, setMoving] = useState<Appointment | null>(null);
  const [moveDate, setMoveDate] = useState("");
  const [moveTo, setMoveTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api<{ upcoming: Appointment[]; past: Appointment[] }>("/appointments/mine").then(setData).catch((e) => setMsg({ kind: "error", text: e.message }));
    api<WaitlistEntry[]>("/waitlist/mine").then(setWaitlist).catch(() => {});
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
      load();
    } catch (e) {
      setMsg({ kind: "error", text: (e as Error).message });
      load();
    } finally {
      setBusy(false);
    }
  }

  const cancel = (a: Appointment) => {
    if (!window.confirm(`Cancel your visit with Dr ${a.doctor.name} on ${dayLabel(a.startAt)} at ${time12(a.startAt)}?`)) return;
    run(() => api(`/appointments/${a.id}/cancel`, { method: "PATCH" }), "Visit cancelled. Thanks for letting us know.");
  };

  const move = () => {
    if (!moving || !moveTo) return;
    run(() => api(`/appointments/${moving.id}/reschedule`, { method: "PATCH", body: { startAt: moveTo } }), `Moved to ${longDay(moveTo)} at ${time12(moveTo)}.`).then(() => {
      setMoving(null);
      setMoveTo(null);
    });
  };

  const offers = waitlist.filter((w) => w.status === "offered");
  const waiting = waitlist.filter((w) => w.status === "waiting");

  return (
    <Shell roles={["patient"]} title="My visits" actions={<Link href="/patient" className="btn btn-primary">Book a visit</Link>}>
      <div className="stack">
        {msg && <Notice kind={msg.kind} onClose={() => setMsg(null)}>{msg.text}</Notice>}

        {offers.map((o) => (
          <div key={o.id} className="card offer stack" aria-live="polite">
            <h2>A slot opened up for you</h2>
            <p style={{ margin: 0 }}>
              Dr {o.doctor.name}, <strong>{longDay(o.offeredStartAt!)} at {time12(o.offeredStartAt!)}</strong>. We&apos;re holding it for you for{" "}
              <strong>{minutesLeft(o.offerExpiresAt!)} more minutes</strong>.
            </p>
            <div className="row">
              <button className="btn btn-primary" disabled={busy} onClick={() => run(() => api(`/waitlist/${o.id}/accept`, { method: "POST" }), "Booked! The slot is yours.")}>Take this slot</button>
              <button className="btn" disabled={busy} onClick={() => run(() => api(`/waitlist/${o.id}/decline`, { method: "POST" }), "No problem, we've offered it to the next person.")}>No thanks</button>
            </div>
          </div>
        ))}

        {moving && (
          <div className="card stack">
            <div className="card-head">
              <h2>Move your visit with Dr {moving.doctor.name}</h2>
              <button className="btn btn-ghost btn-sm" onClick={() => { setMoving(null); setMoveTo(null); }}>Close</button>
            </div>
            <p className="muted" style={{ margin: 0 }}>Now: {longDay(moving.startAt)} at {time12(moving.startAt)}</p>
            <DateStrip doctorId={moving.doctor.id} value={moveDate} onChange={(d) => { setMoveDate(d); setMoveTo(null); }} />
            {moveDate && <SlotGrid doctorId={moving.doctor.id} date={moveDate} value={moveTo} onChange={setMoveTo} />}
            <div className="row">
              <button className="btn btn-primary" disabled={!moveTo || busy} onClick={move}>
                {moveTo ? `Move to ${dayLabel(moveTo)}, ${time12(moveTo)}` : "Pick a new time"}
              </button>
            </div>
          </div>
        )}

        <div className="card">
          <div className="card-head"><h2>Coming up</h2></div>
          {!data ? (
            <p className="muted">Loading…</p>
          ) : data.upcoming.length === 0 ? (
            <Empty>No upcoming visits. <Link href="/patient">Book one</Link></Empty>
          ) : (
            data.upcoming.map((a) => (
              <div key={a.id} className="visit">
                <div>
                  <div className="visit-when">{relativeDay(a.startAt.slice(0, 10))}, {time12(a.startAt)}</div>
                  <div className="muted small">Dr {a.doctor.name} · {a.doctor.specialty}{a.doctor.room ? ` · ${a.doctor.room}` : ""} · Ref #{a.id}</div>
                </div>
                <div className="actions">
                  <button className="btn btn-sm" onClick={() => { setMoving(a); setMoveDate(a.startAt.slice(0, 10)); setMoveTo(null); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Change time</button>
                  <button className="btn btn-sm btn-danger" disabled={busy} onClick={() => cancel(a)}>Cancel</button>
                </div>
              </div>
            ))
          )}
        </div>

        {waiting.length > 0 && (
          <div className="card">
            <div className="card-head"><h2>On the waitlist</h2></div>
            {waiting.map((w) => (
              <div key={w.id} className="visit">
                <div>
                  <div className="visit-when">Dr {w.doctor.name}, {longDay(w.date)}</div>
                  <div className="muted small">We&apos;ll message you if a slot opens that day.</div>
                </div>
                <button className="btn btn-sm" disabled={busy} onClick={() => run(() => api(`/waitlist/${w.id}`, { method: "DELETE" }), "You've left the waitlist.")}>Leave waitlist</button>
              </div>
            ))}
          </div>
        )}

        {data && data.past.length > 0 && (
          <div className="card">
            <div className="card-head"><h2>Past and cancelled</h2></div>
            {data.past.map((a) => (
              <div key={a.id} className="visit">
                <div>
                  <div className="visit-when">{dayLabel(a.startAt)}, {time12(a.startAt)}</div>
                  <div className="muted small">Dr {a.doctor.name} · {SOURCE_LABEL[a.source]}</div>
                </div>
                <StatusBadge status={a.status} />
              </div>
            ))}
          </div>
        )}
      </div>
    </Shell>
  );
}
