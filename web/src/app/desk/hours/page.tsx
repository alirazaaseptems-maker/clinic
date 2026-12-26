"use client";

import { useState } from "react";
import { ScheduleEditor } from "@/components/ScheduleEditor";
import { Shell } from "@/components/Shell";
import { Empty, Loading, Segmented } from "@/components/ui";
import type { Doctor } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useLive } from "@/lib/hooks";

export default function DeskHours() {
  const { user } = useAuth();
  const { data, reload } = useLive<Doctor[]>(user && user.role !== "patient" && user.role !== "doctor" ? "/doctors/all" : null, 0);
  const [picked, setPicked] = useState<number | null>(null);
  const doctor = data?.find((d) => d.id === picked) ?? data?.[0];
  return (
    <Shell roles={["reception", "owner"]} title="Doctor schedules">
      <div className="stack" style={{ maxWidth: 820 }}>
        {!data ? <Loading /> : !doctor ? <div className="card"><Empty title="No doctors yet">The owner can add doctors on the Team page.</Empty></div> : (
          <>
            <div><Segmented label="Doctor" value={String(doctor.id)} onChange={(v) => setPicked(Number(v))} options={data.map((d) => ({ value: String(d.id), label: `Dr ${d.name}${d.active ? "" : " (off)"}` }))} /></div>
            <ScheduleEditor key={doctor.id} doctor={doctor} onChanged={reload} />
          </>
        )}
      </div>
    </Shell>
  );
}
