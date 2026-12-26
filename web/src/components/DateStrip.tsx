"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { dayLabel, todayLocal } from "@/lib/format";

interface Day {
  date: string;
  free: number;
  working: boolean;
}

/** Next 14 days for one doctor, with how many slots are free each day. */
export function DateStrip({ doctorId, value, onChange, refreshKey }: { doctorId: number; value: string; onChange: (d: string) => void; refreshKey?: number }) {
  const [days, setDays] = useState<Day[]>([]);
  useEffect(() => {
    api<Day[]>(`/doctors/${doctorId}/availability?from=${todayLocal()}&days=14`).then(setDays).catch(() => setDays([]));
  }, [doctorId, refreshKey]);

  return (
    <div className="date-strip" role="listbox" aria-label="Pick a day">
      {days.map((d) => {
        const [wd, ...rest] = dayLabel(d.date).split(" ");
        return (
          <button
            key={d.date}
            role="option"
            aria-selected={value === d.date}
            className={`day ${value === d.date ? "selected" : ""} ${!d.working ? "off" : d.free === 0 ? "full" : ""}`}
            onClick={() => onChange(d.date)}
            disabled={!d.working}
          >
            <span className="day-wd">{wd}</span>
            <span className="day-date">{rest.join(" ")}</span>
            <span className="day-free">{!d.working ? "Off" : d.free === 0 ? (d.date === todayLocal() ? "None left" : "Full") : `${d.free} free`}</span>
          </button>
        );
      })}
    </div>
  );
}
