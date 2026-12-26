import type { Appointment, VisitNote } from "@/lib/api";
import { dayLabel, longDay } from "@/lib/format";
import { StatusBadge } from "./ui";

/** Earlier visits with the doctors' notes, newest first. For doctors only. */
export function History({ visits }: { visits: (Appointment & { note: VisitNote | null })[] }) {
  return (
    <ul className="history">
      {visits.map((h) => (
        <li key={h.id}>
          <div className="between"><span className="strong">{dayLabel(h.startAt)} {h.startAt.slice(0, 4)}, Dr {h.doctor.name}</span>{h.status === "no_show" && <StatusBadge status="no_show" />}</div>
          {h.reason && <p className="muted">Came for: <bdi>{h.reason}</bdi></p>}
          {h.note?.findings && <p className="prewrap" dir="auto">{h.note.findings}</p>}
          {h.note?.advice && <p className="prewrap"><strong>Advice:</strong> {h.note.advice}</p>}
          {h.note?.followUpDate && <p><strong>Follow-up:</strong> {longDay(h.note.followUpDate)}</p>}
          {h.status === "completed" && !h.note?.findings && !h.note?.advice && <p className="muted">No note written.</p>}
        </li>
      ))}
    </ul>
  );
}
