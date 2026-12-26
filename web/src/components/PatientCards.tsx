"use client";

import { useState } from "react";
import { api, type QueuePlace, type WaitlistEntry } from "@/lib/api";
import { longDay, minutesLeft, time12 } from "@/lib/format";
import { Rich } from "@/lib/i18n";
import { list, t } from "@/lib/lang";
import { Slip, useToast } from "./ui";

/** Today's visit: the token, and what to do or expect next. */
export function TurnCard({ place }: { place: QueuePlace }) {
  const a = place.appointment;
  const room = a.doctor.room ?? t("the doctor's room");
  const now = a.status === "with_doctor";
  const head = now
    ? a.patient.bookedBy ? t("It's {name}'s turn. Go to {room}.", { name: a.patient.name, room }) : t("It's your turn. Go to {room}.", { room })
    : a.status === "checked_in"
      ? place.ahead === 0 ? t("You're next") : place.ahead === 1 ? t("1 person ahead of you") : t("{n} people ahead of you", { n: place.ahead })
      : t("Today at {time}", { time: time12(a.startAt) });
  const nowSeeing = place.nowToken ? t("Token {n} is with the doctor now.", { n: place.nowToken }) : "";
  return (
    <section className={`turn ${now ? "lit lit-pulse" : ""}`} aria-live="polite">
      <Slip no={a.tokenNo} lit={now} />
      <div className="stack-sm">
        <p className="turn-head">{head}</p>
        <p>{list(a.patient.bookedBy && a.patient.name, t("Dr {doctor}", { doctor: a.doctor.name }), !now && a.doctor.room)}</p>
        {a.status === "checked_in" && place.expectedAt && (
          <p className="muted"><Rich text={[t("Expected around **{time}**.", { time: time12(place.expectedAt) }), nowSeeing, t("We'll message you when it's time.")].filter(Boolean).join(" ")} /></p>
        )}
        {a.status === "booked" && (
          <p className="muted">
            {place.delayMinutes > 0 && <strong style={{ color: "var(--danger)" }}>{t("The doctor is running about {n} minutes late.", { n: place.delayMinutes })} </strong>}
            {t("Come 10 minutes early and tell the front desk your token number.")} {nowSeeing}
          </p>
        )}
      </div>
    </section>
  );
}

/** A slot held for someone on the waitlist. */
export function OfferCard({ entry, onDone }: { entry: WaitlistEntry; onDone: () => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const at = entry.offeredStartAt!;
  async function answer(kind: "accept" | "decline") {
    setBusy(true);
    try {
      await api(`/waitlist/${entry.id}/${kind}`, { method: "POST" });
      toast.ok(kind === "accept" ? t("Booked for {day} at {time}", { day: longDay(at), time: time12(at) }) : t("Passed on to the next person"));
    } catch (e) {
      toast.fail(e);
    }
    setBusy(false);
    onDone();
  }
  return (
    <section className="card offer stack" aria-live="polite">
      <div>
        <h2>{t("A time opened up with Dr {doctor}", { doctor: entry.doctor.name })}</h2>
        <p style={{ marginTop: 4 }}><Rich text={t("{name}, **{day} at {time}**. It's yours for the next {n} minutes.", { name: entry.patient.name, day: longDay(at), time: time12(at), n: minutesLeft(entry.offerExpiresAt!) })} /></p>
      </div>
      <div className="row">
        <button className="btn btn-primary" disabled={busy} onClick={() => answer("accept")}>{t("Take this time")}</button>
        <button className="btn" disabled={busy} onClick={() => answer("decline")}>{t("No thanks")}</button>
      </div>
    </section>
  );
}
