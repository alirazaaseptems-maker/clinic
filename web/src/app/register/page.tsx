"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { PasswordField } from "@/components/PasswordField";
import { Notice } from "@/components/ui";
import { CLINIC_NAME } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export default function RegisterPage() {
  const { register } = useAuth();
  const router = useRouter();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await register(name, phone, password);
      router.replace("/patient");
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
          <h1>Create your account</h1>
          <p className="muted small" style={{ margin: 0 }}>Been to the clinic before? Use the same phone number and your past visits will show up.</p>
          {error && <Notice kind="error">{error}</Notice>}
          <div className="field">
            <label htmlFor="name">Full name</label>
            <input id="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} />
          </div>
          <div className="field">
            <label htmlFor="phone">Phone number</label>
            <input id="phone" inputMode="tel" autoComplete="tel" placeholder="03001234567" value={phone} onChange={(e) => setPhone(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <PasswordField id="password" autoComplete="new-password" minLength={6} value={password} onChange={setPassword} />
            <span className="muted small">At least 6 characters</span>
          </div>
          <button className="btn btn-primary btn-block" disabled={busy}>{busy ? "Creating…" : "Create account"}</button>
          <p className="muted small" style={{ margin: 0 }}>
            Already have one? <Link href="/login">Sign in</Link>
          </p>
        </form>
      </div>
    </div>
  );
}
