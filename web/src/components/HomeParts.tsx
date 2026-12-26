"use client";

import Image from "next/image";
import { useState } from "react";
import deskScreen from "@/assets/home/desk.webp";
import doctorScreen from "@/assets/home/doctor.webp";
import ownerScreen from "@/assets/home/owner.webp";
import patientScreen from "@/assets/home/patient.webp";
import roomScreen from "@/assets/home/room.webp";
import { t } from "@/lib/lang";
import { Segmented } from "./ui";

const MINE = 14;

/** The whole idea in one try: press the button and watch your number come up. */
export function TurnDemo() {
  const [now, setNow] = useState(11);
  const [pressed, setPressed] = useState(false);
  const ahead = MINE - now - 1;
  const mine = now === MINE;
  return (
    <div className="ticket-side">
      <div className={`ticket num ${mine ? "lit" : ""}`} key={mine ? "called" : "waiting"} data-print={pressed ? undefined : ""}>
        <span className="ticket-label">{t("Your token")}</span>
        <span className="ticket-no">{MINE}</span>
        <span className="ticket-line" aria-live="polite">{mine ? t("It's your turn. Go to {room}.", { room: "Room 1" }) : ahead === 0 ? t("You're next") : ahead === 1 ? t("1 person ahead of you") : t("{n} people ahead of you", { n: ahead })}</span>
      </div>
      <div className="ticket-queue">
        <ol aria-label={t("An example queue")}>
          {[11, 12, 13, 14].map((n) => <li key={n} className={`num ${n === now ? "now" : n < now ? "past" : ""}`} aria-current={n === now ? "step" : undefined}>{n}</li>)}
        </ol>
        <button type="button" className="btn btn-ink" onClick={() => { setPressed(true); setNow(mine ? 11 : now + 1); }}>{mine ? t("Start again") : t("See how it works: call the next patient")}</button>
      </div>
    </div>
  );
}

// Imported, not linked by name, so a new picture gets a new address and no browser keeps the old one.
const PICTURE = { desk: deskScreen, doctor: doctorScreen, patient: patientScreen, owner: ownerScreen, room: roomScreen };
type Screen = "patient" | "desk" | "doctor" | "owner" | "room";
export function Screens() {
  const [on, setOn] = useState<Screen>("desk");
  const text: Record<Screen, [string, string]> = {
    patient: [t("Everything about a visit in one place"), t("Book, change or cancel. See your place in the queue, your messages and the doctor's advice, in English or Urdu.")],
    desk: [t("The whole queue in one list"), t("Who is with the doctor, who is waiting and who is still to come. Each patient has one button for the next step.")],
    doctor: [t("The history beside the note"), t("The patient in the room, what happened before and today's note on one screen. Private findings stay with the doctors.")],
    owner: [t("The day in four numbers"), t("Patients seen, fees, waiting time and missed visits, for today, the last 7 days or the last 30.")],
    room: [t("Easy to read from the back row"), t("The token being called, for every doctor, on any TV with a browser.")],
  };
  return (
    <>
      <Segmented<Screen> label={t("Choose a screen")} value={on} onChange={setOn} options={[
        { value: "desk", label: t("Front desk") },
        { value: "doctor", label: t("Doctor") },
        { value: "patient", label: t("Patient") },
        { value: "room", label: t("Waiting room") },
        { value: "owner", label: t("Owner") },
      ]} />
      <div className="screen" aria-live="polite">
        <div><h3>{text[on][0]}</h3><p>{text[on][1]}</p></div>
        <Image key={on} src={PICTURE[on]} sizes="(max-width: 960px) 200vw, 1180px" alt={text[on][0]} />
        <small>{t("The people shown here are made up.")}</small>
      </div>
    </>
  );
}
