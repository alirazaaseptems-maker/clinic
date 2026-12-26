"use client";

import { ArrowLeft, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { History } from "@/components/History";
import { Shell } from "@/components/Shell";
import { Empty, Loading, Notice, StatusBadge } from "@/components/ui";
import type { Appointment, DoctorPatient, VisitNote } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { dayLabel, longDay, personLine, time12, todayLocal } from "@/lib/format";
import { useLive } from "@/lib/hooks";

const keyOf = (p: DoctorPatient) => `${p.patientId}/${p.familyMemberId ?? 0}`;

function PatientHistory({ p, onBack }: { p: DoctorPatient; onBack: () => void }) {
  const { data, error } = useLive<(Appointment & { note: VisitNote | null })[]>(`/my-patients/${p.patientId}${p.familyMemberId ? `?member=${p.familyMemberId}` : ""}`, 0);
  const today = todayLocal();
  const done = (data ?? []).filter((v) => v.status === "completed" || v.status === "no_show");
  const ahead = (data ?? []).filter((v) => v.status !== "completed" && v.status !== "no_show" && v.startAt.slice(0, 10) >= today).reverse();
  const seen = done.filter((v) => v.status === "completed");
  return (
    <div className="stack">
      <button className="btn btn-plain back" style={{ alignSelf: "flex-start" }} onClick={onBack}><ArrowLeft size={18} aria-hidden />All patients</button>
      <section className="card stack">
        <div>
          <h2 className="person-name">{p.name}</h2>
          <p className="muted">{[personLine(p), p.phone].filter(Boolean).join(", ")}</p>
        </div>
        {data && <p>{seen.length === 0 ? "Not seen at this clinic yet." : <>Seen <strong>{seen.length} {seen.length === 1 ? "time" : "times"}</strong> since {dayLabel(seen[seen.length - 1].startAt)} {seen[seen.length - 1].startAt.slice(0, 4)}{done.length > seen.length ? `, missed ${done.length - seen.length}` : ""}.</>}</p>}
        {ahead.map((v) => <div key={v.id} className="row"><StatusBadge status={v.status} /><span>{v.startAt.slice(0, 10) === today ? "Today" : longDay(v.startAt)} at {time12(v.startAt)} with Dr {v.doctor.name}</span></div>)}
      </section>
      <section className="card">
        <h2 style={{ marginBottom: 6 }}>History</h2>
        {error ? <Notice kind="error">{error}</Notice> : !data ? <Loading /> : done.length ? <History visits={done} /> : <p className="muted">Finished visits and your notes show here.</p>}
      </section>
    </div>
  );
}

export default function DoctorPatients() {
  const { user } = useAuth();
  const [q, setQ] = useState("");
  const [term, setTerm] = useState("");
  const [open, setOpen] = useState<DoctorPatient | null>(null);
  useEffect(() => {
    const t = setTimeout(() => setTerm(q.trim()), 200);
    return () => clearTimeout(t);
  }, [q]);
  const list = useLive<DoctorPatient[]>(user?.role === "doctor" ? `/my-patients?q=${encodeURIComponent(term)}` : null, 0);
  // On a wide screen the latest patient is already open. On a phone, the list comes first.
  const shown = open ?? list.data?.[0] ?? null;
  return (
    <Shell roles={["doctor"]} title="Patient history">
      <div className={`records ${open ? "open" : ""}`}>
        <div className="stack">
          <div className="search"><Search size={18} aria-hidden /><input type="search" aria-label="Find a patient" placeholder="Name or phone" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          {list.error ? <Notice kind="error">{list.error}</Notice> : !list.data ? <Loading rows={5} /> : list.data.length === 0 ? (
            <div className="card">{term ? <Empty title="No patient found">Check the spelling, or search by phone.</Empty> : <Empty title="No patients yet">People you see are listed here with their history.</Empty>}</div>
          ) : (
            <div className="card list people">
              {list.data.map((p) => (
                <button key={keyOf(p)} type="button" className="person" aria-pressed={!!shown && keyOf(shown) === keyOf(p)} onClick={() => { setOpen(p); window.scrollTo(0, 0); }}>
                  <span><span className="strong">{p.name}</span><br /><span className="muted small">{personLine(p) || p.phone}</span></span>
                  <span className="muted small" style={{ textAlign: "end" }}>{p.lastSeen ? `Seen ${dayLabel(p.lastSeen)}` : "Not seen yet"}<br />{p.seen} {p.seen === 1 ? "visit" : "visits"}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        {shown ? <PatientHistory key={keyOf(shown)} p={shown} onBack={() => setOpen(null)} /> : <div className="card"><Empty title="Choose a patient">Every visit, your notes and the advice you gave show here.</Empty></div>}
      </div>
    </Shell>
  );
}
