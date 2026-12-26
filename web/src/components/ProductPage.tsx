"use client";

import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";
import { LangButton } from "@/lib/i18n";
import { t } from "@/lib/lang";
import { demoLink, productName } from "@/lib/product";
import { Brand } from "./Brand";
import { Screens, TurnDemo } from "./HomeParts";

/** Asks for a demo on WhatsApp. Without a number yet, it leads down the page instead. */
function DemoButton({ children }: { children?: ReactNode }) {
  const href = demoLink(t("Hello, I'd like to see {name} for my clinic.", { name: productName() }));
  return href ? <a href={href} className="btn btn-lg btn-paper">{t("Ask for a demo")}{children}</a> : <a href="#work" className="btn btn-lg btn-paper">{t("See what it does")}</a>;
}

/** Presents the system to clinics. */
export function ProductPage() {
  const name = productName();
  const work: [string, string, string][] = [
    [t("Whose turn is it?"), t("Someone calls out names, and everyone keeps asking."), t("The token lights up on the patient's phone and on the waiting-room screen.")],
    [t("Reminders"), t("Phone calls the day before, if there's time."), t("The app reminds the patient the day before and again an hour before.")],
    [t("A cancelled visit"), t("The time stays empty."), t("The next person on the waitlist is offered it, and it's held for them for 30 minutes.")],
    [t("The doctor is late"), t("The front desk explains it to each person."), t("One tap tells everyone still waiting their new time.")],
    [t("The end of the day"), t("Counting the register and the cash by hand."), t("Patients seen, fees and missed visits are already added up.")],
  ];
  const steps: [string, string][] = [
    [t("Book, call or walk in"), t("Patients book from their phone. The front desk adds callers and walk-ins to the same queue.")],
    [t("Wait at home"), t("The phone shows how many people are ahead and about when to go in.")],
    [t("Go in when the token lights up"), t("The phone and the waiting-room screen change together.")],
    [t("Take the advice home"), t("The doctor's advice and the follow-up date stay in the patient's account.")],
  ];
  const questions: [string, string][] = [
    [t("Do patients have to install an app?"), t("No. It works in the browser on any phone. Patients without a phone get a token from the front desk.")],
    [t("Can it carry our clinic's name?"), t("Yes. Your patients see your clinic's name, doctors, fees and hours.")],
    [t("Is it in Urdu?"), t("Everything the patient sees is in Urdu and English. The staff screens are in English.")],
    [t("Who can read the medical notes?"), t("Only the doctors who treat that patient can read the private findings. The front desk and the owner can't.")],
    [t("What do we need in the clinic?"), t("A computer or tablet with internet for the front desk and each doctor. A TV for the waiting room helps but isn't needed.")],
  ];
  return (
    <div className="home">
      <header className="home-nav">
        <div className="home-in">
          <Brand name={name} />
          <nav aria-label={t("Main")}>
            <a href="#work">{t("What it does")}</a>
            <a href="#how">{t("How it works")}</a>
            <a href="#team">{t("The screens")}</a>
          </nav>
          <div className="home-actions"><LangButton /></div>
        </div>
      </header>
      <main>
        <section className="hero">
          <div className="home-in">
            <div className="hero-text">
              <h1>{t("The clinic queue that runs itself")}</h1>
              <p>{t("{name} books visits, gives out tokens and tells patients when to come, so they wait at home and your front desk can look after people.", { name })}</p>
              <DemoButton><ArrowRight size={20} className="flip" aria-hidden /></DemoButton>
            </div>
            <TurnDemo />
          </div>
        </section>
        <section className="home-in home-section" id="work">
          <h2>{t("The work it takes off your front desk")}</h2>
          <table className="versus">
            <thead><tr><td /><th scope="col">{t("By hand")}</th><th scope="col">{t("With {name}", { name })}</th></tr></thead>
            <tbody>{work.map(([what, before, after]) => <tr key={what}><th scope="row">{what}</th><td data-label={t("By hand")}>{before}</td><td data-label={t("With {name}", { name })}>{after}</td></tr>)}</tbody>
          </table>
        </section>
        <section className="home-steps" id="how">
          <div className="home-in home-section">
            <h2>{t("What the patient does")}</h2>
            <ol>{steps.map(([head, body], i) => <li key={head}><span className="token num" aria-hidden>{i + 1}</span><h3>{head}</h3><p>{body}</p></li>)}</ol>
          </div>
        </section>
        <section className="home-in home-section" id="team">
          <h2>{t("One queue, and everyone sees their part of it")}</h2>
          <Screens />
        </section>
        <section className="home-in home-section home-faq">
          <h2>{t("Questions from clinics")}</h2>
          <div>{questions.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
        </section>
      </main>
      <footer className="home-foot">
        <div className="home-in">
          <div className="home-last"><h2>{t("Give your patients their time back")}</h2><DemoButton /></div>
          <div className="home-small"><Brand onInk name={name} /><p>{t("Queue and booking system for clinics")}</p></div>
        </div>
      </footer>
    </div>
  );
}
