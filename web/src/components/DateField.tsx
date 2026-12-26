"use client";

import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { addDays, dayLabel, longDay, monthLabel, todayLocal, WEEKDAYS_SHORT } from "@/lib/format";
import { Pop } from "./Pop";

const addMonths = (month: string, n: number) => {
  const d = new Date(`${month}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 7);
};
/** Six weeks starting on a Monday, enough for any month. */
const daysOf = (month: string) => {
  const first = `${month}-01`;
  const back = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7;
  return Array.from({ length: 42 }, (_, i) => addDays(first, i - back));
};

function Calendar({ value, min, onPick }: { value: string; min?: string; onPick: (d: string) => void }) {
  const today = todayLocal();
  const start = value || (min && min > today ? min : today);
  const [month, setMonth] = useState(start.slice(0, 7));
  const [at, setAt] = useState(start);
  const grid = useRef<HTMLDivElement>(null);
  const move = useRef(true);
  useEffect(() => {
    if (move.current) grid.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus();
    move.current = false;
  }, [at, month]);

  function go(d: string) {
    if (min && d < min) d = min;
    move.current = true;
    setAt(d);
    setMonth(d.slice(0, 7));
  }
  function flip(n: number) {
    const m = addMonths(month, n);
    setMonth(m);
    setAt(`${m}-01`);
  }
  function onKey(e: KeyboardEvent) {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (step) { e.preventDefault(); go(addDays(at, step)); }
    if (e.key === "PageUp" || e.key === "PageDown") { e.preventDefault(); go(`${addMonths(month, e.key === "PageUp" ? -1 : 1)}-01`); }
  }
  return (
    <div className="cal">
      <div className="cal-head">
        <button type="button" className="btn btn-icon btn-sm btn-plain" aria-label="Month before" disabled={!!min && month <= min.slice(0, 7)} onClick={() => flip(-1)}><ChevronLeft size={20} aria-hidden /></button>
        <strong aria-live="polite">{monthLabel(month)}</strong>
        <button type="button" className="btn btn-icon btn-sm btn-plain" aria-label="Month after" onClick={() => flip(1)}><ChevronRight size={20} aria-hidden /></button>
      </div>
      <div className="cal-grid" aria-hidden>{[1, 2, 3, 4, 5, 6, 0].map((d) => <span key={d} className="cal-wd">{WEEKDAYS_SHORT[d]}</span>)}</div>
      <div className="cal-grid" ref={grid} onKeyDown={onKey}>
        {daysOf(month).map((d) => (
          <button key={d} type="button" tabIndex={d === at ? 0 : -1} disabled={!!min && d < min} aria-label={longDay(d)} aria-pressed={d === value} aria-current={d === today ? "date" : undefined} className={`cal-day num ${d.slice(0, 7) === month ? "" : "out"}`} onClick={() => onPick(d)}>{Number(d.slice(8))}</button>
        ))}
      </div>
      {(!min || min <= today) && value !== today && <button type="button" className="btn btn-sm btn-plain btn-block" onClick={() => onPick(today)}>Go to today</button>}
    </div>
  );
}

/** A date with our own calendar. Values are "YYYY-MM-DD", or "" for none. */
export function DateField({ id, label, value, onChange, min, placeholder = "Choose a date", chip }: { id?: string; label?: string; value: string; onChange: (d: string) => void; min?: string; placeholder?: string; chip?: boolean }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const text = value ? `${dayLabel(value).replace(",", "")}${value.slice(0, 4) === todayLocal().slice(0, 4) ? "" : ` ${value.slice(0, 4)}`}` : placeholder;
  return (
    <>
      <button ref={button} id={id} type="button" className={chip ? "chip" : "select select-date"} aria-haspopup="dialog" aria-expanded={open} aria-pressed={chip ? !!value : undefined} aria-label={label ? `${label}: ${value ? longDay(value) : placeholder}` : undefined} onClick={() => setOpen((v) => !v)}>
        <CalendarDays size={18} aria-hidden />
        <span className="grow">{text}</span>
      </button>
      {open && <Pop anchor={button} onClose={() => setOpen(false)}><Calendar value={value} min={min} onPick={(d) => { onChange(d); setOpen(false); button.current?.focus(); }} /></Pop>}
    </>
  );
}
