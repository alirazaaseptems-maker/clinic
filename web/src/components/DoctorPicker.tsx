"use client";

import { WEEKDAYS_SHORT } from "@/lib/format";
import type { Doctor } from "@/lib/api";

export function DoctorPicker({ doctors, value, onChange }: { doctors: Doctor[]; value: number | null; onChange: (id: number) => void }) {
  return (
    <div className="grid-3">
      {doctors.map((d) => (
        <button key={d.id} className={`doctor-card ${value === d.id ? "selected" : ""}`} aria-pressed={value === d.id} onClick={() => onChange(d.id)}>
          <span className="doctor-name">Dr {d.name}</span>
          <span className="doctor-meta">{d.specialty}</span>
          <span className="doctor-meta">
            {d.workingDays.map((w) => WEEKDAYS_SHORT[w]).join(", ") || "No hours set"} · {d.slotMinutes} min
            {d.feePkr ? ` · Rs ${d.feePkr.toLocaleString("en-PK")}` : ""}
          </span>
        </button>
      ))}
    </div>
  );
}
