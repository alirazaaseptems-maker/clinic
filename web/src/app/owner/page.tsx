"use client";

import { useCallback, useEffect, useState } from "react";
import { Shell } from "@/components/Shell";
import { Notice, Stat } from "@/components/ui";
import { api, type DailyReport } from "@/lib/api";
import { addDays, longDay, time12, todayLocal } from "@/lib/format";

export default function OwnerReport() {
  const [date, setDate] = useState(todayLocal());
  const [report, setReport] = useState<DailyReport | null>(null);
  const [morning, setMorning] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);

  const load = useCallback(() => {
    api<DailyReport>(`/reports/daily?date=${date}`).then(setReport).catch((e) => setMsg({ kind: "error", text: e.message }));
  }, [date]);
  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    api<{ text: string }>(`/reports/morning`).then((r) => setMorning(r.text)).catch(() => {});
  }, []);

  async function sendNow() {
    try {
      const r = await api<{ sent: number }>("/jobs/morning-report", { method: "POST" });
      setMsg({ kind: "success", text: `Morning report sent to ${r.sent} owner account${r.sent === 1 ? "" : "s"}.` });
    } catch (e) {
      setMsg({ kind: "error", text: (e as Error).message });
    }
  }

  const t = report?.totals;
  return (
    <Shell roles={["owner"]} title="Clinic report">
      <div className="stack">
        <div className="row">
          <button className="btn btn-sm" onClick={() => setDate(addDays(date, -1))}>Previous day</button>
          <input type="date" aria-label="Date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} style={{ minHeight: 36, padding: "4px 8px", border: "1px solid #b9c3be", borderRadius: 8 }} />
          <button className="btn btn-sm" onClick={() => setDate(addDays(date, 1))}>Next day</button>
          <strong>{longDay(date)}</strong>
        </div>
        {msg && <Notice kind={msg.kind} onClose={() => setMsg(null)}>{msg.text}</Notice>}
        {!t ? (
          <p className="muted">Loading…</p>
        ) : (
          <>
            <div className="stats">
              <Stat label="Booked" value={t.booked} hint={`of ${t.totalSlots} slots`} />
              <Stat label="Free" value={t.free} hint="slots not booked" />
              <Stat label="Cancelled" value={t.cancelled} />
              <Stat label="Full" value={`${t.fillRate}%`} />
              <Stat label="Seen" value={t.completed} />
              <Stat label="No-shows" value={t.noShows} />
              <Stat label="Filled from waitlist" value={t.fromWaitlist} />
              <Stat label="Walk-ins" value={t.walkIns} hint={`${t.phoneBookings} by phone`} />
            </div>
            <div className="card" style={{ padding: 0 }}>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Doctor</th>
                      <th className="num">Booked</th>
                      <th className="num">Free</th>
                      <th className="num">Cancelled</th>
                      <th className="num">No-shows</th>
                      <th className="num">Waiting</th>
                      <th>How full</th>
                      <th>Free times</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report!.doctors.map((d) => (
                      <tr key={d.doctorId}>
                        <td><div style={{ fontWeight: 600 }}>Dr {d.doctorName}</div><div className="muted small">{d.specialty}</div></td>
                        <td className="num">{d.booked} / {d.totalSlots}</td>
                        <td className="num">{d.free}</td>
                        <td className="num">{d.cancelled}</td>
                        <td className="num">{d.noShows}</td>
                        <td className="num">{d.waiting}</td>
                        <td>
                          <div className="bar" role="img" aria-label={`${d.fillRate}% full`}><span style={{ width: `${d.fillRate}%` }} /></div>
                          <div className="muted small">{d.fillRate}%</div>
                        </td>
                        <td className="small">{d.freeTimes.length ? d.freeTimes.slice(0, 8).map((x) => time12(x)).join(", ") + (d.freeTimes.length > 8 ? ` +${d.freeTimes.length - 8} more` : "") : "None"}</td>
                      </tr>
                    ))}
                    {report!.doctors.length === 0 && (
                      <tr><td colSpan={8} className="muted">No doctor works on this day.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
        <div className="card stack">
          <div className="card-head">
            <h2>Morning message</h2>
            <button className="btn btn-sm" onClick={sendNow}>Send it to me now</button>
          </div>
          <p className="muted small" style={{ margin: 0 }}>Goes out every morning at the time set in the API settings (8:00 AM by default).</p>
          {morning && <pre className="report">{morning}</pre>}
        </div>
      </div>
    </Shell>
  );
}
