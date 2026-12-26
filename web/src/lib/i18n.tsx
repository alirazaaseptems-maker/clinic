"use client";

import { Languages } from "lucide-react";
import { createContext, Fragment, useContext, useLayoutEffect, useState, type ReactNode } from "react";
import { api, getToken } from "./api";
import { useAuth } from "./auth";
import { activeLang, setActiveLang, type Lang } from "./lang";

const LANG_KEY = "clinic.lang";
const LangContext = createContext<{ lang: Lang; setLang: (l: Lang) => void }>({ lang: "en", setLang: () => {} });

/** Runs before the first paint, so Urdu readers never see a flash of English. */
export const LANG_SCRIPT = `try{if(localStorage.getItem("${LANG_KEY}")==="ur"){document.documentElement.lang="ur";document.documentElement.dir="rtl";document.documentElement.dataset.wait=""}}catch(e){}`;

/**
 * Patients choose English or Urdu. Staff screens are in English, whatever the
 * patient before them chose on the same computer.
 */
export function LangProvider({ children }: { children: ReactNode }) {
  const { user, setUser } = useAuth();
  const [chosen, setChosen] = useState<Lang>("en");
  const lang: Lang = user && user.role !== "patient" ? "en" : chosen;
  setActiveLang(lang);

  useLayoutEffect(() => {
    let saved: string | null = null;
    try {
      saved = window.localStorage.getItem(LANG_KEY);
    } catch {
      // no storage: English for this visit
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the saved choice is only known in the browser
    if (saved === "ur") setChosen("ur");
  }, []);
  useLayoutEffect(() => {
    const html = document.documentElement;
    html.lang = lang;
    html.dir = lang === "ur" ? "rtl" : "ltr";
    if (lang === chosen) delete html.dataset.wait;
  }, [lang, chosen]);

  function setLang(next: Lang) {
    setChosen(next);
    try {
      window.localStorage.setItem(LANG_KEY, next);
    } catch {
      // fine: it lasts until the page is closed
    }
    // Remember it with the account, so messages go out in the same language.
    if (user && getToken()) api<typeof user>("/auth/me", { method: "PATCH", body: { lang: next } }).then(setUser).catch(() => {});
  }

  // The key redraws every screen in the new language.
  return <LangContext.Provider value={{ lang, setLang }}><Fragment key={lang}>{children}</Fragment></LangContext.Provider>;
}

export const useLang = () => useContext(LangContext);

/** Shows the language you'd switch to, written in that language. */
export function LangButton() {
  const { lang, setLang } = useLang();
  const next = lang === "ur" ? "en" : "ur";
  return (
    <button type="button" className="btn btn-sm lang-btn" lang={next} onClick={() => setLang(next)}>
      <Languages size={18} aria-hidden />
      {next === "ur" ? "اردو" : "English"}
    </button>
  );
}

/** Turns **this** into bold text. */
export function Rich({ text }: { text: string }) {
  return <>{text.split("**").map((part, i) => (i % 2 ? <strong key={i} style={{ color: "var(--text)" }}>{part}</strong> : part))}</>;
}

export { activeLang };
