"use client";

import { TrendingDown, TrendingUp } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Shell } from "@/components/Shell";
import { TrendChart } from "@/components/TrendChart";
import { Empty, Loading, Notice, Segmented } from "@/components/ui";
import type { DoctorStats, StatsRange } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { dayLabel, longDay, monthLabel, WEEKDAYS } from "@/lib/format";
import { useLive } from "@/lib/hooks";

const BEFORE: Record<StatsRange, string> = { "7d": "the 7 days before", "30d": "the 30 days before", "12m": "the year before" };

export default function DoctorNumbers() {
  const { user } = useAuth();
  const [range, setRange] = useState<StatsRange>("7d");
  const [picked, setPicked] = useState<string | null>(null);
  const { data: s, error } = useLive<DoctorStats>(user?.role === "doctor" ? `/reports/doctor?range=${range}` : null, 60);

  const change = s && s.seenBefore !== null ? s.seen - s.seenBefore : null;
  const bars = (s?.buckets ?? []).map((b) => ({
    key: b.key,
    label: range === "12m" ? monthLabel(b.key).slice(0, 3) : range === "7d" ? dayLabel(b.key).replace(",", "").split(" ").slice(0, 2).join(" ") : dayLabel(b.key).replace(",", "").split(" ").slice(1).join(" "),
    detail: range === "12m" ? monthLabel(b.key) : longDay(b.key),
    value: b.seen,
    display: String(b.seen),
  }));
  const current = s?.buckets.find((b) => b.key === picked) ?? s?.buckets[s.buckets.length - 1];

  return (
    <Shell roles={["doctor"]} title="My numbers" actions={
      <Segmented<StatsRange> label="Period" value={range} onChange={(r) => { setRange(r); setPicked(null); }} options={[{ value: "7d", label: "Last 7 days" }, { value: "30d", label: "Last 30 days" }, { value: "12m", label: "12 months" }]} />
    }>
      {error && <Notice kind="error">{error}</Notice>}
      {!s ? !error && <Loading rows={4} /> : (
        <div className="stack">
          <section className="figures" aria-label="Details">
            <div className="figure"><span>New patients</span><b className="num">{s.newPeople}</b><span className="muted">first visit to you</span></div>
            <div className="figure"><span>Came back</span><b className="num">{s.returningPeople}</b><span className="muted">had seen you before</span></div>
            <div className="figure"><span>Missed visits</span><b className="num">{s.missed}</b><span className="muted">booked but didn&apos;t come</span></div>
            <div className="figure"><span>Average visit</span><b className="num">{s.avgVisit === null ? "–" : `${s.avgVisit} min`}</b><span className="muted">{s.avgWait === null ? "no waiting times yet" : `after waiting ${s.avgWait} min`}</span></div>
          </section>
          <div className="split">
          <section className="card stack">
            <div>
              <p className="lead-fact"><strong className="num">{s.seen.toLocaleString("en-US")}</strong> visits by <strong className="num">{s.people}</strong> {s.people === 1 ? "person" : "different people"}</p>
              {change !== null && (
                <p className="row" style={{ gap: 6 }}>
                  {change > 0 ? <TrendingUp size={19} aria-hidden /> : change < 0 ? <TrendingDown size={19} aria-hidden /> : null}
                  {change === 0 ? `The same as ${BEFORE[range]}` : `${Math.abs(change)} ${change > 0 ? "more" : "fewer"} than ${BEFORE[range]}`}
                </p>
              )}
            </div>
            {s.seen === 0 && s.missed === 0 ? <Empty title="No visits in this period">Finished visits are counted here.</Empty> : (
              <>
                <TrendChart label={range === "12m" ? "Visits by month" : "Visits by day"} bars={bars} picked={current?.key ?? ""} onPick={setPicked} />
                {current && <p className="muted" aria-live="polite">{range === "12m" ? monthLabel(current.key) : longDay(current.key)}: <strong style={{ color: "var(--text)" }}>{current.seen} seen</strong>{current.missed ? `, ${current.missed} missed` : ""}</p>}
              </>
            )}
          </section>
          {s.reasons.length > 0 && (
            <section className="card stack">
              <div>
                <h2>Why patients came</h2>
                <p className="muted">From the reason given when booking.{s.busiestWeekday !== null && range !== "7d" ? ` ${WEEKDAYS[s.busiestWeekday]} is your busiest day.` : ""}</p>
              </div>
              <ul className="reasons">
                {s.reasons.map((r) => (
                  <li key={r.label}>
                    <span>{r.label}</span>
                    <span className="meter" aria-hidden><span style={{ width: `${(r.count / s.reasons[0].count) * 100}%` }} /></span>
                    <span className="num strong">{r.count}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          </div>
          <p><Link href="/doctor/patients">See all your patients and their history</Link></p>
        </div>
      )}
    </Shell>
  );
}
