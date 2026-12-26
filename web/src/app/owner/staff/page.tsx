"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Shell } from "@/components/Shell";
import { Notice } from "@/components/ui";
import { api } from "@/lib/api";

interface StaffRow {
  id: number;
  name: string;
  phone: string;
  role: "reception" | "doctor" | "owner";
  active: boolean;
  doctor: { id: number; specialty: string; slotMinutes: number; room: string | null; feePkr: number | null; active: boolean } | null;
}

const ROLE: Record<string, string> = { reception: "Front desk", doctor: "Doctor", owner: "Owner" };

export default function StaffPage() {
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [form, setForm] = useState({ name: "", phone: "", password: "", role: "doctor", specialty: "", slotMinutes: 20, room: "", feePkr: "" });
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api<StaffRow[]>("/staff").then(setStaff).catch((e) => setMsg({ kind: "error", text: e.message }));
  }, []);
  useEffect(load, [load]);

  async function add(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      await api("/staff", {
        method: "POST",
        body: {
          name: form.name,
          phone: form.phone,
          password: form.password,
          role: form.role,
          ...(form.role === "doctor"
            ? { specialty: form.specialty, slotMinutes: Number(form.slotMinutes), room: form.room || undefined, feePkr: form.feePkr ? Number(form.feePkr) : undefined }
            : {}),
        },
      });
      setMsg({ kind: "success", text: `${form.name} added. ${form.role === "doctor" ? "Set their working hours on the Doctor hours page." : ""}` });
      setForm({ ...form, name: "", phone: "", password: "", specialty: "", room: "", feePkr: "" });
      load();
    } catch (err) {
      setMsg({ kind: "error", text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function toggle(s: StaffRow) {
    try {
      await api(`/staff/${s.id}/active`, { method: "PATCH", body: { active: !s.active } });
      if (s.doctor) await api(`/staff/doctors/${s.doctor.id}`, { method: "PATCH", body: { active: !s.active } });
      load();
    } catch (err) {
      setMsg({ kind: "error", text: (err as Error).message });
    }
  }

  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });

  return (
    <Shell roles={["owner"]} title="Staff">
      <div className="stack">
        {msg && <Notice kind={msg.kind} onClose={() => setMsg(null)}>{msg.text}</Notice>}
        <div className="card" style={{ padding: 0 }}>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Name</th><th>Phone</th><th>Role</th><th>Details</th><th className="num">Account</th></tr></thead>
              <tbody>
                {staff.map((s) => (
                  <tr key={s.id} className={s.active ? "" : "dim"}>
                    <td style={{ fontWeight: 600 }}>{s.role === "doctor" ? `Dr ${s.name}` : s.name}</td>
                    <td>{s.phone}</td>
                    <td>{ROLE[s.role]}</td>
                    <td className="small">{s.doctor ? `${s.doctor.specialty} · ${s.doctor.slotMinutes} min${s.doctor.room ? ` · ${s.doctor.room}` : ""}${s.doctor.feePkr ? ` · Rs ${s.doctor.feePkr}` : ""}` : ""}</td>
                    <td className="num">
                      <button className="btn btn-sm" onClick={() => toggle(s)}>{s.active ? "Turn off" : "Turn on"}</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <form className="card form" onSubmit={add}>
          <h2>Add a staff member</h2>
          <div className="grid-2">
            <div className="field"><label htmlFor="n">Name</label><input id="n" value={form.name} onChange={set("name")} required /></div>
            <div className="field"><label htmlFor="p">Phone (their sign-in)</label><input id="p" inputMode="tel" value={form.phone} onChange={set("phone")} required /></div>
            <div className="field"><label htmlFor="pw">First password</label><input id="pw" type="text" value={form.password} onChange={set("password")} minLength={6} required /></div>
            <div className="field">
              <label htmlFor="r">Role</label>
              <select id="r" value={form.role} onChange={set("role")}>
                <option value="doctor">Doctor</option>
                <option value="reception">Front desk</option>
                <option value="owner">Owner</option>
              </select>
            </div>
            {form.role === "doctor" && (
              <>
                <div className="field"><label htmlFor="sp">Specialty</label><input id="sp" value={form.specialty} onChange={set("specialty")} required /></div>
                <div className="field">
                  <label htmlFor="sm">Visit length</label>
                  <select id="sm" value={form.slotMinutes} onChange={set("slotMinutes")}>
                    {[10, 15, 20, 30, 45, 60].map((m) => <option key={m} value={m}>{m} minutes</option>)}
                  </select>
                </div>
                <div className="field"><label htmlFor="rm">Room (optional)</label><input id="rm" value={form.room} onChange={set("room")} /></div>
                <div className="field"><label htmlFor="fee">Fee in Rs (optional)</label><input id="fee" inputMode="numeric" value={form.feePkr} onChange={set("feePkr")} /></div>
              </>
            )}
          </div>
          <div><button className="btn btn-primary" disabled={busy}>Add</button></div>
        </form>
      </div>
    </Shell>
  );
}
