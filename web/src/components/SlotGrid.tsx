"use client";

import { t } from "@/lib/lang";
import { useEffect, useState } from "react";
import { api, type Slot } from "@/lib/api";
import { time12 } from "@/lib/format";
import { Loading, Notice } from "./ui";

/** Free times for a doctor on a day. Taken times never show, so they can't be picked. */
export function SlotGrid({ doctorId, date, value, onChange, refreshKey = 0, desk, onLoaded }: { doctorId: number; date: string; value: string | null; onChange: (startAt: string) => void; refreshKey?: number; desk?: boolean; onLoaded?: (slots: Slot[]) => void }) {
  const key = `${doctorId}|${date}|${refreshKey}`;
  const [loaded, setLoaded] = useState<{ key: string; slots: Slot[] | null } | null>(null);
  useEffect(() => {
    let old = false;
    api<Slot[]>(`/doctors/${doctorId}/${desk ? "desk-slots" : "slots"}?date=${date}`)
      .then((slots) => {
        if (old) return;
        setLoaded({ key, slots });
        onLoaded?.(slots);
      })
      .catch(() => { if (!old) setLoaded({ key, slots: null }); });
    return () => { old = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, desk]);

  if (loaded?.key !== key) return <Loading rows={2} />;
  if (!loaded.slots) return <Notice kind="error">{t("The times didn't load. Check your connection and pick the day again.")}</Notice>;
  const hour = (s: Slot) => Number(s.startAt.slice(11, 13));
  const groups: [string, Slot[]][] = [
    [t("Morning"), loaded.slots.filter((s) => hour(s) < 12)],
    [t("Afternoon"), loaded.slots.filter((s) => hour(s) >= 12 && hour(s) < 17)],
    [t("Evening"), loaded.slots.filter((s) => hour(s) >= 17)],
  ];
  return (
    <div>
      {groups.filter(([, list]) => list.length).map(([label, list]) => (
        <div key={label} className="slot-group">
          <h3>{label}</h3>
          <div className="slots">
            {list.map((s) => (
              <button key={s.startAt} type="button" className="slot" aria-pressed={value === s.startAt} onClick={() => onChange(s.startAt)}>{time12(s.startAt)}</button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
