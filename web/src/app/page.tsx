"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { doctorState } from "@/components/AuthFrame";
import { Brand } from "@/components/Brand";
import { Screens, TurnDemo } from "@/components/HomeParts";
import { ProductPage } from "@/components/ProductPage";
import { Loading, Notice, Token } from "@/components/ui";
import type { DisplayDoctor, Doctor } from "@/lib/api";
import { HOME_FOR_ROLE, useAuth } from "@/lib/auth";
import { daysLine, rs } from "@/lib/format";
import { useLive } from "@/lib/hooks";
import { LangButton } from "@/lib/i18n";
import { list, t, tx } from "@/lib/lang";
import { LANDING_ONLY } from "@/lib/product";

const PHONE = process.env.NEXT_PUBLIC_CLINIC_PHONE;
const ADDRESS = process.env.NEXT_PUBLIC_CLINIC_ADDRESS;
const HOURS = process.env.NEXT_PUBLIC_CLINIC_HOURS;

function DoctorsNow() {
  const doctors = useLive<Doctor[]>("/doctors", 0);
  const board = useLive<{ doctors: DisplayDoctor[] }>("/queue/display", 15);
  if (doctors.error) return <Notice kind="error" action={<button className="btn btn-sm" onClick={doctors.reload}>{t("Try again")}</button>}>{doctors.error}</Notice>;
  if (!doctors.data) return <Loading rows={3} />;
  return (
    <ul className="roster">
      {doctors.data.map((d) => {
        const live = board.data?.doctors.find((x) => x.doctorId === d.id);
        return (
          <li key={d.id}>
            <Token no={live?.nowToken ?? null} status={live?.nowToken ? "with_doctor" : undefined} />
            <div className="roster-who"><h3>{t("Dr {doctor}", { doctor: d.name })}</h3><p>{tx(d.specialty)}</p></div>
            <p className="roster-state">{live ? doctorState(live) : ""}</p>
            <p className="muted">{list(daysLine(d.workingDays), !!d.feePkr && rs(d.feePkr))}</p>
            <Link className="btn" href={`/patient/book?doctor=${d.id}`} aria-label={t("Book Dr {doctor}", { doctor: d.name })}>{t("Book")}</Link>
          </li>
        );
      })}
    </ul>
  );
}

function ClinicHome() {
  const { user } = useAuth();
  const steps: [string, string][] = [
    [t("Book in about a minute"), t("Choose the doctor, the day and a free time. Book for your children or parents from the same account.")],
    [t("Wait at home, not in the queue"), t("Your phone shows how many people are ahead of you and about when you'll go in.")],
    [t("Go in when your token lights up"), t("The waiting-room screen and your phone show the same number at the same time.")],
    [t("Read the advice again at home"), t("What the doctor advised, your medicines and the follow-up date stay in your account.")],
  ];
  const questions: [string, string][] = [
    [t("Do I need to install an app?"), t("No. You can book in the browser on any phone or computer. You can also walk in or call, and the front desk gives you a token.")],
    [t("Can I book for my children or parents?"), t("Yes. Add them to your account once, then choose who the visit is for.")],
    [t("What if the day is full?"), t("Join the waitlist. If someone cancels, we offer you the time and hold it for 30 minutes.")],
    [t("What if the doctor is running late?"), t("The expected time on your phone moves with the queue, so you can leave home later.")],
    [t("Who can see my medical notes?"), t("The doctor's private findings are only for doctors who treat you. You see the advice. The front desk sees your bookings and payments, not the notes.")],
  ];
  return (
    <div className="home">
      <header className="home-nav">
        <div className="home-in">
          <Brand />
          <nav aria-label={t("Main")}>
            <a href="#doctors">{t("Doctors")}</a>
            <a href="#how">{t("How it works")}</a>
            <a href="#team">{t("For the team")}</a>
          </nav>
          <div className="home-actions">
            <LangButton />
            <Link href={user ? HOME_FOR_ROLE[user.role] : "/login"} className="btn btn-sm btn-primary">{user ? t("Open my page") : t("Sign in")}</Link>
          </div>
        </div>
      </header>
      <main>
        <section className="hero">
          <div className="home-in">
            <div className="hero-text">
              <h1>{t("Know your turn before you leave home")}</h1>
              <p>{t("Book a time, get your token number, and follow the queue from your phone.")}</p>
              <Link href="/patient/book" className="btn btn-lg btn-paper">{t("Book a visit")}<ArrowRight size={20} className="flip" aria-hidden /></Link>
            </div>
            <TurnDemo />
          </div>
        </section>
        <section className="home-in home-section" id="doctors">
          <h2>{t("Our doctors")}</h2>
          <p className="home-lead">{t("Who is in, who is running late and how many are waiting, right now.")}</p>
          <DoctorsNow />
        </section>
        <section className="home-steps" id="how">
          <div className="home-in home-section">
            <h2>{t("How a visit goes")}</h2>
            <ol>
              {steps.map(([head, body], i) => <li key={head}><span className="token num" aria-hidden>{i + 1}</span><h3>{head}</h3><p>{body}</p></li>)}
            </ol>
          </div>
        </section>
        <section className="home-in home-section" id="team">
          <h2>{t("One queue, and everyone sees their part of it")}</h2>
          <Screens />
        </section>
        <section className="home-in home-section home-faq">
          <h2>{t("Before you book")}</h2>
          <div>{questions.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
        </section>
      </main>
      <footer className="home-foot">
        <div className="home-in">
          <div className="home-last">
            <h2>{t("See the doctor without sitting in the queue")}</h2>
            <Link href="/patient/book" className="btn btn-lg btn-paper">{t("Book a visit")}</Link>
          </div>
          <div className="home-small">
            <Brand onInk />
            {(ADDRESS || HOURS || PHONE) && <address>{ADDRESS && <span dir="auto">{ADDRESS}</span>}{HOURS && <span dir="auto">{HOURS}</span>}{PHONE && <a href={`tel:${PHONE.replace(/[^\d+]/g, "")}`}><bdi>{PHONE}</bdi></a>}</address>}
            <nav aria-label={t("For the team")}><Link href="/login?staff">{t("Staff sign in")}</Link><Link href="/display">{t("Waiting-room screen")}</Link></nav>
          </div>
        </div>
      </footer>
    </div>
  );
}

/** The clinic's own home page, or the page that presents the product when only that is online. */
export default LANDING_ONLY ? ProductPage : ClinicHome;
