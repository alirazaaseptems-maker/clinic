"use client";

import { list, t, tx } from "@/lib/lang";
import type { ReactNode } from "react";
import type { Doctor } from "@/lib/api";
import { daysLine, rs } from "@/lib/format";

export function DoctorPicker({ doctors, value, onChange, note }: { doctors: Doctor[]; value: number | null; onChange: (id: number) => void; note?: (d: Doctor) => ReactNode }) {
  return (
    <div className="doctor-list">
      {doctors.map((d) => (
        <button key={d.id} type="button" className="doctor-card" aria-pressed={value === d.id} onClick={() => onChange(d.id)}>
          <h3>{t("Dr {doctor}", { doctor: d.name })}</h3>
          <span>{tx(d.specialty)}</span>
          <span className="muted small">{note ? note(d) : list(daysLine(d.workingDays), !!d.feePkr && t("fee {amount}", { amount: rs(d.feePkr) }))}</span>
        </button>
      ))}
    </div>
  );
}
