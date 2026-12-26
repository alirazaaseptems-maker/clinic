import { UR, type Key } from "./ur";

export type Lang = "en" | "ur";

let active: Lang = "en";
export const activeLang = () => active;
export function setActiveLang(l: Lang) {
  active = l;
}

/** The text in the reader's language, with {name} style blanks filled in. */
export function t(key: Key, vars?: Record<string, string | number>): string {
  const text: string = active === "ur" ? UR[key] : key;
  return vars ? text.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? "")) : text;
}

/** For words that come from the database, such as a specialty: translated if we know them. */
export function tx(text: string): string {
  return active === "ur" ? ((UR as Record<string, string>)[text] ?? text) : text;
}

/** Joins with the right comma for the language. */
export const list = (...parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(active === "ur" ? "، " : ", ");
