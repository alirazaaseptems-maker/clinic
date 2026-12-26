"use client";

import { t } from "@/lib/lang";
import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";

/** Password box with an eye button to show or hide what's typed. */
export function PasswordField({ id, label, value, onChange, autoComplete, minLength, hint }: { id: string; label: string; value: string; onChange: (v: string) => void; autoComplete: string; minLength?: number; hint?: string }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="password-wrap">
        <input id={id} type={visible ? "text" : "password"} autoComplete={autoComplete} autoCapitalize="none" autoCorrect="off" spellCheck={false} minLength={minLength} maxLength={72} value={value} onChange={(e) => onChange(e.target.value)} aria-describedby={hint ? `${id}-hint` : undefined} required />
        <button type="button" className="eye-btn" onClick={() => setVisible((v) => !v)} aria-label={visible ? t("Hide password") : t("Show password")}>
          {visible ? <EyeOff size={21} aria-hidden /> : <Eye size={21} aria-hidden />}
        </button>
      </div>
      {hint && <span className="hint" id={`${id}-hint`}>{hint}</span>}
    </div>
  );
}
