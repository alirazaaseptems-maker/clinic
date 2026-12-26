"use client";

import type { ReactNode } from "react";
import { type DisplayDoctor } from "@/lib/api";
import { time12 } from "@/lib/format";
import { useLive } from "@/lib/hooks";
import { LangButton } from "@/lib/i18n";
import { list, t } from "@/lib/lang";
import { Brand } from "./Brand";
import { Token } from "./ui";

export function doctorState(d: DisplayDoctor): string {
  const late = d.delayMinutes > 0 && t("running about {n} min late", { n: d.delayMinutes });
  const waiting = d.waiting > 0 && t("{n} waiting", { n: d.waiting });
  if (d.nowToken) return list(t("Seeing token {n}", { n: d.nowToken }), waiting, late);
  if (d.state === "open") return list(waiting || t("In now, nobody waiting"), late);
  if (d.state === "later") return list(t("In from {time}", { time: time12(d.opensAt!) }), late);
  return d.state === "done" ? t("Finished for today") : t("Not in today");
}

/** Sign-in pages: the form, beside what is happening at the clinic right now. */
export function AuthFrame({ children }: { children: ReactNode }) {
  const { data } = useLive<{ doctors: DisplayDoctor[] }>("/queue/display", 15);
  return (
    <div className="auth">
      <section className="auth-side">
        <Brand onInk href="/login" />
        <div>
          <h1>{t("Know your turn before you leave home")}</h1>
          <p className="lead">{t("Book a time, get your token number, and follow the queue from your phone.")}</p>
        </div>
        <div className="live">
          {data && data.doctors.length > 0 && (
            <>
              <h2>{t("At the clinic now")}</h2>
              {data.doctors.map((d) => (
                <div key={d.doctorId} className="live-row">
                  <Token no={d.nowToken} status={d.nowToken ? "with_doctor" : undefined} />
                  <div>
                    <h3>{t("Dr {doctor}", { doctor: d.name })}</h3>
                    <p>{doctorState(d)}</p>
                  </div>
                </div>
              ))}
            </>
          )}
        </div>
      </section>
      <main className="auth-main">
        <div className="auth-box">
          <div className="auth-top"><Brand href="/login" /><LangButton /></div>
          {children}
        </div>
      </main>
    </div>
  );
}
