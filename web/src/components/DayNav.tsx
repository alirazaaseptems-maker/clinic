"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { addDays, todayLocal } from "@/lib/format";

export function DayNav({ date, onChange }: { date: string; onChange: (d: string) => void }) {
  const today = todayLocal();
  return (
    <div className="row" role="group" aria-label="Day">
      <button type="button" className="btn btn-icon" aria-label="Day before" onClick={() => onChange(addDays(date, -1))}><ChevronLeft size={20} aria-hidden /></button>
      <input type="date" className="input" style={{ width: "auto", minHeight: 44 }} aria-label="Date" value={date} onChange={(e) => e.target.value && onChange(e.target.value)} />
      <button type="button" className="btn btn-icon" aria-label="Day after" onClick={() => onChange(addDays(date, 1))}><ChevronRight size={20} aria-hidden /></button>
      {date !== today && <button type="button" className="btn btn-plain" onClick={() => onChange(today)}>Back to today</button>}
    </div>
  );
}
