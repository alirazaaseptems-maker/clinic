"use client";

import { Rich, useLang } from "@/lib/i18n";
import { list, t, tx } from "@/lib/lang";
import { ChevronRight, LogOut, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { PasswordField } from "@/components/PasswordField";
import { AddFamilyDialog, personBody, PersonFields, type Person } from "@/components/PersonFields";
import { Shell } from "@/components/Shell";
import { Confirm, Loading, Segmented, useToast } from "@/components/ui";
import { api, type FamilyMember, type User } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { personLine } from "@/lib/format";
import { useLive } from "@/lib/hooks";

function Profile({ user }: { user: User }) {
  const { setUser } = useAuth();
  const toast = useToast();
  const [p, setP] = useState<Person>({ name: user.name, birthYear: user.birthYear ? String(user.birthYear) : "", gender: user.gender ?? "" });
  const [busy, setBusy] = useState(false);
  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      setUser(await api<User>("/auth/me", { method: "PATCH", body: user.role === "patient" ? personBody(p) : { name: p.name.trim() } }));
      toast.ok(t("Details saved"));
    } catch (err) {
      toast.fail(err);
    }
    setBusy(false);
  }
  return (
    <form className="card form" onSubmit={save}>
      <h2>{t("My details")}</h2>
      {user.role === "patient" ? <PersonFields idPrefix="me" value={p} onChange={setP} /> : (
        <div className="field"><label htmlFor="me-name">{t("Name")}</label><input id="me-name" minLength={2} maxLength={120} value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} required /></div>
      )}
      {user.role === "patient" && <p className="muted"><Rich text={t("You sign in with **{phone}**. To change this number, ask the front desk.", { phone: user.phone })} /></p>}
      <div><button className="btn btn-primary" disabled={busy}>{t("Save details")}</button></div>
    </form>
  );
}

function Language() {
  const { lang, setLang } = useLang();
  return (
    <section className="card between">
      <h2>{t("Language")}</h2>
      <Segmented label={t("Language")} value={lang} onChange={setLang} options={[{ value: "en", label: "English" }, { value: "ur", label: "اردو" }]} />
    </section>
  );
}

function Family() {
  const toast = useToast();
  const family = useLive<FamilyMember[]>("/family", 0);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<FamilyMember | null>(null);
  return (
    <section className="card stack">
      <div className="between">
        <h2>{t("Family")}</h2>
        <button className="btn btn-sm" onClick={() => setAdding(true)}><Plus size={18} aria-hidden />{t("Add someone")}</button>
      </div>
      <p className="muted">{t("Book for your children or parents with your own phone number.")}</p>
      {!family.data ? <Loading rows={1} /> : family.data.length > 0 && (
        <div className="list">
          {family.data.map((m) => (
            <div key={m.id} className="list-row">
              <div className="grow">
                <div className="strong">{m.name}</div>
                <div className="muted">{list(tx(m.relation), personLine(m))}</div>
              </div>
              <button className="btn btn-sm btn-plain" onClick={() => setRemoving(m)}>{t("Remove")}</button>
            </div>
          ))}
        </div>
      )}
      {adding && <AddFamilyDialog onClose={() => setAdding(false)} onAdded={(m) => { family.reload(); toast.ok(t("{name} added", { name: m.name })); }} />}
      {removing && (
        <Confirm title={t("Remove {name}?", { name: removing.name })} yes={t("Remove")} danger onClose={() => setRemoving(null)} onYes={async () => {
          try {
            await api(`/family/${removing.id}`, { method: "DELETE" });
            toast.ok(t("{name} removed", { name: removing.name }));
          } catch (e) {
            toast.fail(e);
          }
          family.reload();
        }}>{t("You won't be able to book for them. Their past visits stay on record.")}</Confirm>
      )}
    </section>
  );
}

function Password() {
  const { signIn } = useAuth();
  const toast = useToast();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [busy, setBusy] = useState(false);
  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await signIn("/auth/password", { current, next });
      setCurrent("");
      setNext("");
      toast.ok(t("Password changed. Other devices are signed out."));
    } catch (err) {
      toast.fail(err);
    }
    setBusy(false);
  }
  return (
    <form className="card form" onSubmit={save}>
      <h2>{t("Password")}</h2>
      <PasswordField id="current" label={t("Current password")} autoComplete="current-password" value={current} onChange={setCurrent} />
      <PasswordField id="next" label={t("New password")} autoComplete="new-password" minLength={6} hint={t("At least 6 characters")} value={next} onChange={setNext} />
      <div><button className="btn" disabled={busy}>{t("Change password")}</button></div>
    </form>
  );
}

export default function AccountPage() {
  const { user, logout } = useAuth();
  const router = useRouter();
  return (
    <Shell roles={["patient", "reception", "doctor", "owner"]} title={t("My account")} actions={<button className="btn" onClick={() => { logout(); router.replace("/login"); }}><LogOut size={20} aria-hidden />{t("Sign out")}</button>}>
      {user && (
        <div className="stack" style={{ maxWidth: 640 }}>
          {user.role === "owner" && (
            <div className="card list">
              {[["/desk/hours", "Doctor schedules"], ["/owner/staff", "Team"], ["/display", "Waiting-room screen"]].map(([href, label]) => (
                <Link key={href} href={href} className="list-row strong" style={{ color: "inherit", textDecoration: "none" }}><span className="grow">{label}</span><ChevronRight size={20} aria-hidden /></Link>
              ))}
            </div>
          )}
          {user.role === "patient" && <Language />}
          <Profile key={user.id} user={user} />
          {user.role === "patient" && <Family />}
          <Password />
        </div>
      )}
    </Shell>
  );
}
