"use client";

import { useState } from "react";
import { DayList } from "@/components/DayList";
import { Shell } from "@/components/Shell";
import { addDays, longDay, todayLocal } from "@/lib/format";

export default function DoctorDay() {
  const [date, setDate] = useState(todayLocal());
  return (
    <Shell roles={["doctor"]} title={date === todayLocal() ? "My day" : longDay(date)}>
      <div className="stack">
        <div className="row">
          <button className="btn btn-sm" onClick={() => setDate(addDays(date, -1))}>Previous day</button>
          <button className="btn btn-sm" onClick={() => setDate(todayLocal())} disabled={date === todayLocal()}>Today</button>
          <button className="btn btn-sm" onClick={() => setDate(addDays(date, 1))}>Next day</button>
          <span className="muted">{longDay(date)}</span>
        </div>
        <DayList date={date} showDoctor={false} canCancel={false} />
      </div>
    </Shell>
  );
}
