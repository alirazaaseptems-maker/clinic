"use client";

import { Rich } from "@/lib/i18n";
import { t } from "@/lib/lang";
import { useState } from "react";
import { api, type Appointment } from "@/lib/api";
import { dayLabel, longDay, time12 } from "@/lib/format";
import { DateStrip } from "./DateStrip";
import { SlotGrid } from "./SlotGrid";
import { Dialog, Notice, useToast } from "./ui";

/** Change the time of a visit. Used by patients and the front desk. */
export function MoveDialog({ visit, onClose, onMoved }: { visit: Appointment; onClose: () => void; onMoved: () => void }) {
  const toast = useToast();
  const [date, setDate] = useState<string | null>(visit.startAt.slice(0, 10));
  const [to, setTo] = useState<string | null>(null);
  const [count, setCount] = useState<number | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [busy, setBusy] = useState(false);

  async function move() {
    if (!to) return;
    setBusy(true);
    try {
      await api(`/appointments/${visit.id}/reschedule`, { method: "PATCH", body: { startAt: to } });
      toast.ok(t("Moved to {day} at {time}", { day: dayLabel(to), time: time12(to) }));
      onMoved();
      onClose();
    } catch (e) {
      toast.fail(e);
      setTo(null);
      setRefresh((n) => n + 1);
      setBusy(false);
    }
  }

  return (
    <Dialog size="wide" title={t("Change {name}'s visit", { name: visit.patient.name })} onClose={onClose}>
      <p><Rich text={t("Now: **{day} at {time}** with Dr {doctor}. This time is kept until you confirm a new one.", { day: longDay(visit.startAt), time: time12(visit.startAt), doctor: visit.doctor.name })} /></p>
      <DateStrip doctorId={visit.doctor.id} value={date} refreshKey={refresh} onChange={(d) => { setDate(d); setTo(null); }} />
      {date && <SlotGrid doctorId={visit.doctor.id} date={date} value={to} onChange={setTo} refreshKey={refresh} onLoaded={(s) => setCount(s.length)} />}
      {count === 0 && <Notice>{t("No free times on this day. Try another one.")}</Notice>}
      <div className="dialog-foot">
        <button type="button" className="btn" onClick={onClose}>{t("Keep the old time")}</button>
        <button type="button" className="btn btn-primary" disabled={!to || busy} onClick={move}>{to ? t("Move to {day}, {time}", { day: dayLabel(to), time: time12(to) }) : t("Pick a new time")}</button>
      </div>
    </Dialog>
  );
}
