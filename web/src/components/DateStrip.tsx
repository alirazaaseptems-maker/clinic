"use client";

import { t } from "@/lib/lang";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { dayParts, todayLocal } from "@/lib/format";
import { Loading, Notice } from "./ui";

export interface Day {
  date: string;
  free: number;
  working: boolean;
  away: boolean;
}

/**
 * The next 14 days for one doctor, with how many times are free on each.
 * When nothing is picked yet it moves to the first day with a free time, so
 * people don't start on an empty screen.
 */
export function DateStrip({ doctorId, value, onChange, refreshKey = 0 }: { doctorId: number; value: string | null; onChange: (d: string) => void; refreshKey?: number }) {
  const key = `${doctorId}|${refreshKey}`;
  const [state, setState] = useState<{ key: string; doctorId: number; days: Day[] | null } | null>(null);
  const strip = useRef<HTMLDivElement>(null);
  const picked = useRef({ value, onChange });
  useEffect(() => {
    picked.current = { value, onChange };
  });
  useEffect(() => {
    let old = false;
    api<Day[]>(`/doctors/${doctorId}/availability?from=${todayLocal()}&days=14`)
      .then((days) => {
        if (old) return;
        setState({ key, doctorId, days });
        const first = days.find((d) => d.free > 0) ?? days.find((d) => d.working);
        if (!picked.current.value && first) picked.current.onChange(first.date);
      })
      .catch(() => { if (!old) setState({ key, doctorId, days: null }); });
    return () => { old = true; };
  }, [doctorId, key]);
  const shown = state?.doctorId === doctorId ? state : null;
  useEffect(() => {
    const box = strip.current;
    const day = box?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!box || !day) return;
    // Measured on screen, so it works in both reading directions.
    const b = box.getBoundingClientRect();
    const d = day.getBoundingClientRect();
    if (d.left < b.left || d.right > b.right) box.scrollLeft += d.left + d.width / 2 - (b.left + b.width / 2);
  }, [value, shown]);

  if (!shown) return <Loading rows={1} />;
  if (!shown.days) return <Notice kind="error">{t("The days didn't load. Check your connection and choose the doctor again.")}</Notice>;
  return (
    <div className="date-strip" ref={strip} role="group" aria-label={t("Day")} style={{ position: "relative" }}>
      {shown.days.map((d) => {
        const [wd, dd, mon] = dayParts(d.date);
        const today = d.date === todayLocal();
        return (
          <button key={d.date} type="button" className={`day ${d.working && !d.free ? "full" : ""}`} aria-pressed={value === d.date} disabled={!d.working} onClick={() => onChange(d.date)}>
            <span className="wd">{today ? t("Today") : wd}</span>
            <span className="dd num">{dd}</span>
            <span className="wd">{mon}</span>
            <span className="free">{d.away ? t("Away") : !d.working ? t("Off") : d.free ? t("{n} free", { n: d.free }) : today ? t("None left") : t("Full")}</span>
          </button>
        );
      })}
    </div>
  );
}
