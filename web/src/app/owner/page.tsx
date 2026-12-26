"use client";

import { Send } from "lucide-react";
import { useState } from "react";
import { DayNav } from "@/components/DayNav";
import { Shell } from "@/components/Shell";
import { TrendChart } from "@/components/TrendChart";
import { Empty, Loading, Notice, Segmented, useToast } from "@/components/ui";
import { api, type DailyReport } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { addDays, dayLabel, longDay, rs, todayLocal, WEEKDAYS_SHORT } from "@/lib/format";
import { useLive } from "@/lib/hooks";

type Totals = DailyReport["totals"] & { date: string };
type Metric = "completed" | "collected" | "noShows" | "avgWait";
const METRICS: { value: Metric; label: string }[] = [
  { value: "completed", label: "Patients seen" },
  { value: "collected", label: "Fees" },
  { value: "noShows", label: "Missed" },
  { value: "avgWait", label: "Average wait" },
];
const show = (m: Metric, v: number | null) => (v === null ? "–" : m === "collected" ? (v >= 1000 ? `${Math.round(v / 100) / 10}k` : String(v)) : m === "avgWait" ? `${v} min` : String(v));

export default function OwnerOverview() {
  const { user } = useAuth();
  const toast = useToast();
  const on = user?.role === "owner";
  const today = todayLocal();
  const [date, setDate] = useState(today);
  const [metric, setMetric] = useState<Metric>("completed");
  const [days, setDays] = useState<7 | 30>(7);
  // The chart keeps today at its right edge unless an older or later day is picked.
  const to = date > today || date < addDays(today, 1 - days) ? date : today;
  const week = useLive<Totals[]>(on ? `/reports/range?to=${to}&days=${days}` : null, 60);
  const report = useLive<DailyReport>(on ? `/reports/daily?date=${date}` : null, 30);
  const morning = useLive<{ text: string }>(on ? "/reports/morning" : null, 0);
  const t = report.data?.totals;

  async function send() {
    try {
      await api("/jobs/morning-report", { method: "POST" });
      toast.ok("Morning message sent");
    } catch (e) {
      toast.fail(e);
    }
  }

  return (
    <Shell roles={["owner"]} title={date === today ? "Today at the clinic" : longDay(date)} actions={<DayNav date={date} onChange={setDate} />}>
      <div className="stack">
        {(report.error || week.error) && <Notice kind="error">{report.error ?? week.error}</Notice>}
        {!t ? <Loading rows={2} /> : (
          <div className="figures">
            <div className="figure"><span>Patients seen</span><b className="num">{t.completed}</b><span className="muted">of {t.booked} booked</span></div>
            <div className="figure"><span>Fees collected</span><b className="num">{rs(t.collected)}</b><span className="muted">{t.completed ? `${rs(Math.round(t.collected / t.completed))} per patient` : "None yet"}</span></div>
            <div className="figure"><span>Average wait</span><b className="num">{t.avgWait === null ? "–" : `${t.avgWait} min`}</b><span className="muted">from check-in to going in</span></div>
            <div className="figure"><span>Missed or cancelled</span><b className="num">{t.noShows + t.cancelled}</b><span className="muted">{t.noShows} missed, {t.cancelled} cancelled</span></div>
          </div>
        )}
        <div className="split">
        <section className="card stack">
          <div className="between">
            <Segmented label="Period" value={String(days)} onChange={(v) => setDays(v === "7" ? 7 : 30)} options={[{ value: "7", label: "Last 7 days" }, { value: "30", label: "Last 30 days" }]} />
            <Segmented label="Show" value={metric} onChange={setMetric} options={METRICS} />
          </div>
          {!week.data ? <Loading rows={2} /> : (
            <TrendChart label={`${METRICS.find((m) => m.value === metric)!.label} by day`} picked={date} onPick={setDate} bars={week.data.map((d) => ({
              key: d.date,
              label: d.date === today ? "Today" : days === 7 ? `${WEEKDAYS_SHORT[new Date(`${d.date}T00:00:00Z`).getUTCDay()]} ${Number(d.date.slice(8))}` : dayLabel(d.date).replace(",", "").split(" ").slice(1).join(" "),
              detail: longDay(d.date),
              value: d[metric],
              display: show(metric, d[metric]),
            }))} />
          )}
        </section>
        <section className="card stack">
          <div className="between">
            <div><h2>Morning message</h2><p className="muted">Sent to you every day, normally at 8:00 AM.</p></div>
            <button className="btn btn-sm" onClick={send}><Send size={17} aria-hidden />Send it now</button>
          </div>
          {morning.data && <p className="prewrap">{morning.data.text}</p>}
        </section>
        </div>
        <section className="card" style={{ padding: 0 }}>
          <h2 style={{ padding: "20px 20px 8px" }}>By doctor</h2>
          {report.data && report.data.doctors.length === 0 ? <Empty title="No doctor works on this day" /> : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Doctor</th><th>Day filled</th><th className="r">Seen</th><th className="r">Missed</th><th className="r">Cancelled</th><th className="r">On waitlist</th><th className="r">Average wait</th><th className="r">Fees</th></tr></thead>
                <tbody>
                  {(report.data?.doctors ?? []).map((d) => (
                    <tr key={d.doctorId}>
                      <td><div className="strong">Dr {d.doctorName}</div><div className="muted small">{d.specialty}</div></td>
                      <td><div className="meter" aria-hidden><span style={{ width: `${d.fillRate}%` }} /></div><div className="small">{d.booked} of {d.totalSlots} times</div></td>
                      <td className="r">{d.completed}</td><td className="r">{d.noShows}</td><td className="r">{d.cancelled}</td><td className="r">{d.waiting}</td>
                      <td className="r">{d.avgWait === null ? "–" : `${d.avgWait} min`}</td><td className="r">{rs(d.collected)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </Shell>
  );
}
