"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { DayList } from "@/components/DayList";
import { Shell } from "@/components/Shell";
import { api, type Doctor } from "@/lib/api";
import { addDays, longDay, todayLocal } from "@/lib/format";

export default function DeskToday() {
  const [date, setDate] = useState(todayLocal());
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [doctorId, setDoctorId] = useState<number | 0>(0);
  useEffect(() => {
    api<Doctor[]>("/doctors").then(setDoctors).catch(() => {});
  }, []);

  return (
    <Shell roles={["reception", "owner"]} title={date === todayLocal() ? "Today" : longDay(date)} actions={<Link href="/desk/book" className="btn btn-primary">Add walk-in or phone booking</Link>}>
      <div className="stack">
        <div className="row">
          <button className="btn btn-sm" onClick={() => setDate(addDays(date, -1))}>Previous day</button>
          <input type="date" aria-label="Date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} style={{ minHeight: 36, padding: "4px 8px", border: "1px solid #b9c3be", borderRadius: 8 }} />
          <button className="btn btn-sm" onClick={() => setDate(addDays(date, 1))}>Next day</button>
          {date !== todayLocal() && <button className="btn btn-sm btn-ghost" onClick={() => setDate(todayLocal())}>Back to today</button>}
          <select aria-label="Doctor" value={doctorId} onChange={(e) => setDoctorId(Number(e.target.value))} style={{ minHeight: 36, padding: "4px 8px", border: "1px solid #b9c3be", borderRadius: 8 }}>
            <option value={0}>All doctors</option>
            {doctors.map((d) => <option key={d.id} value={d.id}>Dr {d.name}</option>)}
          </select>
        </div>
        <DayList date={date} doctorId={doctorId || undefined} showDoctor={!doctorId} canCancel />
      </div>
    </Shell>
  );
}
