"use client";

import { Rich } from "@/lib/i18n";
import { list, t } from "@/lib/lang";
import { CalendarDays, Plus } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { DateStrip } from "@/components/DateStrip";
import { DoctorPicker } from "@/components/DoctorPicker";
import { AddFamilyDialog } from "@/components/PersonFields";
import { Shell } from "@/components/Shell";
import { SlotGrid } from "@/components/SlotGrid";
import { Empty, Loading, Notice, Slip, useToast } from "@/components/ui";
import { api, type Appointment, type Doctor, type FamilyMember } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { downloadCalendar } from "@/lib/calendar";
import { longDay, rs, time12 } from "@/lib/format";
import { useLive } from "@/lib/hooks";

function BookVisit() {
  const { user } = useAuth();
  const toast = useToast();
  const params = useSearchParams();
  const doctors = useLive<Doctor[]>("/doctors", 0);
  const family = useLive<FamilyMember[]>(user?.role === "patient" ? "/family" : null, 0);
  const [memberId, setMemberId] = useState<number | null>(Number(params.get("for")) || null);
  const [doctorId, setDoctorId] = useState<number | null>(Number(params.get("doctor")) || null);
  const [date, setDate] = useState<string | null>(null);
  const [startAt, setStartAt] = useState<string | null>(null);
  const [count, setCount] = useState<{ key: string; n: number } | null>(null);
  const [reason, setReason] = useState("");
  const [booked, setBooked] = useState<Appointment | null>(null);
  const [waiting, setWaiting] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const confirmRef = useRef<HTMLElement>(null);

  const doctor = doctors.data?.find((d) => d.id === doctorId) ?? null;
  const member = family.data?.find((m) => m.id === memberId) ?? null;
  const dayKey = `${doctorId}|${date}`;
  const full = count?.key === dayKey && count.n === 0;

  // On a phone the summary sits below the times, so bring it into view once a time is picked.
  useEffect(() => {
    if (startAt && window.innerWidth <= 1080) confirmRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [startAt]);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      toast.fail(e);
      setStartAt(null);
      setRefresh((n) => n + 1);
    }
    setBusy(false);
  }
  const who = memberId ? { familyMemberId: memberId } : {};
  const book = () => run(async () => {
    setBooked(await api<Appointment>("/appointments", { method: "POST", body: { doctorId, startAt, reason: reason.trim() || undefined, ...who } }));
    window.scrollTo(0, 0);
  });
  const joinWaitlist = () => run(async () => {
    await api("/waitlist", { method: "POST", body: { doctorId, date, ...who } });
    setWaiting(dayKey);
  });

  if (booked) {
    return (
      <Shell roles={["patient"]} title={t("You're booked")}>
        <div className="stack" style={{ maxWidth: 600 }}>
          <section className="turn">
            <Slip no={booked.tokenNo} label={t("Your token")} />
            <div className="stack-sm">
              <p className="turn-head">{t("{day} at {time}", { day: longDay(booked.startAt), time: time12(booked.startAt) })}</p>
              <p>{list(booked.patient.bookedBy ? t("{name} with Dr {doctor}", { name: booked.patient.name, doctor: booked.doctor.name }) : t("Dr {doctor}", { doctor: booked.doctor.name }), booked.doctor.room)}</p>
              <p className="muted">{t("Booking number {n}", { n: booked.id })}</p>
            </div>
          </section>
          <p>{t("Come 10 minutes early and tell the front desk your token number. We'll remind you the day before and an hour before.")}</p>
          <p>{t("Can't come? Please cancel in My visits, so someone else can have the time.")}</p>
          <div className="row">
            <Link href="/patient" className="btn btn-primary">{t("Done")}</Link>
            <button className="btn" onClick={() => downloadCalendar(booked)}><CalendarDays size={20} aria-hidden />{t("Add to calendar")}</button>
            <button className="btn btn-plain" onClick={() => { setBooked(null); setStartAt(null); setReason(""); setRefresh((n) => n + 1); }}>{t("Book another")}</button>
          </div>
        </div>
      </Shell>
    );
  }

  return (
    <Shell roles={["patient"]} title={t("Book a visit")}>
      <div className="book">
        <div className="stack-lg">
          <section className="step">
            <h2>{t("Who is the visit for?")}</h2>
            <div className="chips">
              <button type="button" className="chip" aria-pressed={!memberId} onClick={() => setMemberId(null)}>{t("Me")}</button>
              {(family.data ?? []).map((m) => <button key={m.id} type="button" className="chip" aria-pressed={memberId === m.id} onClick={() => setMemberId(m.id)}>{m.name}</button>)}
              <button type="button" className="btn btn-plain" onClick={() => setAdding(true)}><Plus size={18} aria-hidden />{t("Add someone")}</button>
            </div>
          </section>
          <section className="step">
            <h2>{t("Which doctor?")}</h2>
            {doctors.error ? <Notice kind="error" action={<button className="btn btn-sm" onClick={doctors.reload}>{t("Try again")}</button>}>{doctors.error}</Notice> : !doctors.data ? <Loading rows={1} /> : doctors.data.length ? (
              <DoctorPicker doctors={doctors.data} value={doctorId} onChange={(id) => { setDoctorId(id); setDate(null); setStartAt(null); }} />
            ) : <Empty title={t("No doctors are taking bookings yet")}>{t("Please call the clinic.")}</Empty>}
          </section>
          {doctor && (
            <section className="step">
              <h2>{t("Which day?")}</h2>
              <DateStrip key={doctor.id} doctorId={doctor.id} value={date} refreshKey={refresh} onChange={(d) => { setDate(d); setStartAt(null); }} />
            </section>
          )}
          {doctor && date && (
            <section className="step">
              <h2>{t("What time on {day}?", { day: longDay(date) })}</h2>
              <SlotGrid doctorId={doctor.id} date={date} value={startAt} onChange={setStartAt} refreshKey={refresh} onLoaded={(s) => setCount({ key: dayKey, n: s.length })} />
              {full && (waiting === dayKey ? (
                <Notice kind="success">{t("You're on the waitlist for {day}. If a time opens, we'll message you and hold it for 30 minutes.", { day: longDay(date) })}</Notice>
              ) : (
                <div className="card stack">
                  <p><Rich text={t("**This day is full.** Join the waitlist and we'll offer you the first time that opens, or pick another day.")} /></p>
                  <div><button className="btn btn-primary" disabled={busy} onClick={joinWaitlist}>{t("Join the waitlist")}</button></div>
                </div>
              ))}
            </section>
          )}
        </div>
        <section className="summary card stack" ref={confirmRef} aria-label={t("Your booking")}>
          <h2>{t("Your booking")}</h2>
          <dl className="facts">
            <dt>{t("For")}</dt><dd>{member?.name ?? user?.name}</dd>
            <dt>{t("Doctor")}</dt><dd>{doctor ? t("Dr {doctor}", { doctor: doctor.name }) : <span className="muted">{t("Not chosen")}</span>}</dd>
            <dt>{t("Time")}</dt><dd>{startAt ? t("{day} at {time}", { day: longDay(startAt), time: time12(startAt) }) : <span className="muted">{t("Not chosen")}</span>}</dd>
            {doctor?.feePkr ? <><dt>{t("Fee")}</dt><dd>{t("{amount}, paid at the clinic", { amount: rs(doctor.feePkr) })}</dd></> : null}
          </dl>
          <div className="field">
            <label htmlFor="reason">{t("Reason for the visit")}</label>
            <textarea id="reason" dir="auto" rows={2} style={{ minHeight: 72 }} maxLength={255} placeholder={t("Fever for 3 days")} value={reason} onChange={(e) => setReason(e.target.value)} />
            <span className="hint">{t("Optional. Only the clinic sees this.")}</span>
          </div>
          <button className="btn btn-primary btn-lg btn-block" disabled={!startAt || busy} onClick={book}>{busy ? t("Booking…") : startAt ? t("Confirm booking") : t("Choose a time first")}</button>
        </section>
      </div>
      {adding && <AddFamilyDialog onClose={() => setAdding(false)} onAdded={(m) => { family.reload(); setMemberId(m.id); }} />}
    </Shell>
  );
}

export default function BookPage() {
  return <Suspense><BookVisit /></Suspense>;
}
