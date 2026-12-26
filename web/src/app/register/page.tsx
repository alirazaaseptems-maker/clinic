"use client";

import { activeLang, t } from "@/lib/lang";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AuthFrame } from "@/components/AuthFrame";
import { PasswordField } from "@/components/PasswordField";
import { Notice } from "@/components/ui";
import { ApiError } from "@/lib/api";
import { afterSignIn, useAuth } from "@/lib/auth";

export default function RegisterPage() {
  const { signIn } = useAuth();
  const router = useRouter();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [needsCode, setNeedsCode] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await signIn("/auth/register", { name: name.trim(), phone, password, lang: activeLang(), ...(needsCode ? { code } : {}) });
      router.replace(afterSignIn("patient"));
    } catch (err) {
      if (err instanceof ApiError && err.needsCode) setNeedsCode(true);
      else setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <AuthFrame>
      <div>
        <h1>{needsCode ? t("Check your messages") : t("Create your account")}</h1>
        <p className="muted" style={{ marginTop: 6 }}>
          {needsCode ? t("You've been to this clinic before. To keep your visits private, enter the 6-digit code we sent you.") : t("Been here before? Use the same phone number and your visits will be waiting for you.")}
        </p>
      </div>
      <form className="form" onSubmit={submit}>
        {error && <Notice kind="error">{error}</Notice>}
        {needsCode ? (
          <div className="field">
            <label htmlFor="code">{t("6-digit code")}</label>
            <input id="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} autoFocus required />
            <span className="hint">{t("No message? The front desk can give you a code.")}</span>
          </div>
        ) : (
          <>
            <div className="field">
              <label htmlFor="name">{t("Your name")}</label>
              <input id="name" autoComplete="name" minLength={2} maxLength={120} value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="phone">{t("Phone number")}</label>
              <input id="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="0300 1234567" value={phone} onChange={(e) => setPhone(e.target.value)} required />
            </div>
            <PasswordField id="password" label={t("Choose a password")} autoComplete="new-password" minLength={6} hint={t("At least 6 characters")} value={password} onChange={setPassword} />
          </>
        )}
        <button className="btn btn-primary btn-lg btn-block" disabled={busy}>{busy ? t("Please wait…") : needsCode ? t("Confirm and sign in") : t("Create account")}</button>
        {needsCode && <button type="button" className="link-btn" onClick={() => { setNeedsCode(false); setCode(""); setError(null); }}>{t("Use a different number")}</button>}
      </form>
      <span>{t("Already have an account?")} <Link href="/login">{t("Sign in")}</Link></span>
    </AuthFrame>
  );
}
