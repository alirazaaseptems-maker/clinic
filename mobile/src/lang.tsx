import * as SecureStore from 'expo-secure-store';
import { createContext, Fragment, useContext, useEffect, useState, type ReactNode } from 'react';
import { UR, type Key } from './ur';

export type Lang = 'en' | 'ur';
const LANG_KEY = 'clinic_lang';

let active: Lang = 'en';
export const activeLang = () => active;

/** The text in the reader's language, with {name} style blanks filled in. */
export function t(key: Key, vars?: Record<string, string | number>): string {
  const text: string = active === 'ur' ? UR[key] : key;
  return vars ? text.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? '')) : text;
}

/** For words that come from the clinic's database, such as a specialty: translated if we know them. */
export const tx = (text: string): string => (active === 'ur' ? ((UR as Record<string, string>)[text] ?? text) : text);

/** Joins with the right comma for the language. */
export const list = (...parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(active === 'ur' ? '، ' : ', ');

const LangContext = createContext<{ lang: Lang; setLang: (l: Lang) => void }>({ lang: 'en', setLang: () => {} });
export const useLang = () => useContext(LangContext);

/** Remembers the choice on the phone. Changing it redraws every screen in the new language. */
export function LangProvider({ children, waiting }: { children: ReactNode; waiting: ReactNode }) {
  const [lang, set] = useState<Lang | null>(null);
  useEffect(() => {
    SecureStore.getItemAsync(LANG_KEY).then((v) => set(v === 'ur' ? 'ur' : 'en')).catch(() => set('en'));
  }, []);
  if (!lang) return <>{waiting}</>;
  active = lang;
  const setLang = (l: Lang) => {
    set(l);
    SecureStore.setItemAsync(LANG_KEY, l).catch(() => {});
  };
  return <LangContext.Provider value={{ lang, setLang }}><Fragment key={lang}>{children}</Fragment></LangContext.Provider>;
}
