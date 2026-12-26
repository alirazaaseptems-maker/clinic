"use client";

import { useEffect, useState, type FormEvent } from "react";
import { api, type FamilyMember } from "@/lib/api";
import { personBody, PersonFields, type Person } from "./PersonFields";
import { Dialog, Notice, useToast } from "./ui";

export interface FoundPatient { id: number; name: string; phone: string; family: FamilyMember[] }

/** Registers a patient. If the phone number is already on file, it offers that person instead of making a copy. */
export function NewPatientDialog({ start, onClose, onSaved }: { start?: { name?: string; phone?: string }; onClose: () => void; onSaved: (p: FoundPatient, isNew: boolean) => void }) {
  const toast = useToast();
  const [phone, setPhone] = useState(start?.phone ?? "");
  const [person, setPerson] = useState<Person>({ name: start?.name ?? "", birthYear: "", gender: "" });
  const [match, setMatch] = useState<{ digits: string; found: FoundPatient | null }>({ digits: "", found: null });
  const [busy, setBusy] = useState(false);

  // The last ten digits are the same however the number is written: 0300…, +92 300… or 92300…
  const digits = phone.replace(/\D/g, "").slice(-10);
  useEffect(() => {
    if (digits.length < 10) return;
    const t = setTimeout(() => {
      api<FoundPatient[]>(`/patients/search?q=${digits}`).then((l) => setMatch({ digits, found: l.find((p) => p.phone.endsWith(digits)) ?? null })).catch(() => {});
    }, 200);
    return () => clearTimeout(t);
  }, [digits]);
  const existing = match.digits === digits ? match.found : null;

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const p = await api<FoundPatient>("/patients", { method: "POST", body: { ...personBody(person), phone } });
      toast.ok(`${p.name} added`);
      onClose();
      onSaved(p, true);
    } catch (err) {
      toast.fail(err);
      setBusy(false);
    }
  }
  return (
    <Dialog title="New patient" lead="The phone number is how they sign in and how we find them next time." onClose={onClose}>
      <form className="form" onSubmit={save}>
        <div className="field">
          <label htmlFor="np-phone">Phone number</label>
          <input id="np-phone" type="tel" inputMode="tel" autoComplete="off" placeholder="0300 1234567" value={phone} onChange={(e) => setPhone(e.target.value)} autoFocus={!start?.phone} required />
        </div>
        {existing ? (
          <Notice><strong>{existing.name}</strong> already uses this number{existing.family.length ? `, with ${existing.family.map((m) => m.name).join(", ")} on the same account` : ""}. For a child or parent, open {existing.name} and add a family member.</Notice>
        ) : <PersonFields idPrefix="np" value={person} onChange={setPerson} />}
        <div className="dialog-foot">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          {existing
            ? <button type="button" className="btn btn-primary" onClick={() => { onClose(); onSaved(existing, false); }}>Open {existing.name}</button>
            : <button className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : "Add patient"}</button>}
        </div>
      </form>
    </Dialog>
  );
}
