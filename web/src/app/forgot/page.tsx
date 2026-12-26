"use client";

import { t } from "@/lib/lang";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AuthFrame } from "@/components/AuthFrame";
import { PasswordField } from "@/components/PasswordField";
import { Notice } from "@/components/ui";
import { api } from "@/lib/api";
import { HOME_FOR_ROLE, useAuth } from "@/lib/auth";

export default function ForgotPage() {
  const { signIn } = useAuth();
  const router = useRouter();
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [sent, setSent] = useState(false);
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (step === "phone") {
        await api("/auth/forgot", { method: "POST", body: { phone } });
        setSent(true);
        setStep("code");
      } else {
        const user = await signIn("/auth/reset", { phone, code, password });
        router.replace(HOME_FOR_ROLE[user.role]);
        return;
      }
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy(false);
  }

  return (
    <AuthFrame>
      <div>
        <h1>{step === "phone" ? t("Reset your password") : t("Choose a new password")}</h1>
        <p className="muted" style={{ marginTop: 6 }}>
          {step === "phone" ? t("We'll send a 6-digit code to your phone.") : sent ? t("If that number has an account, a code is on its way. It works for 15 minutes.") : t("Enter the code the front desk gave you.")}
        </p>
      </div>
      <form className="form" onSubmit={submit}>
        {error && <Notice kind="error">{error}</Notice>}
        {(step === "phone" || !sent) && (
          <div className="field">
            <label htmlFor="phone">{t("Phone number")}</label>
            <input id="phone" type="tel" inputMode="tel" autoComplete="username" placeholder="0300 1234567" value={phone} onChange={(e) => setPhone(e.target.value)} required />
          </div>
        )}
        {step === "code" && (
          <>
            <div className="field">
              <label htmlFor="code">{t("6-digit code")}</label>
              <input id="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} required />
            </div>
            <PasswordField id="password" label={t("New password")} autoComplete="new-password" minLength={6} hint={t("At least 6 characters")} value={password} onChange={setPassword} />
          </>
        )}
        <button className="btn btn-primary btn-lg btn-block" disabled={busy}>{busy ? t("Please wait…") : step === "phone" ? t("Send the code") : t("Save and sign in")}</button>
        {step === "phone" && <button type="button" className="link-btn" onClick={() => { setError(null); setStep("code"); }}>{t("I already have a code from the front desk")}</button>}
        {step === "code" && <button type="button" className="link-btn" onClick={() => { setError(null); setSent(false); setStep("phone"); }}>{t("Send a new code")}</button>}
      </form>
      <Link href="/login">{t("Back to sign in")}</Link>
    </AuthFrame>
  );
}
