"use client";

import { Rich } from "@/lib/i18n";
import { list, t } from "@/lib/lang";
import { CalendarDays, CalendarSync, XCircle } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { MoveDialog } from "@/components/MoveDialog";
import { OfferCard, TurnCard } from "@/components/PatientCards";
import { Shell } from "@/components/Shell";
import { Confirm, Empty, Loading, Menu, Notice, Segmented, StatusBadge, Token, useToast } from "@/components/ui";
import { api, type MyVisit, type QueuePlace, type WaitlistEntry } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { downloadCalendar } from "@/lib/calendar";
import { dayLabel, longDay, nowLocal, relativeDay, time12 } from "@/lib/format";
import { useLive } from "@/lib/hooks";

const withWhom = (v: MyVisit) => (v.patient.bookedBy ? t("{name} with Dr {doctor}", { name: v.patient.name, doctor: v.doctor.name }) : t("Dr {doctor}", { doctor: v.doctor.name }));

export default function VisitsPage() {
  const { user } = useAuth();
  const on = user?.role === "patient";
  const toast = useToast();
  const visits = useLive<{ upcoming: MyVisit[]; past: MyVisit[] }>(on ? "/appointments/mine" : null, 15);
  const queue = useLive<QueuePlace[]>(on ? "/queue/mine" : null, 10);
  const waitlist = useLive<WaitlistEntry[]>(on ? "/waitlist/mine" : null, 15);
  const [tab, setTab] = useState<"upcoming" | "past">("upcoming");
  const [moving, setMoving] = useState<MyVisit | null>(null);
  const [cancelling, setCancelling] = useState<MyVisit | null>(null);
  const reload = () => { visits.reload(); waitlist.reload(); queue.reload(); };

  async function run(fn: () => Promise<unknown>, done: string) {
    try {
      await fn();
      toast.ok(done);
    } catch (e) {
      toast.fail(e);
    }
    reload();
  }

  const data = visits.data;
  const inClinic = (queue.data ?? []).filter((q) => q.appointment.status !== "booked");
  const upcoming = (data?.upcoming ?? []).filter((v) => v.status === "booked");
  const waiting = (waitlist.data ?? []).filter((w) => w.status === "waiting");
  const offers = (waitlist.data ?? []).filter((w) => w.status === "offered");

  return (
    <Shell roles={["patient"]} title={t("My visits")} actions={<Link href="/patient/book" className="btn btn-primary">{t("Book a visit")}</Link>}>
      <div className="stack">
        <div><Segmented label={t("Which visits")} value={tab} onChange={setTab} options={[{ value: "upcoming", label: t("Coming up") }, { value: "past", label: t("Past") }]} /></div>
        {visits.error && <Notice kind="error">{visits.error}</Notice>}
        {!data ? <Loading /> : tab === "upcoming" ? (
          <>
            {offers.map((o) => <OfferCard key={o.id} entry={o} onDone={reload} />)}
            {inClinic.map((p) => <TurnCard key={p.appointment.id} place={p} />)}
            {upcoming.length === 0 && inClinic.length === 0 && offers.length === 0 && waiting.length === 0 && (
              <div className="card"><Empty title={t("No visits booked")}><Link href="/patient/book" className="btn">{t("Book a visit")}</Link></Empty></div>
            )}
            {upcoming.map((v) => {
              const started = v.startAt <= nowLocal();
              return (
                <section key={v.id} className="card">
                  <div className="list-row" style={{ padding: 0 }}>
                    <Token no={v.tokenNo} />
                    <div className="grow">
                      <h2>{t("{day} at {time}", { day: relativeDay(v.startAt.slice(0, 10)), time: time12(v.startAt) })}</h2>
                      <p>{list(withWhom(v), v.doctor.room)}</p>
                      {started && <p className="muted small">{t("This time has started. If you're on your way, call the clinic.")}</p>}
                    </div>
                    <Menu label={t("More for {day}", { day: longDay(v.startAt) })} items={[
                      ...(started ? [] : [{ label: t("Change time"), icon: <CalendarSync size={18} aria-hidden />, onClick: () => setMoving(v) }]),
                      { label: t("Add to calendar"), icon: <CalendarDays size={18} aria-hidden />, onClick: () => downloadCalendar(v) },
                      ...(started ? [] : [{ label: t("Cancel visit"), icon: <XCircle size={18} aria-hidden />, danger: true, onClick: () => setCancelling(v) }]),
                    ]} />
                  </div>
                </section>
              );
            })}
            {waiting.map((w) => (
              <section key={w.id} className="card between">
                <div>
                  <h2>{t("Waitlist for {day}", { day: longDay(w.date) })}</h2>
                  <p className="muted">{t("{name} with Dr {doctor}. We'll message you if a time opens.", { name: w.patient.name, doctor: w.doctor.name })}</p>
                </div>
                <button className="btn btn-sm" onClick={() => run(() => api(`/waitlist/${w.id}`, { method: "DELETE" }), t("You've left the waitlist"))}>{t("Leave the waitlist")}</button>
              </section>
            ))}
          </>
        ) : data.past.length === 0 ? (
          <div className="card"><Empty title={t("No past visits yet")}>{t("After a visit, the doctor's advice shows here.")}</Empty></div>
        ) : (
          <div className="card list">
            {data.past.map((v) => (
              <div key={v.id} className="list-row" style={{ alignItems: "flex-start" }}>
                <div className="grow stack-sm">
                  <div>
                    <div className="strong">{list(`${dayLabel(v.startAt)} ${v.startAt.slice(0, 4)}`, time12(v.startAt))}</div>
                    <div className="muted">{list(withWhom(v), v.reason?.toLowerCase())}</div>
                  </div>
                  {v.advice && <div className="notice notice-info"><div><strong>{t("Doctor's advice")}</strong><p className="prewrap" dir="auto">{v.advice}</p></div></div>}
                  {v.followUpDate && <p><Rich text={t("Follow-up around **{day}**.", { day: longDay(v.followUpDate) })} /> <Link href={`/patient/book?doctor=${v.doctor.id}${v.patient.familyMemberId ? `&for=${v.patient.familyMemberId}` : ""}`}>{t("Book it")}</Link></p>}
                </div>
                <StatusBadge status={v.status === "booked" ? "no_show" : v.status} label={v.status === "booked" ? t("Not recorded") : undefined} />
              </div>
            ))}
          </div>
        )}
      </div>
      {moving && <MoveDialog visit={moving} onClose={() => setMoving(null)} onMoved={reload} />}
      {cancelling && (
        <Confirm danger title={t("Cancel this visit?")} yes={t("Cancel visit")} onClose={() => setCancelling(null)} onYes={() => run(() => api(`/appointments/${cancelling.id}/cancel`, { method: "PATCH" }), t("Visit cancelled"))}>
          {t("{name} with Dr {doctor}, {day} at {time}. Someone else will be able to take this time.", { name: cancelling.patient.name, doctor: cancelling.doctor.name, day: longDay(cancelling.startAt), time: time12(cancelling.startAt) })}
        </Confirm>
      )}
    </Shell>
  );
}
