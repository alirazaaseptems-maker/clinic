"use client";

import { useEffect, useState } from "react";
import { HoursEditor } from "@/components/HoursEditor";
import { Shell } from "@/components/Shell";
import { api, type Doctor } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export default function DoctorHours() {
  const { user } = useAuth();
  const [doctor, setDoctor] = useState<Doctor | null>(null);
  useEffect(() => {
    if (user?.doctorId) api<Doctor>(`/doctors/${user.doctorId}`).then(setDoctor);
  }, [user?.doctorId]);

  return (
    <Shell roles={["doctor"]} title="My working hours">
      <div className="card">
        <p className="muted" style={{ marginTop: 0 }}>Patients can only book inside these hours. You can split a day into a morning and an evening session.</p>
        {doctor ? <HoursEditor doctor={doctor} onSaved={setDoctor} /> : <p className="muted">Loading…</p>}
      </div>
    </Shell>
  );
}
