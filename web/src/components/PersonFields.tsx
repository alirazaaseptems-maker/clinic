"use client";

import { t, tx } from "@/lib/lang";
import { useState, type FormEvent } from "react";
import { api, type FamilyMember, type Gender } from "@/lib/api";
import { todayLocal } from "@/lib/format";
import { Dialog, useToast } from "./ui";

export interface Person {
  name: string;
  birthYear: string;
  gender: Gender | "";
}

export const personBody = (p: Person) => ({ name: p.name.trim(), birthYear: p.birthYear ? Number(p.birthYear) : null, gender: p.gender || null });

/** Name, birth year and gender. The last two help the doctor and are optional. */
export function PersonFields({ value, onChange, idPrefix }: { value: Person; onChange: (p: Person) => void; idPrefix: string }) {
  return (
    <>
      <div className="field">
        <label htmlFor={`${idPrefix}-name`}>{t("Name")}</label>
        <input id={`${idPrefix}-name`} dir="auto" minLength={2} maxLength={120} value={value.name} onChange={(e) => onChange({ ...value, name: e.target.value })} required />
      </div>
      <div className="two">
        <div className="field">
          <label htmlFor={`${idPrefix}-year`}>{t("Year of birth")}</label>
          <input id={`${idPrefix}-year`} type="number" inputMode="numeric" min={1900} max={Number(todayLocal().slice(0, 4))} placeholder="1990" value={value.birthYear} onChange={(e) => onChange({ ...value, birthYear: e.target.value })} />
        </div>
        <div className="field">
          <label htmlFor={`${idPrefix}-gender`}>{t("Gender")}</label>
          <select id={`${idPrefix}-gender`} value={value.gender} onChange={(e) => onChange({ ...value, gender: e.target.value as Gender | "" })}>
            <option value="">{t("Prefer not to say")}</option>
            <option value="female">{t("Female")}</option>
            <option value="male">{t("Male")}</option>
            <option value="other">{t("Other")}</option>
          </select>
        </div>
      </div>
    </>
  );
}

/** Adds someone to an account. The front desk passes the patient's id. */
export function AddFamilyDialog({ patientId, onClose, onAdded }: { patientId?: number; onClose: () => void; onAdded: (m: FamilyMember) => void }) {
  const toast = useToast();
  const [person, setPerson] = useState<Person>({ name: "", birthYear: "", gender: "" });
  const [relation, setRelation] = useState("Child");
  const [busy, setBusy] = useState(false);
  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const m = await api<FamilyMember>(patientId ? `/patients/${patientId}/family` : "/family", { method: "POST", body: { ...personBody(person), relation } });
      onAdded(m);
      onClose();
    } catch (err) {
      toast.fail(err);
      setBusy(false);
    }
  }
  return (
    <Dialog title={t("Add a family member")} onClose={onClose}>
      <form className="form" onSubmit={save}>
        <PersonFields idPrefix="family" value={person} onChange={setPerson} />
        <div className="field">
          <label htmlFor="relation">{t("Relation")}</label>
          <select id="relation" value={relation} onChange={(e) => setRelation(e.target.value)}>
            {["Child", "Wife", "Husband", "Mother", "Father", "Brother or sister", "Grandparent", "Other"].map((r) => <option key={r} value={r}>{tx(r)}</option>)}
          </select>
        </div>
        <div className="dialog-foot">
          <button type="button" className="btn" onClick={onClose}>{t("Cancel")}</button>
          <button className="btn btn-primary" disabled={busy}>{person.name.trim() ? t("Add {name}", { name: person.name.trim() }) : t("Add")}</button>
        </div>
      </form>
    </Dialog>
  );
}
