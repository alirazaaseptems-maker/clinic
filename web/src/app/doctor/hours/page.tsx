"use client";

import { ScheduleEditor } from "@/components/ScheduleEditor";
import { Shell } from "@/components/Shell";
import { Loading } from "@/components/ui";
import type { Doctor } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useLive } from "@/lib/hooks";

export default function DoctorHours() {
  const { user } = useAuth();
  const { data, reload } = useLive<Doctor>(user?.doctorId ? `/doctors/${user.doctorId}` : null, 0);
  return (
    <Shell roles={["doctor"]} title="My schedule">
      <div style={{ maxWidth: 820 }}>{data ? <ScheduleEditor doctor={data} onChanged={reload} /> : <Loading />}</div>
    </Shell>
  );
}
