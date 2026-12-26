"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { PasswordField } from "@/components/PasswordField";
import { Notice } from "@/components/ui";
import { CLINIC_NAME } from "@/lib/api";
import { HOME_FOR_ROLE, useAuth } from "@/lib/auth";

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const user = await login(phone, password);
      router.replace(HOME_FOR_ROLE[user.role]);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="center-page">
      <div className="auth">
        <Link href="/" className="brand">
          <span className="brand-mark" aria-hidden="true">+</span>
          {CLINIC_NAME}
        </Link>
        <form className="card form" onSubmit={submit}>
          <h1>Sign in</h1>
          {error && <Notice kind="error">{error}</Notice>}
          <div className="field">
            <label htmlFor="phone">Phone number</label>
            <input id="phone" inputMode="tel" autoComplete="tel" placeholder="03001234567" value={phone} onChange={(e) => setPhone(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <PasswordField id="password" autoComplete="current-password" value={password} onChange={setPassword} />
          </div>
          <button className="btn btn-primary btn-block" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
          <p className="muted small" style={{ margin: 0 }}>
            New here? <Link href="/register">Create an account</Link>
          </p>
        </form>
      </div>
    </div>
  );
}
