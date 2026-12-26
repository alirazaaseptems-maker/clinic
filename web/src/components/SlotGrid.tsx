"use client";

import { useEffect, useState } from "react";
import { api, type Slot } from "@/lib/api";
import { time12 } from "@/lib/format";

/** Free slots for a doctor on a day. Taken slots never show, so they can't be picked. */
export function SlotGrid({
  doctorId,
  date,
  value,
  onChange,
  refreshKey,
  onLoaded,
}: {
  doctorId: number;
  date: string;
  value: string | null;
  onChange: (startAt: string) => void;
  refreshKey?: number;
  onLoaded?: (slots: Slot[]) => void;
}) {
  const key = `${doctorId}|${date}|${refreshKey ?? 0}`;
  const [loaded, setLoaded] = useState<{ key: string; slots: Slot[] } | null>(null);
  useEffect(() => {
    api<Slot[]>(`/doctors/${doctorId}/slots?date=${date}`)
      .then((s) => {
        setLoaded({ key, slots: s });
        onLoaded?.(s);
      })
      .catch(() => setLoaded({ key, slots: [] }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const slots = loaded && loaded.key === key ? loaded.slots : null;
  if (slots === null) return <p className="muted">Loading times…</p>;
  if (slots.length === 0) return null;

  const morning = slots.filter((s) => Number(s.startAt.slice(11, 13)) < 12);
  const afternoon = slots.filter((s) => Number(s.startAt.slice(11, 13)) >= 12 && Number(s.startAt.slice(11, 13)) < 17);
  const evening = slots.filter((s) => Number(s.startAt.slice(11, 13)) >= 17);

  return (
    <div className="slot-groups">
      {[
        ["Morning", morning],
        ["Afternoon", afternoon],
        ["Evening", evening],
      ].map(([label, list]) =>
        (list as Slot[]).length ? (
          <div key={label as string}>
            <h4 className="slot-group-label">{label as string}</h4>
            <div className="slots">
              {(list as Slot[]).map((s) => (
                <button key={s.startAt} className={`slot ${value === s.startAt ? "selected" : ""}`} aria-pressed={value === s.startAt} onClick={() => onChange(s.startAt)}>
                  {time12(s.startAt)}
                </button>
              ))}
            </div>
          </div>
        ) : null,
      )}
    </div>
  );
}
