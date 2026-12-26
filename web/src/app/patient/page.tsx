"use client";

import { Rich } from "@/lib/i18n";
import { list, t, tx } from "@/lib/lang";
import { CalendarPlus, ChevronRight } from "lucide-react";
import Link from "next/link";
import { doctorState } from "@/components/AuthFrame";
import { OfferCard, TurnCard } from "@/components/PatientCards";
import { Shell } from "@/components/Shell";
import { Empty, Loading, Notice, Token } from "@/components/ui";
import type { DisplayDoctor, MyVisit, QueuePlace, WaitlistEntry } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { addDays, longDay, relativeDay, time12, todayLocal } from "@/lib/format";
import { useLive } from "@/lib/hooks";

export default function PatientHome() {
  const { user } = useAuth();
  const on = user?.role === "patient";
  const visits = useLive<{ upcoming: MyVisit[]; past: MyVisit[] }>(on ? "/appointments/mine" : null, 15);
  const queue = useLive<QueuePlace[]>(on ? "/queue/mine" : null, 10);
  const waitlist = useLive<WaitlistEntry[]>(on ? "/waitlist/mine" : null, 15);
  const clinic = useLive<{ doctors: DisplayDoctor[] }>("/queue/display", 15);

  const today = todayLocal();
  const reloadAll = () => { visits.reload(); queue.reload(); waitlist.reload(); };
  const offers = (waitlist.data ?? []).filter((w) => w.status === "offered");
  const later = (visits.data?.upcoming ?? []).filter((v) => v.startAt.slice(0, 10) > today);
  // A follow-up the doctor asked for, close to its date and not booked yet.
  const due = (visits.data?.past ?? []).find(
    (v) => v.followUpDate && v.followUpDate >= addDays(today, -21) && v.followUpDate <= addDays(today, 14) &&
      !visits.data!.upcoming.some((u) => u.doctor.id === v.doctor.id && u.patient.familyMemberId === v.patient.familyMemberId),
  );

  return (
    <Shell roles={["patient"]} title={t("Assalam o alaikum, {name}", { name: user?.name.split(" ")[0] ?? "" })} actions={<Link href="/patient/book" className="btn btn-primary btn-lg"><CalendarPlus size={20} aria-hidden />{t("Book a visit")}</Link>}>
      <div className="stack-lg">
        {visits.error && <Notice kind="error">{visits.error}</Notice>}
        {(offers.length > 0 || (queue.data ?? []).length > 0) && (
          <div className="stack">
            {(queue.data ?? []).map((p) => <TurnCard key={p.appointment.id} place={p} />)}
            {offers.map((o) => <OfferCard key={o.id} entry={o} onDone={reloadAll} />)}
          </div>
        )}
        {due && (
          <Notice action={<Link className="btn btn-sm" href={`/patient/book?doctor=${due.doctor.id}${due.patient.familyMemberId ? `&for=${due.patient.familyMemberId}` : ""}`}>{t("Book it")}</Link>}>
            <Rich text={due.patient.bookedBy ? t("Dr {doctor} asked to see {name} again around **{day}**.", { doctor: due.doctor.name, name: due.patient.name, day: longDay(due.followUpDate!) }) : t("Dr {doctor} asked to see you again around **{day}**.", { doctor: due.doctor.name, day: longDay(due.followUpDate!) })} />
          </Notice>
        )}
        <div className="home-cols">
        <section className="stack-sm">
          <div className="between">
            <h2>{t("Coming up")}</h2>
            <Link href="/patient/visits">{t("All visits")}</Link>
          </div>
          <div className="card">
            {!visits.data ? <Loading rows={2} /> : later.length === 0 ? (
              <Empty title={queue.data?.length ? t("Nothing booked after today") : t("No visits booked")}>
                <span>{t("Pick a doctor and a free time. It takes about a minute.")}</span>
                <Link href="/patient/book" className="btn">{t("Book a visit")}</Link>
              </Empty>
            ) : (
              <div className="list">
                {later.slice(0, 4).map((v) => (
                  <Link key={v.id} href="/patient/visits" className="list-row" style={{ color: "inherit", textDecoration: "none" }}>
                    <Token no={v.tokenNo} />
                    <div className="grow">
                      <div className="strong">{t("{day} at {time}", { day: relativeDay(v.startAt.slice(0, 10)), time: time12(v.startAt) })}</div>
                      <div className="muted">{v.patient.bookedBy ? t("{name} with Dr {doctor}", { name: v.patient.name, doctor: v.doctor.name }) : t("Dr {doctor}", { doctor: v.doctor.name })}</div>
                    </div>
                    <ChevronRight size={20} className="muted flip" aria-hidden />
                  </Link>
                ))}
              </div>
            )}
          </div>
        </section>
        <section className="stack-sm">
          <h2>{t("At the clinic now")}</h2>
          <div className="card list">
            {(clinic.data?.doctors ?? []).map((d) => (
              <div key={d.doctorId} className="list-row">
                <Token no={d.nowToken} status={d.nowToken ? "with_doctor" : undefined} />
                <div className="grow">
                  <div className="strong">{t("Dr {doctor}", { doctor: d.name })}</div>
                  <div className="muted">{list(tx(d.specialty), doctorState(d))}</div>
                </div>
                <Link className="btn btn-sm" href={`/patient/book?doctor=${d.doctorId}`} aria-label={t("Book Dr {doctor}", { doctor: d.name })}>{t("Book")}</Link>
              </div>
            ))}
          </div>
        </section>
        </div>
      </div>
    </Shell>
  );
}
