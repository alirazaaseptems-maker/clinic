"use client";

import { MonitorPlay, Search, UserPlus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { DayNav } from "@/components/DayNav";
import { DelayButton } from "@/components/DelayButton";
import { QueueList } from "@/components/QueueList";
import { Shell } from "@/components/Shell";
import { Empty, Loading, Notice, Segmented, Token, useToast } from "@/components/ui";
import { api, type Appointment, type DisplayDoctor } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { longDay, time12, todayLocal } from "@/lib/format";
import { useLive } from "@/lib/hooks";

type Tab = "arriving" | "waiting" | "done" | "cancelled";
const TAB_OF: Record<string, Tab> = { booked: "arriving", checked_in: "waiting", with_doctor: "waiting", completed: "done", no_show: "done", cancelled: "cancelled" };
const NONE: Record<Tab, [string, string]> = {
  arriving: ["Nobody left to arrive", "New bookings for this day show here."],
  waiting: ["Nobody is waiting", "Check people in when they arrive, and they'll move here."],
  done: ["No finished visits yet", "Visits the doctor finishes move here, ready for the fee."],
  cancelled: ["No cancelled visits", ""],
};

export default function DeskQueue() {
  const { user } = useAuth();
  const toast = useToast();
  const staff = user?.role === "reception" || user?.role === "owner";
  const today = todayLocal();
  const [date, setDate] = useState(today);
  const [doctorId, setDoctorId] = useState(0);
  const [tab, setTab] = useState<Tab>("arriving");
  const [q, setQ] = useState("");
  const [calling, setCalling] = useState(false);
  const isToday = date === today;
  const day = useLive<Appointment[]>(staff ? `/appointments/day?date=${date}` : null, 10);
  const board = useLive<{ doctors: DisplayDoctor[] }>(staff && isToday ? "/queue/display" : null, 10);
  const reload = () => { day.reload(); board.reload(); };

  const all = day.data ?? [];
  const mine = all.filter((a) => !doctorId || a.doctor.id === doctorId);
  const count = (t: Tab) => mine.filter((a) => TAB_OF[a.status] === t).length;
  const term = q.trim().toLowerCase();
  const digits = term.replace(/\D/g, "");
  // Searching looks through the whole day, whichever tab is open.
  const shown = term
    ? mine.filter((a) => a.patient.name.toLowerCase().includes(term) || (a.patient.bookedBy ?? "").toLowerCase().includes(term) || (digits.length > 2 && a.patient.phone.includes(digits)) || String(a.tokenNo) === term)
    : mine.filter((a) => TAB_OF[a.status] === tab);
  const busyDoctors = new Set(all.filter((a) => a.status === "with_doctor").map((a) => a.doctor.id));
  const doctors = [...new Map(all.map((a) => [a.doctor.id, a.doctor.name])).entries()];

  async function callNext(d: DisplayDoctor) {
    setCalling(true);
    try {
      const a = await api<Appointment>(`/queue/next?doctorId=${d.doctorId}`, { method: "POST" });
      toast.ok(`Token ${a.tokenNo}, ${a.patient.name}, sent to Dr ${d.name}`);
    } catch (e) {
      toast.fail(e);
    }
    reload();
    setCalling(false);
  }

  return (
    <Shell roles={["reception", "owner"]} title={isToday ? "Today's queue" : longDay(date)} actions={
      <div className="row">
        <Link href="/display" target="_blank" className="btn desktop-only"><MonitorPlay size={20} aria-hidden />Waiting-room screen</Link>
        <Link href="/desk/book" className="btn btn-primary"><UserPlus size={20} aria-hidden />Add a patient</Link>
      </div>
    }>
      <div className="stack">
        {isToday && board.data && (
          <div className="lanes">
            {board.data.doctors.filter((d) => d.state !== "off" || all.some((a) => a.doctor.id === d.doctorId)).map((d) => {
              const current = all.find((a) => a.doctor.id === d.doctorId && a.status === "with_doctor");
              return (
                <section key={d.doctorId} className={`lane ${d.state === "done" ? "lane-off" : ""}`} aria-label={`Dr ${d.name}`}>
                  <div><h2>Dr {d.name}</h2><p className="muted small">{d.room ?? d.specialty}</p></div>
                  <div className="lane-now">
                    <Token no={d.nowToken} status={d.nowToken ? "with_doctor" : undefined} />
                    <div>
                      <div className="strong">{current?.patient.name ?? (d.state === "done" ? "Finished for today" : d.state === "later" ? `In from ${time12(d.opensAt!)}` : "Free now")}</div>
                      <div className="muted small">{current ? "With the doctor. " : ""}{d.waiting ? `${d.waiting} waiting` : "Nobody waiting"}</div>
                    </div>
                  </div>
                  {d.state !== "done" && (
                    <div className="row">
                      {!current && d.waiting > 0 && <button className="btn btn-sm btn-primary" disabled={calling} onClick={() => callNext(d)}>Send in token {d.nextTokens[0]}</button>}
                      <DelayButton doctorId={d.doctorId} name={d.name} minutes={d.delayMinutes} onSaved={reload} />
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}
        <div className="between">
          <DayNav date={date} onChange={setDate} />
          <div className="row grow filters" style={{ justifyContent: "flex-end" }}>
            {(doctors.length > 1 || doctorId > 0) && (
              <select className="input" style={{ minHeight: 44 }} aria-label="Doctor" value={doctorId} onChange={(e) => setDoctorId(Number(e.target.value))}>
                <option value={0}>All doctors</option>
                {doctors.map(([id, name]) => <option key={id} value={id}>Dr {name}</option>)}
              </select>
            )}
            <div className="search grow" style={{ maxWidth: 340, minWidth: 200 }}>
              <Search size={18} aria-hidden />
              <input type="search" aria-label="Find a patient" placeholder="Name, phone or token" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
          </div>
        </div>
        {!term && (
          <div>
            <Segmented<Tab> label="Show" value={tab} onChange={setTab} options={[
              { value: "arriving", label: isToday ? "Still to arrive" : "Booked", count: count("arriving") },
              { value: "waiting", label: "At the clinic", count: count("waiting") },
              { value: "done", label: "Finished", count: count("done") },
              { value: "cancelled", label: "Cancelled", count: count("cancelled") },
            ]} />
          </div>
        )}
        {day.error && <Notice kind="error">{day.error}</Notice>}
        {!day.data ? <Loading rows={4} /> : shown.length === 0 ? (
          <div className="card">{term ? <Empty title={`No match for "${q.trim()}" on this day`}><Link href="/desk/book" className="btn">Add a patient</Link></Empty> : <Empty title={NONE[tab][0]}>{NONE[tab][1]}</Empty>}</div>
        ) : <QueueList list={shown} showDoctor={!doctorId} busyDoctors={busyDoctors} onChanged={reload} />}
      </div>
    </Shell>
  );
}
