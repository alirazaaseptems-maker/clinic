"use client";

import { ArrowLeft, CalendarPlus, KeyRound, Pencil, Plus, Search, UserPlus } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { BookingForm } from "@/components/BookingForm";
import { NewPatientDialog } from "@/components/NewPatientDialog";
import { AddFamilyDialog, personBody, PersonFields, type Person } from "@/components/PersonFields";
import { Shell } from "@/components/Shell";
import { Confirm, Dialog, Empty, Loading, Notice, StatusBadge, useToast } from "@/components/ui";
import { api, type Appointment, type FamilyMember, type Gender } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { dayLabel, personLine, rs, time12, todayLocal } from "@/lib/format";
import { useLive } from "@/lib/hooks";

interface Row { id: number; name: string; phone: string; birthYear: number | null; gender: Gender | null; age: number | null; seen: number; missed: number; lastSeen: string | null }
interface PatientRecord { patient: Omit<Row, "seen" | "missed" | "lastSeen">; family: FamilyMember[]; visits: Appointment[] }

function EditDialog({ p, onClose, onSaved }: { p: PatientRecord["patient"]; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [person, setPerson] = useState<Person>({ name: p.name, birthYear: p.birthYear ? String(p.birthYear) : "", gender: p.gender ?? "" });
  const [phone, setPhone] = useState(p.phone);
  const [busy, setBusy] = useState(false);
  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await api(`/patients/${p.id}`, { method: "PATCH", body: { ...personBody(person), phone } });
      toast.ok("Details saved");
      onSaved();
      onClose();
    } catch (err) {
      toast.fail(err);
      setBusy(false);
    }
  }
  return (
    <Dialog title="Edit patient" onClose={onClose}>
      <form className="form" onSubmit={save}>
        <PersonFields idPrefix="edit" value={person} onChange={setPerson} />
        <div className="field"><label htmlFor="edit-phone">Phone number</label><input id="edit-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required /><span className="hint">They sign in with this number.</span></div>
        <div className="dialog-foot"><button type="button" className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy}>Save details</button></div>
      </form>
    </Dialog>
  );
}

function PatientPanel({ id, onBack, onChanged }: { id: number; onBack: () => void; onChanged: () => void }) {
  const toast = useToast();
  const rec = useLive<PatientRecord>(`/patients/${id}`, 30);
  const [dialog, setDialog] = useState<"edit" | "family" | "code" | "book" | null>(null);
  const [code, setCode] = useState<string | null>(null);
  if (!rec.data) return <div className="card">{rec.error ? <Notice kind="error">{rec.error}</Notice> : <Loading />}</div>;
  const { patient: p, family, visits } = rec.data;
  const missed = visits.filter((v) => v.status === "no_show").length;
  return (
    <div className="stack">
      <button className="btn btn-plain back" style={{ alignSelf: "flex-start" }} onClick={onBack}><ArrowLeft size={18} aria-hidden />All patients</button>
      <section className="card stack">
        <div className="between">
          <div>
            <h2 className="person-name">{p.name}</h2>
            <p className="muted"><a href={`tel:${p.phone}`}>{p.phone}</a>{personLine(p) ? `, ${personLine(p)}` : ""}</p>
          </div>
          <div className="row">
            <button className="btn btn-primary" onClick={() => setDialog("book")}><CalendarPlus size={19} aria-hidden />Book a visit</button>
            <button className="btn" onClick={() => setDialog("edit")}><Pencil size={17} aria-hidden />Edit</button>
            <button className="btn" onClick={() => setDialog("code")}><KeyRound size={17} aria-hidden />Help them sign in</button>
          </div>
        </div>
        {missed >= 2 && <Notice kind="warn">Missed {missed} visits. It may help to call before the next one.</Notice>}
      </section>
      <div className="split">
        <section className="card">
          <h2 style={{ marginBottom: 12 }}>Visits</h2>
          {visits.length === 0 ? <Empty title="No visits yet"><button className="btn" onClick={() => setDialog("book")}>Book the first one</button></Empty> : (
            <div className="list">
              {visits.map((v) => (
                <div key={v.id} className="list-row">
                  <div className="grow">
                    <div className="strong">{dayLabel(v.startAt)} {v.startAt.slice(0, 4)}, {time12(v.startAt)}</div>
                    <div className="muted small">{[v.patient.bookedBy ? v.patient.name : "", `Dr ${v.doctor.name}`, v.paidPkr !== null ? `paid ${rs(v.paidPkr)}` : v.status === "completed" ? "fee not recorded" : ""].filter(Boolean).join(", ")}</div>
                  </div>
                  <StatusBadge status={v.status} label={v.status === "booked" && v.startAt.slice(0, 10) < todayLocal() ? "Not recorded" : undefined} />
                </div>
              ))}
            </div>
          )}
        </section>
        <section className="card stack">
          <div className="between">
            <h2>Family</h2>
            <button className="btn btn-sm" onClick={() => setDialog("family")}><Plus size={17} aria-hidden />Add</button>
          </div>
          {family.length === 0 ? <p className="muted">Add children or parents who use this phone number.</p> : (
            <div className="list">
              {family.map((m) => <div key={m.id} className="list-row"><div className="grow"><div className="strong">{m.name}</div><div className="muted small">{[m.relation, personLine(m)].filter(Boolean).join(", ")}</div></div></div>)}
            </div>
          )}
        </section>
      </div>
      {dialog === "book" && <Dialog size="full" title={`Book a visit for ${p.name}`} onClose={() => setDialog(null)}><BookingForm start={{ id: p.id, name: p.name, phone: p.phone, family }} onBooked={() => { rec.reload(); onChanged(); }} onClose={() => setDialog(null)} /></Dialog>}
      {dialog === "edit" && <EditDialog p={p} onClose={() => setDialog(null)} onSaved={() => { rec.reload(); onChanged(); }} />}
      {dialog === "family" && <AddFamilyDialog patientId={p.id} onClose={() => setDialog(null)} onAdded={rec.reload} />}
      {dialog === "code" && !code && (
        <Confirm title={`Give ${p.name} a sign-in code?`} yes="They're here, show the code" no="Cancel" onClose={() => setDialog(null)} onYes={async () => {
          try {
            setCode((await api<{ code: string }>(`/patients/${p.id}/sign-in-code`, { method: "POST" })).code);
          } catch (e) {
            toast.fail(e);
          }
        }}>This code opens their visits and the doctor&apos;s advice. Only give it to the patient in person, after checking who they are.</Confirm>
      )}
      {code && (
        <Dialog title={`Code for ${p.name}`} onClose={() => { setCode(null); setDialog(null); }}>
          <div className="code">{code}</div>
          <p>In the app, they choose <strong>Forgot your password?</strong>, then <strong>I already have a code</strong>. It works once, for 15 minutes.</p>
        </Dialog>
      )}
    </div>
  );
}

export default function PatientsPage() {
  const { user } = useAuth();
  const [q, setQ] = useState("");
  const [term, setTerm] = useState("");
  const [id, setId] = useState<number | null>(null);
  const [creating, setCreating] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setTerm(q.trim()), 200);
    return () => clearTimeout(t);
  }, [q]);
  const list = useLive<Row[]>(user ? `/patients?q=${encodeURIComponent(term)}` : null, 0);
  // On a wide screen the first person is already open. On a phone, the list comes first.
  const shownId = id ?? list.data?.[0]?.id ?? null;
  return (
    <Shell roles={["reception", "owner"]} title="Patients" actions={<button className="btn btn-primary" onClick={() => setCreating(true)}><UserPlus size={20} aria-hidden />New patient</button>}>
      <div className={`records ${id ? "open" : ""}`}>
        <div className="stack">
          <div className="search"><Search size={18} aria-hidden /><input type="search" aria-label="Find a patient" placeholder="Name or phone" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          {!list.data ? <Loading rows={5} /> : list.data.length === 0 ? <div className="card"><Empty title="No patient found">Check the spelling, or search by phone.</Empty></div> : (
            <div className="card list people">
              {list.data.map((p) => (
                <button key={p.id} type="button" className="person" aria-pressed={shownId === p.id} onClick={() => { setId(p.id); window.scrollTo(0, 0); }}>
                  <span><span className="strong">{p.name}</span><br /><span className="muted small">{p.phone}</span></span>
                  <span className="muted small" style={{ textAlign: "right" }}>{p.lastSeen ? `Seen ${dayLabel(p.lastSeen)}` : "Not seen yet"}{p.missed > 0 && <><br />{p.missed} missed</>}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        {shownId ? <PatientPanel key={shownId} id={shownId} onBack={() => setId(null)} onChanged={list.reload} /> : <div className="card"><Empty title="Choose a patient">Their contact details, family and visits show here.</Empty></div>}
      </div>
      {creating && <NewPatientDialog onClose={() => setCreating(false)} onSaved={(p) => { setQ(""); setId(p.id); list.reload(); }} />}
    </Shell>
  );
}
