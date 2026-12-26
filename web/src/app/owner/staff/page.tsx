"use client";

import { KeyRound, Pencil, Power, UserPlus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Select } from "@/components/Select";
import { Shell } from "@/components/Shell";
import { Confirm, Dialog, Loading, Menu, Notice, StatusBadge, useToast } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { rs } from "@/lib/format";
import { useLive } from "@/lib/hooks";

type Role = "reception" | "doctor" | "owner";
interface StaffRow { id: number; name: string; phone: string; role: Role; active: boolean; doctor: { id: number; specialty: string; slotMinutes: number; room: string | null; feePkr: number | null; active: boolean } | null }
const ROLE: Record<Role, string> = { reception: "Front desk", doctor: "Doctor", owner: "Owner" };

/** Adds a team member, or edits a doctor's details. */
function StaffDialog({ doctor, onClose, onSaved }: { doctor?: StaffRow; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [f, setF] = useState({ role: (doctor?.role ?? "doctor") as Role, name: doctor?.name ?? "", phone: "", password: "", specialty: doctor?.doctor?.specialty ?? "", slotMinutes: "20", room: doctor?.doctor?.room ?? "", feePkr: doctor?.doctor?.feePkr ? String(doctor.doctor.feePkr) : "" });
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const details = { specialty: f.specialty.trim(), room: f.room.trim(), feePkr: f.feePkr ? Number(f.feePkr) : 0 };
    try {
      if (doctor) await api(`/staff/doctors/${doctor.doctor!.id}`, { method: "PATCH", body: { name: f.name.trim(), ...details } });
      else await api("/staff", { method: "POST", body: { name: f.name.trim(), phone: f.phone, password: f.password, role: f.role, ...(f.role === "doctor" ? { ...details, slotMinutes: Number(f.slotMinutes) } : {}) } });
      toast.ok(doctor ? "Details saved" : f.role === "doctor" ? `Dr ${f.name} added. Next, set their hours in Doctor schedules.` : `${f.name} added`);
      onSaved();
      onClose();
    } catch (err) {
      toast.fail(err);
      setBusy(false);
    }
  }
  return (
    <Dialog title={doctor ? `Edit Dr ${doctor.name}` : "Add a team member"} onClose={onClose}>
      <form className="form" onSubmit={save}>
        {!doctor && (
          <div className="field"><label htmlFor="s-role">Their job</label>
            <Select id="s-role" value={f.role} onChange={(role) => setF({ ...f, role })} options={[{ value: "doctor", label: "Doctor", hint: "Sees their own patients and writes notes" }, { value: "reception", label: "Front desk", hint: "Books, checks in and takes fees" }, { value: "owner", label: "Owner", hint: "Sees everything except doctors' private findings" }]} />
          </div>
        )}
        <div className="field"><label htmlFor="s-name">Name{f.role === "doctor" ? ", without Dr" : ""}</label><input id="s-name" minLength={2} maxLength={120} value={f.name} onChange={set("name")} required /></div>
        {!doctor && (
          <div className="two">
            <div className="field"><label htmlFor="s-phone">Phone number</label><input id="s-phone" type="tel" value={f.phone} onChange={set("phone")} placeholder="0300 1234567" required /><span className="hint">They sign in with this.</span></div>
            <div className="field"><label htmlFor="s-pass">First password</label><input id="s-pass" minLength={6} maxLength={72} autoComplete="off" value={f.password} onChange={set("password")} required /><span className="hint">Ask them to change it.</span></div>
          </div>
        )}
        {f.role === "doctor" && (
          <>
            <div className="field"><label htmlFor="s-spec">Specialty</label><input id="s-spec" minLength={2} maxLength={120} placeholder="General Physician" value={f.specialty} onChange={set("specialty")} required /></div>
            <div className="two">
              <div className="field"><label htmlFor="s-room">Room</label><input id="s-room" maxLength={60} placeholder="Room 1" value={f.room} onChange={set("room")} /></div>
              <div className="field"><label htmlFor="s-fee">Fee in rupees</label><input id="s-fee" type="number" min={0} max={1000000} value={f.feePkr} onChange={set("feePkr")} /></div>
              {!doctor && <div className="field"><label htmlFor="s-len">One visit takes</label><Select id="s-len" value={f.slotMinutes} onChange={(slotMinutes) => setF({ ...f, slotMinutes })} options={[10, 15, 20, 30, 45, 60].map((m) => ({ value: String(m), label: `${m} minutes` }))} /></div>}
            </div>
          </>
        )}
        <div className="dialog-foot"><button type="button" className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy}>{doctor ? "Save details" : "Add to team"}</button></div>
      </form>
    </Dialog>
  );
}

function PasswordDialog({ s, onClose }: { s: StaffRow; onClose: () => void }) {
  const toast = useToast();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Dialog title={`New password for ${s.name}`} onClose={onClose}>
      <form className="form" onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          await api(`/staff/${s.id}/password`, { method: "POST", body: { password } });
          toast.ok(`Password changed. ${s.name} is signed out everywhere.`);
          onClose();
        } catch (err) {
          toast.fail(err);
          setBusy(false);
        }
      }}>
        <div className="field"><label htmlFor="np">New password</label><input id="np" minLength={6} maxLength={72} autoComplete="off" value={password} onChange={(e) => setPassword(e.target.value)} required /><span className="hint">At least 6 characters. Tell them in person, and ask them to change it.</span></div>
        <div className="dialog-foot"><button type="button" className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy}>Change password</button></div>
      </form>
    </Dialog>
  );
}

export default function StaffPage() {
  const { user } = useAuth();
  const toast = useToast();
  const { data, error, reload } = useLive<StaffRow[]>(user?.role === "owner" ? "/staff" : null, 0);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<StaffRow | null>(null);
  const [password, setPassword] = useState<StaffRow | null>(null);
  const [off, setOff] = useState<StaffRow | null>(null);
  const icon = { size: 18, "aria-hidden": true } as const;

  async function setActive(s: StaffRow, active: boolean) {
    try {
      await api(`/staff/${s.id}/active`, { method: "PATCH", body: { active } });
      toast.ok(active ? `${s.name} can sign in again` : `${s.name} is switched off and signed out`);
    } catch (e) {
      toast.fail(e);
    }
    reload();
  }

  return (
    <Shell roles={["owner"]} title="Team" actions={<button className="btn btn-primary" onClick={() => setAdding(true)}><UserPlus size={20} aria-hidden />Add someone</button>}>
      {error && <Notice kind="error">{error}</Notice>}
      {!data ? <Loading /> : (
        <div className="team">
          {(["doctor", "reception", "owner"] as const).map((role) => {
            const list = data.filter((s) => s.role === role);
            return list.length > 0 && (
              <section key={role} className={`card team-${role}`}>
                <h2 style={{ marginBottom: 12 }}>{role === "doctor" ? "Doctors" : role === "owner" ? "Owners" : ROLE[role]}</h2>
                <div className="list">
                  {list.map((s) => (
                    <div key={s.id} className="list-row">
                      <div className="grow">
                        <div className="strong">{s.role === "doctor" ? `Dr ${s.name}` : s.name}</div>
                        <div className="muted small">{[s.phone, s.doctor?.specialty, s.doctor?.room, s.doctor?.feePkr ? `fee ${rs(s.doctor.feePkr)}` : "", s.doctor ? `${s.doctor.slotMinutes} min visits` : ""].filter(Boolean).join(", ")}</div>
                      </div>
                      {!s.active && <StatusBadge status="cancelled" label="Switched off" />}
                      <Menu label={`More for ${s.name}`} items={[
                        ...(s.doctor ? [{ label: "Edit details", icon: <Pencil {...icon} />, onClick: () => setEditing(s) }] : []),
                        ...(s.role !== "owner" ? [{ label: "Set a new password", icon: <KeyRound {...icon} />, onClick: () => setPassword(s) }] : []),
                        ...(s.id !== user?.id ? [s.active ? { label: "Switch off account", icon: <Power {...icon} />, danger: true, onClick: () => setOff(s) } : { label: "Switch on account", icon: <Power {...icon} />, onClick: () => setActive(s, true) }] : []),
                      ]} />
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
      {adding && <StaffDialog onClose={() => setAdding(false)} onSaved={reload} />}
      {editing && <StaffDialog doctor={editing} onClose={() => setEditing(null)} onSaved={reload} />}
      {password && <PasswordDialog s={password} onClose={() => setPassword(null)} />}
      {off && <Confirm danger title={`Switch off ${off.name}?`} yes="Switch off" onClose={() => setOff(null)} onYes={() => setActive(off, false)}>They&apos;re signed out straight away.{off.doctor ? " Patients can't book them. Visits already booked stay, so check Today's queue and call those patients." : ""}</Confirm>}
    </Shell>
  );
}
