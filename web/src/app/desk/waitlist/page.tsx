"use client";

import { Phone, UserPlus } from "lucide-react";
import { useState } from "react";
import { BookingForm } from "@/components/BookingForm";
import { Shell } from "@/components/Shell";
import { SlotGrid } from "@/components/SlotGrid";
import { Dialog, Empty, Loading, Notice, StatusBadge, useToast } from "@/components/ui";
import { api, type WaitlistEntry } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { dayLabel, longDay, minutesLeft, relativeDay, time12 } from "@/lib/format";
import { useLive } from "@/lib/hooks";

export default function DeskWaitlist() {
  const { user } = useAuth();
  const toast = useToast();
  const { data, error, reload } = useLive<WaitlistEntry[]>(user ? "/waitlist" : null, 15);
  const [offering, setOffering] = useState<WaitlistEntry | null>(null);
  const [slot, setSlot] = useState<string | null>(null);
  const [count, setCount] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);

  async function run(fn: () => Promise<unknown>, done: string) {
    setBusy(true);
    try {
      await fn();
      toast.ok(done);
    } catch (e) {
      toast.fail(e);
    }
    setBusy(false);
    reload();
  }

  const groups = new Map<string, WaitlistEntry[]>();
  for (const e of data ?? []) {
    const k = `${e.date}|${e.doctor.id}`;
    groups.set(k, [...(groups.get(k) ?? []), e]);
  }

  return (
    <Shell roles={["reception", "owner"]} title="Waitlist" actions={<button className="btn btn-primary" onClick={() => setAdding(true)}><UserPlus size={20} aria-hidden />Add a patient</button>}>
      <div className="stack">
        <p style={{ maxWidth: "68ch" }}>When a visit is cancelled, the time is offered to the first person waiting for that doctor and day. It&apos;s held for 30 minutes, then moves on.</p>
        {error && <Notice kind="error">{error}</Notice>}
        {!data ? <Loading /> : groups.size === 0 ? (
          <div className="card"><Empty title="Nobody is waiting">Patients can join from the app when a day is full. You can add someone here: pick a full day and choose Add to the waitlist.</Empty></div>
        ) : <div className="tiles">{[...groups.values()].map((list) => (
          <section key={`${list[0].date}|${list[0].doctor.id}`} className="card">
            <h2 style={{ marginBottom: 12 }}>{relativeDay(list[0].date)}, Dr {list[0].doctor.name}</h2>
            <ol className="list" style={{ margin: 0, padding: 0, listStyle: "none" }}>
              {list.map((e, i) => (
                <li key={e.id} className="list-row" style={{ flexWrap: "wrap" }}>
                  <span className="muted num" style={{ width: 22 }}>{i + 1}</span>
                  <div className="grow" style={{ minWidth: 180 }}>
                    <div className="strong">{e.patient.name}</div>
                    <div className="muted small">{[e.patient.phone, `joined ${dayLabel(e.joinedAt)}`, e.note].filter(Boolean).join(", ")}</div>
                  </div>
                  {e.status === "offered" && <StatusBadge status="offered" label={`${time12(e.offeredStartAt!)} held, ${minutesLeft(e.offerExpiresAt!)} min left`} />}
                  <div className="row">
                    <a className="btn btn-sm btn-plain" href={`tel:${e.patient.phone}`}><Phone size={17} aria-hidden />Call</a>
                    {e.status === "offered"
                      ? <button className="btn btn-sm btn-primary" disabled={busy} onClick={() => run(() => api(`/waitlist/${e.id}/accept`, { method: "POST" }), `Booked ${e.patient.name}`)}>Book it for them</button>
                      : <button className="btn btn-sm" onClick={() => { setSlot(null); setCount(null); setOffering(e); }}>Offer a time</button>}
                    <button className="btn btn-sm btn-plain" disabled={busy} onClick={() => run(() => api(`/waitlist/${e.id}`, { method: "DELETE" }), `${e.patient.name} removed`)}>Remove</button>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        ))}</div>}
      </div>
      {adding && <Dialog size="full" title="Add a patient" onClose={() => setAdding(false)}><BookingForm onBooked={reload} onClose={() => setAdding(false)} /></Dialog>}
      {offering && (
        <Dialog title={`Offer ${offering.patient.name} a time`} onClose={() => setOffering(null)}>
          <p>{longDay(offering.date)} with Dr {offering.doctor.name}. They get a message, and the time is held for 30 minutes.</p>
          <SlotGrid doctorId={offering.doctor.id} date={offering.date} value={slot} onChange={setSlot} onLoaded={(s) => setCount(s.length)} />
          {count === 0 && <Notice>No free times that day yet. If someone cancels, the time is offered automatically.</Notice>}
          <div className="dialog-foot">
            <button className="btn" onClick={() => setOffering(null)}>Close</button>
            <button className="btn btn-primary" disabled={!slot || busy} onClick={() => run(() => api(`/waitlist/${offering.id}/offer`, { method: "POST", body: { startAt: slot } }), `${time12(slot!)} offered to ${offering.patient.name}`).then(() => setOffering(null))}>{slot ? `Offer ${time12(slot)}` : "Pick a time"}</button>
          </div>
        </Dialog>
      )}
    </Shell>
  );
}
