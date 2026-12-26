"use client";

import { Banknote, CalendarSync, LogIn, RotateCcw, UserX, XCircle } from "lucide-react";
import { useState, type FormEvent } from "react";
import { api, type Appointment } from "@/lib/api";
import { longDay, minutesSince, PAY_LABEL, rs, time12, todayLocal } from "@/lib/format";
import { MoveDialog } from "./MoveDialog";
import { Confirm, Dialog, Menu, Segmented, StatusBadge, Token, useToast } from "./ui";

export function FeeDialog({ visit, onClose, onSaved }: { visit: Appointment; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [amount, setAmount] = useState(String(visit.paidPkr ?? visit.doctor.feePkr ?? ""));
  const [method, setMethod] = useState<"cash" | "card" | "mobile">(visit.payMethod ?? "cash");
  const [busy, setBusy] = useState(false);
  async function save(body: { amount: number | null; method?: string }, text: string) {
    setBusy(true);
    try {
      await api(`/appointments/${visit.id}/payment`, { method: "PATCH", body });
      toast.ok(text);
      onSaved();
      onClose();
    } catch (e) {
      toast.fail(e);
      setBusy(false);
    }
  }
  return (
    <Dialog title={`Fee for ${visit.patient.name}`} onClose={onClose}>
      <form className="form" onSubmit={(e: FormEvent) => { e.preventDefault(); save({ amount: Number(amount), method }, `${rs(Number(amount))} recorded`); }}>
        <div className="field">
          <label htmlFor="amount">Amount in rupees</label>
          <input id="amount" type="number" inputMode="numeric" min={0} max={1000000} step={1} value={amount} onChange={(e) => setAmount(e.target.value)} required />
          {visit.doctor.feePkr !== null && <span className="hint">Dr {visit.doctor.name}&apos;s usual fee is {rs(visit.doctor.feePkr)}.</span>}
        </div>
        <Segmented label="Paid by" value={method} onChange={setMethod} options={[{ value: "cash", label: "Cash" }, { value: "card", label: "Card" }, { value: "mobile", label: "Mobile wallet" }]} />
        <div className="dialog-foot">
          {visit.paidPkr !== null && <button type="button" className="btn" disabled={busy} onClick={() => save({ amount: null }, "Payment removed")}>Remove payment</button>}
          <button className="btn btn-primary" disabled={busy}>Record payment</button>
        </div>
      </form>
    </Dialog>
  );
}

/**
 * Visits for the front desk. Each row shows the one next step as its button;
 * everything less common is in the menu.
 */
export function QueueList({ list, showDoctor, busyDoctors, onChanged }: { list: Appointment[]; showDoctor: boolean; busyDoctors: Set<number>; onChanged: () => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState<number | null>(null);
  const [fee, setFee] = useState<Appointment | null>(null);
  const [moving, setMoving] = useState<Appointment | null>(null);
  const [cancelling, setCancelling] = useState<Appointment | null>(null);
  const today = todayLocal();

  async function set(a: Appointment, status: string, text: string) {
    setBusy(a.id);
    try {
      await api(`/appointments/${a.id}/status`, { method: "PATCH", body: { status } });
      toast.ok(text);
    } catch (e) {
      toast.fail(e);
    }
    onChanged();
    setBusy(null);
  }
  async function cancel(a: Appointment) {
    try {
      const r = await api<{ slotOfferedToWaitlist: string | null }>(`/appointments/${a.id}/cancel`, { method: "PATCH" });
      toast.ok(r.slotOfferedToWaitlist ? `Cancelled. ${r.slotOfferedToWaitlist} on the waitlist was offered the time.` : "Visit cancelled. The time is free again.");
    } catch (e) {
      toast.fail(e);
    }
    onChanged();
  }

  function next(a: Appointment, isToday: boolean) {
    const p = { disabled: busy === a.id, type: "button" as const };
    if (a.status === "booked" && isToday) return <button {...p} className="btn btn-sm" onClick={() => set(a, "checked_in", `${a.patient.name} checked in, token ${a.tokenNo ?? ""}`)}>Check in</button>;
    if (a.status === "checked_in" && isToday) {
      return busyDoctors.has(a.doctor.id)
        ? null
        // One clear next step: only the first person waiting for a free doctor gets the button.
        : list.find((x) => x.status === "checked_in" && x.doctor.id === a.doctor.id)?.id !== a.id ? null
        : <button {...p} className="btn btn-sm btn-primary" onClick={() => set(a, "with_doctor", `${a.patient.name} sent in`)}>Send in</button>;
    }
    if (a.status === "with_doctor") return <button {...p} className="btn btn-sm" onClick={() => set(a, "completed", `${a.patient.name}'s visit is done`)}>Finish</button>;
    if (a.status === "completed") {
      return a.paidPkr === null
        ? <button {...p} className="btn btn-sm" onClick={() => setFee(a)}><Banknote size={18} aria-hidden />Take fee</button>
        : <span className="paid"><strong>{rs(a.paidPkr)}</strong> <span className="muted">{a.payMethod === "mobile" ? "Mobile" : PAY_LABEL[a.payMethod ?? "cash"]}</span></span>;
    }
    return null;
  }
  function more(a: Appointment, isToday: boolean) {
    const icon = { size: 18, "aria-hidden": true } as const;
    const past = a.startAt.slice(0, 10) < today;
    const items = [];
    if (a.status !== "cancelled" && a.status !== "no_show" && !(a.status === "completed" && a.paidPkr === null)) items.push({ label: a.paidPkr === null ? "Take fee" : "Change payment", icon: <Banknote {...icon} />, onClick: () => setFee(a) });
    if (a.status === "booked" && !past) items.push({ label: "Change time", icon: <CalendarSync {...icon} />, onClick: () => setMoving(a) });
    if (a.status === "booked" && past) items.push({ label: "Mark as seen", icon: <RotateCcw {...icon} />, onClick: () => set(a, "completed", "Marked as seen") });
    if ((a.status === "booked" && (isToday || past)) || a.status === "checked_in") items.push({ label: a.status === "booked" ? "Didn't come" : "Left without being seen", icon: <UserX {...icon} />, onClick: () => set(a, "no_show", "Marked as missed") });
    if (a.status === "checked_in" && isToday && !busyDoctors.has(a.doctor.id)) items.push({ label: "Send in now", icon: <LogIn {...icon} />, onClick: () => set(a, "with_doctor", `${a.patient.name} sent in`) });
    if (a.status === "checked_in") items.push({ label: "Undo check-in", icon: <RotateCcw {...icon} />, onClick: () => set(a, "booked", "Check-in undone") });
    if (isToday && (a.status === "with_doctor" || a.status === "completed")) items.push({ label: "Back to waiting", icon: <RotateCcw {...icon} />, onClick: () => set(a, "checked_in", "Moved back to waiting") });
    if (a.status === "no_show") items.push({ label: isToday ? "They came after all" : "Undo missed", icon: <RotateCcw {...icon} />, onClick: () => set(a, isToday ? "checked_in" : "booked", isToday ? "Checked in" : "Undone") });
    if (a.status === "booked") items.push({ label: "Cancel visit", icon: <XCircle {...icon} />, danger: true, onClick: () => setCancelling(a) });
    return items;
  }

  return (
    <>
      <div className="card queue-card">
        <table className="queue">
          <thead><tr><th>Token</th><th>Patient</th>{showDoctor && <th>Doctor</th>}<th>Time</th><th>Status</th><th><span className="sr-only">Next step</span></th></tr></thead>
          <tbody>
            {list.map((a) => {
              const isToday = a.startAt.slice(0, 10) === today;
              const lateBy = isToday && a.status === "booked" ? minutesSince(a.startAt) : 0;
              return (
                <tr key={a.id}>
                  <td className="q-token"><Token no={a.tokenNo} status={a.status} /></td>
                  <td className="q-who"><div className="strong">{a.patient.name}</div><div className="muted small num">{a.patient.phone}</div></td>
                  {showDoctor && <td className="q-doc">Dr {a.doctor.name}</td>}
                  <td className="q-time num">{time12(a.startAt)}</td>
                  <td className="q-state">
                    {a.status === "booked" ? <span className={lateBy >= 5 ? "danger-text strong" : "muted"}>{lateBy >= 5 ? "Late" : "Not here yet"}</span>
                      : a.status === "checked_in" && a.checkedInAt && isToday ? <StatusBadge status="waiting" label={`Waiting ${Math.max(0, minutesSince(a.checkedInAt))} min`} />
                        : <StatusBadge status={a.status} />}
                  </td>
                  <td className="q-do"><div>{next(a, isToday)}<Menu label={`More for ${a.patient.name}`} items={more(a, isToday)} /></div></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {fee && <FeeDialog visit={fee} onClose={() => setFee(null)} onSaved={onChanged} />}
      {moving && <MoveDialog visit={moving} onClose={() => setMoving(null)} onMoved={onChanged} />}
      {cancelling && (
        <Confirm danger title={`Cancel ${cancelling.patient.name}'s visit?`} yes="Cancel visit" onClose={() => setCancelling(null)} onYes={() => cancel(cancelling)}>
          {longDay(cancelling.startAt)} at {time12(cancelling.startAt)} with Dr {cancelling.doctor.name}. The patient gets a message.
        </Confirm>
      )}
    </>
  );
}
