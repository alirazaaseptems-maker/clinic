"use client";

import { ArrowLeft, Megaphone } from "lucide-react";
import { useState } from "react";
import { DayNav } from "@/components/DayNav";
import { DelayButton } from "@/components/DelayButton";
import { Shell } from "@/components/Shell";
import { Empty, Loading, Notice, StatusBadge, Token, useToast } from "@/components/ui";
import { VisitRoom } from "@/components/VisitRoom";
import { api, type Appointment, type Doctor } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { longDay, minutesSince, personLine, time12, todayLocal } from "@/lib/format";
import { useLive } from "@/lib/hooks";

export default function DoctorDay() {
  const { user } = useAuth();
  const toast = useToast();
  const today = todayLocal();
  const [date, setDate] = useState(today);
  const [openId, setOpenId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const isToday = date === today;
  const day = useLive<Appointment[]>(user?.role === "doctor" ? `/appointments/day?date=${date}` : null, 10);
  const me = useLive<Doctor>(user?.doctorId ? `/doctors/${user.doctorId}` : null, 60);

  const list = day.data ?? [];
  const current = isToday ? list.find((a) => a.status === "with_doctor") : undefined;
  const waiting = list.filter((a) => a.status === "checked_in");
  const expected = list.filter((a) => a.status === "booked");
  const done = list.filter((a) => a.status === "completed" || a.status === "no_show");
  const open = openId ? list.find((a) => a.id === openId) : undefined;
  const next = waiting[0];

  async function call(id?: number) {
    setBusy(true);
    try {
      const a = id ? await api<Appointment>(`/appointments/${id}/status`, { method: "PATCH", body: { status: "with_doctor" } }) : await api<Appointment>("/queue/next", { method: "POST" });
      toast.ok(`Token ${a.tokenNo}, ${a.patient.name}, has been called`);
      setOpenId(null);
    } catch (e) {
      toast.fail(e);
    }
    await day.reload();
    setBusy(false);
  }

  const person = (a: Appointment, extra: string) => (
    <div className="grow">
      <div className="strong">{a.patient.name}</div>
      <div className="muted small">{[extra, personLine(a.patient), a.reason].filter(Boolean).join(", ")}</div>
    </div>
  );

  return (
    <Shell roles={["doctor"]} title={isToday ? "My patients today" : longDay(date)} actions={
      <div className="row">{isToday && me.data && <DelayButton doctorId={me.data.id} name={me.data.name} minutes={me.data.delayMinutes} onSaved={me.reload} />}<DayNav date={date} onChange={(d) => { setDate(d); setOpenId(null); }} /></div>
    }>
      {day.error && <Notice kind="error">{day.error}</Notice>}
      {!day.data ? <Loading rows={4} /> : (
        <div className="room">
          <div>
            {open ? (
              <div className="stack">
                <div><button className="btn btn-plain" onClick={() => setOpenId(null)}><ArrowLeft size={18} aria-hidden />{current ? `Back to ${current.patient.name}` : "Back"}</button></div>
                <VisitRoom key={open.id} id={open.id} waiting={0} onDone={() => day.reload()} onSaved={day.reload} />
              </div>
            ) : current ? (
              <VisitRoom key={current.id} id={current.id} waiting={waiting.length} onDone={async (callNext) => { if (callNext) await call(); else await day.reload(); }} />
            ) : isToday && next ? (
              <section className="card stack" style={{ padding: 32 }}>
                <div className="patient-head">
                  <Token no={next.tokenNo} status="checked_in" />
                  <div><p className="muted">Next patient</p><h2>{next.patient.name}</h2><p>{[personLine(next.patient), next.reason].filter(Boolean).join(". ")}</p></div>
                </div>
                <div><button className="btn btn-primary btn-lg" disabled={busy} onClick={() => call()}><Megaphone size={22} aria-hidden />Call token {next.tokenNo}</button></div>
                <p className="muted small">They get a message, and their token lights up on the waiting-room screen.</p>
              </section>
            ) : (
              <div className="card"><Empty title={isToday ? "Nobody is waiting" : list.length ? "Choose a visit to open it" : "No visits on this day"}>{isToday && (expected.length ? `${expected.length} still to arrive. The next is at ${time12(expected[0].startAt)}.` : "No more visits booked today.")}</Empty></div>
            )}
          </div>
          <div className="stack">
            {isToday && (
              <section className="card">
                <h2>Waiting ({waiting.length})</h2>
                {waiting.length === 0 ? <p className="muted">Nobody yet.</p> : (
                  <ul className="side-list">
                    {waiting.map((a) => (
                      <li key={a.id}>
                        <Token no={a.tokenNo} status={a.status} />
                        {person(a, `${Math.max(0, minutesSince(a.checkedInAt ?? a.startAt))} min`)}
                        {!current && a !== next && <button className="btn btn-sm btn-plain" disabled={busy} onClick={() => call(a.id)}>Call</button>}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}
            {expected.length > 0 && (
              <section className="card">
                <h2>{isToday ? "Still to arrive" : "Booked"} ({expected.length})</h2>
                <ul className="side-list">{expected.map((a) => <li key={a.id}><Token no={a.tokenNo} />{person(a, time12(a.startAt))}</li>)}</ul>
              </section>
            )}
            {done.length > 0 && (
              <section className="card">
                <h2>Finished ({done.length})</h2>
                <ul className="side-list">
                  {done.map((a) => (
                    <li key={a.id}>
                      <Token no={a.tokenNo} />
                      {person(a, time12(a.startAt))}
                      {a.status === "completed" ? <button className="btn btn-sm btn-plain" onClick={() => { setOpenId(a.id); window.scrollTo(0, 0); }}>Open</button> : <StatusBadge status={a.status} />}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </div>
      )}
    </Shell>
  );
}
