"use client";

import { useEffect, useState } from "react";
import { HoursEditor } from "@/components/HoursEditor";
import { Shell } from "@/components/Shell";
import { api, type Doctor } from "@/lib/api";

export default function DeskHours() {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [doctorId, setDoctorId] = useState<number | null>(null);
  useEffect(() => {
    api<Doctor[]>("/doctors/all").then((d) => {
      setDoctors(d);
      if (d.length) setDoctorId(d[0].id);
    });
  }, []);
  const doctor = doctors.find((d) => d.id === doctorId);

  return (
    <Shell roles={["reception", "owner"]} title="Doctor hours">
      <div className="stack">
        <div className="row">
          <label htmlFor="doc" style={{ fontWeight: 600 }}>Doctor</label>
          <select id="doc" value={doctorId ?? ""} onChange={(e) => setDoctorId(Number(e.target.value))} style={{ minHeight: 40, padding: "4px 8px", border: "1px solid #b9c3be", borderRadius: 8 }}>
            {doctors.map((d) => <option key={d.id} value={d.id}>Dr {d.name} · {d.specialty}</option>)}
          </select>
        </div>
        {doctor && (
          <div className="card">
            <HoursEditor key={doctor.id} doctor={doctor} onSaved={(u) => setDoctors((list) => list.map((d) => (d.id === u.id ? u : d)))} />
          </div>
        )}
      </div>
    </Shell>
  );
}
