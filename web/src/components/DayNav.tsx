"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { DateField } from "./DateField";
import { addDays, todayLocal } from "@/lib/format";

export function DayNav({ date, onChange }: { date: string; onChange: (d: string) => void }) {
  const today = todayLocal();
  return (
    <div className="row" role="group" aria-label="Day">
      <button type="button" className="btn btn-icon" aria-label="Day before" onClick={() => onChange(addDays(date, -1))}><ChevronLeft size={20} aria-hidden /></button>
      <DateField label="Date" value={date} onChange={onChange} />
      <button type="button" className="btn btn-icon" aria-label="Day after" onClick={() => onChange(addDays(date, 1))}><ChevronRight size={20} aria-hidden /></button>
      {date !== today && <button type="button" className="btn btn-plain" onClick={() => onChange(today)}>Back to today</button>}
    </div>
  );
}
