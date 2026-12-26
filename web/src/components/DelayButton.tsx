"use client";

import { Clock3 } from "lucide-react";
import { useState } from "react";
import { api } from "@/lib/api";
import { Dialog, useToast } from "./ui";

/** "Running late" for today. Everyone still to be seen gets a message. */
export function DelayButton({ doctorId, name, minutes, onSaved }: { doctorId: number; name: string; minutes: number; onSaved: () => void }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  async function set(m: number) {
    setBusy(true);
    try {
      const r = await api<{ patientsTold: number }>(`/doctors/${doctorId}/delay`, { method: "PUT", body: { minutes: m } });
      toast.ok(m === 0 ? "Marked as on time" : `Set to ${m} minutes late. ${r.patientsTold} patient${r.patientsTold === 1 ? "" : "s"} told.`);
      onSaved();
      setOpen(false);
    } catch (e) {
      toast.fail(e);
    }
    setBusy(false);
  }
  return (
    <>
      <button type="button" className={`btn btn-sm ${minutes ? "" : "btn-plain"}`} onClick={() => setOpen(true)}><Clock3 size={18} aria-hidden />{minutes ? `${minutes} min late` : "Running late?"}</button>
      {open && (
        <Dialog title={`How late is Dr ${name} today?`} onClose={() => setOpen(false)}>
          <p>Everyone still to be seen today gets a message with their new expected time.</p>
          <div className="chips">
            {[15, 30, 45, 60, 90, 120].map((m) => <button key={m} type="button" className="chip" aria-pressed={minutes === m} disabled={busy} onClick={() => set(m)}>{m < 60 ? `${m} minutes` : m === 60 ? "1 hour" : m === 90 ? "1½ hours" : "2 hours"}</button>)}
          </div>
          {minutes > 0 && <div><button type="button" className="btn" disabled={busy} onClick={() => set(0)}>Back on time</button></div>}
        </Dialog>
      )}
    </>
  );
}
