"use client";

import { Brand } from "@/components/Brand";
import { Token } from "@/components/ui";
import type { DisplayDoctor } from "@/lib/api";
import { longDay, time12, todayLocal } from "@/lib/format";
import { useLive } from "@/lib/hooks";

/** For a TV in the waiting room. Shows token numbers only, never names. */
export default function WaitingRoom() {
  const { data, error } = useLive<{ now: string; doctors: DisplayDoctor[] }>("/queue/display", 4);
  const doctors = (data?.doctors ?? []).filter((d) => d.state !== "off");
  return (
    <main className="wall">
      <h1 className="sr-only">Now being seen</h1>
      <header className="wall-head"><Brand onInk /><span className="num">{longDay(todayLocal())}{data ? `, ${time12(data.now)}` : ""}</span></header>
      {error && <p role="alert">Reconnecting. The numbers may be out of date.</p>}
      <div className="wall-grid">
        {doctors.map((d) => (
          <section key={d.doctorId} className="wall-doc">
            <div><h2>Dr {d.name}</h2><p>{[d.specialty, d.room].filter(Boolean).join(", ")}</p></div>
            {/* The key makes the lamp pulse again whenever a new token is called. */}
            <div key={d.nowToken ?? "none"} className={`wall-now num ${d.nowToken ? "lit-pulse" : "idle"}`} aria-live="polite">
              {d.nowToken ? <>Now <span lang="ur">ابھی</span><b>{d.nowToken}</b></> : <>{d.state === "later" ? `In from ${time12(d.opensAt!)}` : d.state === "done" ? "Finished for today" : "Next patient soon"}</>}
            </div>
            <div className="wall-next">{d.nextTokens.length ? <><span>Next <span lang="ur">اگلا</span></span> {d.nextTokens.map((n, i) => <Token key={`${n}-${i}`} no={n} />)}</> : <p>Nobody waiting</p>}{d.delayMinutes > 0 && <p>Running about {d.delayMinutes} minutes late</p>}</div>
          </section>
        ))}
        {data && doctors.length === 0 && <p>No doctors are in today.</p>}
      </div>
    </main>
  );
}
