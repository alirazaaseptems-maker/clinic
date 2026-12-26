"use client";

import { MonitorPlay, Search, UserPlus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { DayNav } from "@/components/DayNav";
import { DelayButton } from "@/components/DelayButton";
import { BookingForm } from "@/components/BookingForm";
import { QueueList } from "@/components/QueueList";
import { Shell } from "@/components/Shell";
import { Dialog, Empty, Loading, Notice, Segmented } from "@/components/ui";
import { type Appointment, type DisplayDoctor } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { longDay, time12, todayLocal } from "@/lib/format";
import { useLive } from "@/lib/hooks";

type Tab = "queue" | "done" | "cancelled";
const TABS: Tab[] = ["queue", "done", "cancelled"];
const TAB_OF: Record<string, Tab> = { booked: "queue", checked_in: "queue", with_doctor: "queue", completed: "done", no_show: "done", cancelled: "cancelled" };
// The queue reads top to bottom: in the room, waiting, then still to come.
const PLACE: Record<string, number> = { with_doctor: 0, checked_in: 1, booked: 2 };
const NONE: Record<Tab, [string, string]> = {
  queue: ["The queue is empty", "Bookings for this day show here."],
  done: ["Nobody has finished yet", "Finished visits move here, ready for the fee."],
  cancelled: ["No cancelled visits", ""],
};

/** What a doctor is doing now, in a few words. */
function nowLine(d: DisplayDoctor): string {
  const waiting = d.waiting ? `${d.waiting} waiting` : "nobody waiting";
  if (d.state === "done" && !d.nowToken) return "Finished for today";
  if (d.state === "later" && !d.waiting) return `In from ${time12(d.opensAt!)}`;
  return `${d.nowToken ? `Seeing token ${d.nowToken}` : "Free now"}, ${waiting}`;
}

export default function DeskQueue() {
  const { user } = useAuth();
  const staff = user?.role === "reception" || user?.role === "owner";
  const today = todayLocal();
  const [date, setDate] = useState(today);
  const [doctorId, setDoctorId] = useState(0);
  const [tab, setTab] = useState<Tab>("queue");
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const isToday = date === today;
  const day = useLive<Appointment[]>(staff ? `/appointments/day?date=${date}` : null, 10);
  const board = useLive<{ doctors: DisplayDoctor[] }>(staff && isToday ? "/queue/display" : null, 10);
  const reload = () => { day.reload(); board.reload(); };

  const all = day.data ?? [];
  const mine = all.filter((a) => !doctorId || a.doctor.id === doctorId);
  const count = (t: Tab) => mine.filter((a) => TAB_OF[a.status] === t).length;
  const term = q.trim().toLowerCase();
  const digits = term.replace(/\D/g, "");
  // Searching looks through the whole day at once.
  const matches = mine.filter((a) => a.patient.name.toLowerCase().includes(term) || (a.patient.bookedBy ?? "").toLowerCase().includes(term) || (digits.length > 2 && a.patient.phone.includes(digits)) || String(a.tokenNo) === term);
  const busyDoctors = new Set(all.filter((a) => a.status === "with_doctor").map((a) => a.doctor.id));
  const name = (t: Tab) => ({ queue: isToday ? "In the queue" : "Booked", done: "Finished", cancelled: "Cancelled" })[t];
  const shown = term ? matches : mine.filter((a) => TAB_OF[a.status] === tab).sort((a, b) => (PLACE[a.status] ?? 0) - (PLACE[b.status] ?? 0));
  const doctors = (board.data?.doctors ?? []).filter((d) => d.state !== "off" || all.some((a) => a.doctor.id === d.doctorId));
  const picked = doctors.find((d) => d.doctorId === doctorId);
  const only = doctors.length === 1 ? doctors[0] : undefined;

  return (
    <Shell roles={["reception", "owner"]} title={isToday ? "Today's queue" : longDay(date)} actions={
      <div className="row">
        {isToday && only && only.state !== "done" && <DelayButton doctorId={only.doctorId} name={only.name} minutes={only.delayMinutes} onSaved={reload} />}
        <Link href="/display" target="_blank" className="btn btn-plain desktop-only"><MonitorPlay size={20} aria-hidden />Waiting-room screen</Link>
        <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}><UserPlus size={20} aria-hidden />Add a patient</button>
      </div>
    }>
      <div className="stack">
        {isToday && doctors.length > 1 && (
          <div className="doctor-bar" role="group" aria-label="Show one doctor">
            {doctors.map((d) => (
              <button key={d.doctorId} type="button" aria-pressed={doctorId === d.doctorId} onClick={() => setDoctorId(doctorId === d.doctorId ? 0 : d.doctorId)}>
                <span className="strong">Dr {d.name}</span>
                <span className="muted">{nowLine(d)}</span>
              </button>
            ))}
          </div>
        )}
        {picked && (
          <div className="row">
            <strong>Only Dr {picked.name}&apos;s patients</strong>
            <button type="button" className="btn btn-sm" onClick={() => setDoctorId(0)}>Show all doctors</button>
            {picked.state !== "done" && <DelayButton doctorId={picked.doctorId} name={picked.name} minutes={picked.delayMinutes} onSaved={reload} />}
          </div>
        )}
        <div className="between">
          <Segmented<Tab> label="Show" value={tab} onChange={(t) => { setTab(t); setQ(""); }} options={TABS.map((value) => ({ value, label: name(value), count: count(value) }))} />
          <div className="row queue-tools">
            <div className="search grow">
              <Search size={18} aria-hidden />
              <input type="search" aria-label="Find a patient" placeholder="Name, phone or token" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <DayNav date={date} onChange={(d) => { setDate(d); setDoctorId(0); }} />
          </div>
        </div>
        {day.error && <Notice kind="error">{day.error}</Notice>}
        {!day.data ? <Loading rows={4} /> : shown.length ? <div className="qlist"><QueueList list={shown} showDoctor={!doctorId} busyDoctors={busyDoctors} onChanged={reload} /></div>
          : <div className="card">{term
            ? <Empty title={`No match for "${q.trim()}" on this day`}><button type="button" className="btn" onClick={() => setAdding(true)}>Add a patient</button></Empty>
            : <Empty title={NONE[tab][0]}>{NONE[tab][1]}</Empty>}</div>}
      </div>
      {adding && <Dialog size="full" title="Add a patient" onClose={() => setAdding(false)}><BookingForm onBooked={reload} onClose={() => setAdding(false)} /></Dialog>}
    </Shell>
  );
}
