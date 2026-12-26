"use client";

import { activeLang, t } from "@/lib/lang";
import { useEffect, useState } from "react";
import { Shell } from "@/components/Shell";
import { Empty, Loading, Notice } from "@/components/ui";
import { api, type Notification } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { dayLabel, time12 } from "@/lib/format";

export default function MessagesPage() {
  const { user } = useAuth();
  const [list, setList] = useState<Notification[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!user) return;
    api<Notification[]>("/notifications/mine").then((l) => {
      setList(l);
      if (l.some((n) => !n.read)) api("/notifications/mine/read", { method: "POST" }).catch(() => {});
    }).catch((e) => setError(e.message));
  }, [user]);

  return (
    <Shell roles={["patient"]} title={t("Messages")}>
      <div className="card" style={{ maxWidth: 720 }}>
        {error ? <Notice kind="error">{error}</Notice> : !list ? <Loading /> : list.length === 0 ? <Empty title={t("No messages yet")}>{t("Confirmations, reminders and queue updates show here.")}</Empty> : (
          <div className="list">
            {list.map((n) => (
              <div key={n.id} className="list-row" style={{ alignItems: "flex-start" }}>
                <div className="grow">
                  <p className={`prewrap ${n.read ? "" : "strong"}`}>{activeLang() === "ur" && n.messageUr ? n.messageUr : n.message}</p>
                  <p className="muted small">{t("{day} at {time}", { day: dayLabel(n.sentAtLocal), time: time12(n.sentAtLocal) })}</p>
                </div>
                {!n.read && <span className="badge badge-booked">{t("New")}</span>}
              </div>
            ))}
          </div>
        )}
      </div>
    </Shell>
  );
}
