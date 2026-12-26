"use client";

import { useEffect, useRef, useState } from "react";
import { api, type VisitDetail } from "@/lib/api";
import { addDays, longDay, minutesSince, personLine, todayLocal } from "@/lib/format";
import { useLive } from "@/lib/hooks";
import { DateField } from "./DateField";
import { History } from "./History";
import { Loading, Notice, Slip, useToast } from "./ui";

const FOLLOW_UPS: [string, number][] = [["1 week", 7], ["2 weeks", 14], ["1 month", 30], ["3 months", 90]];

/**
 * One visit for the doctor: who it is, what happened before, and the note.
 * The note saves itself as they type; patients only hear about it when the visit is finished.
 */
export function VisitRoom({ id, waiting, onDone, onSaved }: { id: number; waiting: number; onDone: (callNext: boolean) => void; onSaved?: () => void }) {
  const visit = useLive<VisitDetail>(`/appointments/${id}/visit`, 0);
  if (!visit.data) return <div className="card">{visit.error ? <Notice kind="error">{visit.error}</Notice> : <Loading />}</div>;
  return <Room key={id} data={visit.data} waiting={waiting} onDone={onDone} onSaved={onSaved} />;
}

function Room({ data, waiting, onDone, onSaved }: { data: VisitDetail; waiting: number; onDone: (callNext: boolean) => void; onSaved?: () => void }) {
  const toast = useToast();
  const a = data.appointment;
  const live = a.status === "with_doctor";
  const [note, setNote] = useState({ findings: data.note?.findings ?? "", advice: data.note?.advice ?? "", followUpDate: data.note?.followUpDate ?? "" });
  const [state, setState] = useState<"saved" | "typing" | "saving" | "failed" | "">("");
  const [busy, setBusy] = useState(false);
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(note);
  const saves = useRef<Promise<unknown>>(Promise.resolve());

  // Saves run one after another, so an older draft can never overwrite a newer one.
  const save = (finish = false) => {
    if (pending.current) clearTimeout(pending.current);
    pending.current = null;
    const body = { ...latest.current, followUpDate: latest.current.followUpDate || null, finish };
    const run = saves.current.catch(() => {}).then(() => api(`/appointments/${a.id}/note`, { method: "PUT", body }));
    saves.current = run;
    return run;
  };
  const autosave = async () => {
    setState("saving");
    try {
      await save();
      setState((s) => (s === "typing" ? s : "saved"));
    } catch {
      setState("failed");
    }
  };
  const change = (patch: Partial<typeof note>) => {
    latest.current = { ...latest.current, ...patch };
    setNote(latest.current);
    setState("typing");
    if (!live) return;
    if (pending.current) clearTimeout(pending.current);
    pending.current = setTimeout(autosave, 1200);
  };
  // Leaving the page with something unsaved: save it on the way out.
  const saveRef = useRef(save);
  useEffect(() => { saveRef.current = save; });
  useEffect(() => () => { if (pending.current) saveRef.current().catch(() => {}); }, []);

  async function finish(callNext: boolean) {
    setBusy(true);
    try {
      await save(true);
      toast.ok(`${a.patient.name}'s visit is finished`);
      onDone(callNext);
    } catch (e) {
      toast.fail(e);
      setBusy(false);
    }
  }
  async function saveChanges() {
    setBusy(true);
    try {
      await save();
      setState("saved");
      toast.ok("Note saved");
      onSaved?.();
    } catch (e) {
      toast.fail(e);
    }
    setBusy(false);
  }

  const day = a.startAt.slice(0, 10);
  const custom = note.followUpDate && !FOLLOW_UPS.some(([, d]) => addDays(day, d) === note.followUpDate);
  return (
    <div className="visit">
      <section className="card patient-head">
        <Slip no={a.tokenNo} lit={live} />
        <div>
          <h2>{a.patient.name}</h2>
          <p>{personLine(a.patient) || <span className="muted">Age not recorded</span>}{a.patient.bookedBy ? `. ${a.patient.bookedBy}'s ${a.patient.relation?.toLowerCase()}` : ""}</p>
          {a.reason && <p><span className="muted">Came for:</span> <strong><bdi>{a.reason}</bdi></strong></p>}
          {live && a.startedAt && <p className="muted small">In the room for {Math.max(0, minutesSince(a.startedAt))} min</p>}
        </div>
      </section>
      <section className="card form visit-note">
        <div className="between">
          <h2>Visit note</h2>
          <span className="muted small" role="status">{live ? { saved: "Saved", typing: "Saving soon…", saving: "Saving…", failed: "Not saved. Check your connection.", "": "Saves as you type" }[state] : state === "typing" ? "Not saved yet" : ""}</span>
        </div>
        <div className="field">
          <label htmlFor="findings">Findings</label>
          <textarea id="findings" dir="auto" rows={4} maxLength={5000} value={note.findings} onChange={(e) => change({ findings: e.target.value })} />
          <span className="hint">Private. Only doctors who see this patient can read it.</span>
        </div>
        <div className="field">
          <label htmlFor="advice">Advice and medicines</label>
          <textarea id="advice" dir="auto" rows={4} maxLength={5000} value={note.advice} onChange={(e) => change({ advice: e.target.value })} />
          <span className="hint">The patient reads this in their app after the visit.</span>
        </div>
        <div className="stack-sm">
          <span className="field-label" id="follow">See them again in</span>
          <div className="chips" role="group" aria-labelledby="follow">
            <button type="button" className="chip" aria-pressed={!note.followUpDate} onClick={() => change({ followUpDate: "" })}>Not needed</button>
            {FOLLOW_UPS.map(([label, d]) => <button key={label} type="button" className="chip" aria-pressed={note.followUpDate === addDays(day, d)} onClick={() => change({ followUpDate: addDays(day, d) })}>{label}</button>)}
            <DateField chip label="Another follow-up date" placeholder="Another day" min={addDays(day, 1)} value={custom ? note.followUpDate : ""} onChange={(followUpDate) => change({ followUpDate })} />
          </div>
          {note.followUpDate && <span className="muted small">{longDay(note.followUpDate)}</span>}
        </div>
        <div className="row">
          {live ? (
            <>
              <button type="button" className="btn btn-primary btn-lg" disabled={busy} onClick={() => finish(waiting > 0)}>{waiting > 0 ? "Finish and call next" : "Finish visit"}</button>
              {waiting > 0 && <button type="button" className="btn btn-lg" disabled={busy} onClick={() => finish(false)}>Just finish</button>}
            </>
          ) : <button type="button" className="btn btn-primary" disabled={busy || state !== "typing"} onClick={saveChanges}>Save changes</button>}
        </div>
      </section>
      <section className="card visit-past">
        <h2 style={{ marginBottom: 6 }}>Earlier visits</h2>
        {data.history.length === 0 ? <p className="muted">First visit to this clinic.</p> : (
          <History visits={data.history} />
        )}
      </section>
      {day > todayLocal() && <Notice>This visit is on a later day, so there&apos;s nothing to record yet.</Notice>}
    </div>
  );
}
