"use client";

import { t } from "@/lib/lang";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { AuthFrame } from "@/components/AuthFrame";
import { PasswordField } from "@/components/PasswordField";
import { Notice, Segmented } from "@/components/ui";
import { HOME_FOR_ROLE, useAuth } from "@/lib/auth";

export default function LoginPage() {
  const { signIn, user } = useAuth();
  const router = useRouter();
  const [who, setWho] = useState<"patient" | "staff">("patient");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user) router.replace(HOME_FOR_ROLE[user.role]);
  }, [user, router]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await signIn("/auth/login", { phone, password });
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <AuthFrame>
      <Segmented label={t("Who is signing in")} value={who} onChange={setWho} options={[{ value: "patient", label: t("I'm a patient") }, { value: "staff", label: t("I work here") }]} />
      <div>
        <h1>{who === "patient" ? t("Sign in") : t("Staff sign in")}</h1>
        <p className="muted" style={{ marginTop: 6 }}>{who === "patient" ? t("Use the phone number you gave the clinic.") : t("For the front desk, doctors and the owner.")}</p>
      </div>
      <form className="form" onSubmit={submit}>
        {error && <Notice kind="error">{error}</Notice>}
        <div className="field">
          <label htmlFor="phone">{t("Phone number")}</label>
          <input id="phone" type="tel" inputMode="tel" autoComplete="username" placeholder="0300 1234567" value={phone} onChange={(e) => setPhone(e.target.value)} required />
        </div>
        <PasswordField id="password" label={t("Password")} autoComplete="current-password" value={password} onChange={setPassword} />
        <button className="btn btn-primary btn-lg btn-block" disabled={busy}>{busy ? t("Signing in…") : t("Sign in")}</button>
      </form>
      <div className="stack-sm">
        <Link href="/forgot">{t("Forgot your password?")}</Link>
        {who === "patient" ? <span>{t("New here?")} <Link href="/register">{t("Create an account")}</Link></span> : <span className="muted">{t("No account yet? Ask the clinic owner to add you.")}</span>}
      </div>
    </AuthFrame>
  );
}
