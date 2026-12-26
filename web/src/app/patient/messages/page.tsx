"use client";

import { useEffect, useState } from "react";
import { Shell } from "@/components/Shell";
import { Empty } from "@/components/ui";
import { api, type Notification } from "@/lib/api";
import { dayLabel, time12 } from "@/lib/format";

export default function MessagesPage() {
  const [list, setList] = useState<Notification[] | null>(null);
  useEffect(() => {
    api<Notification[]>("/notifications/mine").then((l) => {
      setList(l);
      if (l.some((n) => !n.read)) api("/notifications/mine/read", { method: "POST" }).catch(() => {});
    });
  }, []);

  return (
    <Shell roles={["patient", "owner"]} title="Messages">
      <div className="card">
        <p className="muted small" style={{ marginTop: 0 }}>Every confirmation, reminder and waitlist offer we send you.</p>
        {!list ? <p className="muted">Loading…</p> : list.length === 0 ? <Empty>No messages yet.</Empty> : list.map((n) => (
          <div key={n.id} className={`message ${n.read ? "" : "unread"}`}>
            <div className="muted small">{dayLabel(n.sentAtLocal)}, {time12(n.sentAtLocal)}</div>
            <div style={{ whiteSpace: "pre-wrap" }}>{n.message}</div>
          </div>
        ))}
      </div>
    </Shell>
  );
}
