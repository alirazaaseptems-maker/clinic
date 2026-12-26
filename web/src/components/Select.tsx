"use client";

import { Check, ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { time12 } from "@/lib/format";
import { t } from "@/lib/lang";
import { Pop } from "./Pop";

export interface Option<V extends string> { value: V; label: string; hint?: string }

/** Our own dropdown. Arrow keys, Home, End, Enter and typing the first letters all work. */
export function Select<V extends string>({ id, label, value, onChange, options, placeholder = t("Choose"), icon, small, className = "" }: { id?: string; /** only when there is no visible label */ label?: string; value: V; onChange: (v: V) => void; options: Option<V>[]; placeholder?: string; icon?: ReactNode; small?: boolean; className?: string }) {
  const uid = useId();
  const listId = `${uid}-list`;
  const button = useRef<HTMLButtonElement>(null);
  const items = useRef<HTMLUListElement>(null);
  const typed = useRef({ text: "", at: 0 });
  const [open, setOpen] = useState(false);
  const picked = options.findIndex((o) => o.value === value);
  const [at, setAt] = useState(0);
  const current = options[picked];

  useEffect(() => {
    if (open) items.current?.children[at]?.scrollIntoView({ block: "nearest" });
  }, [open, at]);

  const show = () => { setAt(Math.max(0, picked)); setOpen(true); };
  const pick = (i: number) => {
    if (options[i]) onChange(options[i].value);
    setOpen(false);
    button.current?.focus();
  };

  function onKey(e: KeyboardEvent) {
    const last = options.length - 1;
    if (e.key === "Tab") return setOpen(false);
    if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Home" || e.key === "End") {
      e.preventDefault();
      if (!open) return show();
      return setAt(e.key === "Home" ? 0 : e.key === "End" ? last : Math.max(0, Math.min(last, at + (e.key === "ArrowDown" ? 1 : -1))));
    }
    if (e.key === "Enter" || (e.key === " " && Date.now() - typed.current.at > 600)) {
      e.preventDefault();
      return open ? pick(at) : show();
    }
    if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) {
      const now = Date.now();
      typed.current = { text: (now - typed.current.at < 600 ? typed.current.text : "") + e.key.toLowerCase(), at: now };
      const hit = options.findIndex((o) => o.label.toLowerCase().startsWith(typed.current.text));
      if (hit >= 0) { if (open) setAt(hit); else onChange(options[hit].value); }
    }
  }

  return (
    <>
      <button
        ref={button} id={id} type="button" role="combobox" className={`select ${small ? "select-sm" : ""} ${className}`}
        aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? listId : undefined} aria-activedescendant={open ? `${uid}-${at}` : undefined}
        aria-label={label ? `${label}: ${current?.label ?? placeholder}` : undefined}
        onClick={() => (open ? setOpen(false) : show())} onKeyDown={onKey}
      >
        {icon}
        <span className={current ? "grow" : "grow placeholder"}>{current?.label ?? placeholder}</span>
        <ChevronDown size={18} aria-hidden className="chev" />
      </button>
      {open && (
        <Pop anchor={button} onClose={() => setOpen(false)} match>
          <ul ref={items} id={listId} role="listbox" aria-label={label} className="options">
            {options.map((o, i) => (
              <li key={o.value} id={`${uid}-${i}`} role="option" aria-selected={i === picked} className={i === at ? "at" : undefined} onPointerMove={() => { if (at !== i) setAt(i); }} onClick={() => pick(i)}>
                <span className="grow">{o.label}{o.hint && <span className="option-hint">{o.hint}</span>}</span>
                {i === picked && <Check size={18} aria-hidden />}
              </li>
            ))}
          </ul>
        </Pop>
      )}
    </>
  );
}

const QUARTERS = Array.from({ length: 96 }, (_, i) => `${String(Math.floor(i / 4)).padStart(2, "0")}:${String((i % 4) * 15).padStart(2, "0")}`);

/** A time of day, in quarter hours. */
export function TimeSelect({ label, value, onChange, after }: { label: string; value: string; onChange: (v: string) => void; /** leaves out times up to this one */ after?: string }) {
  const times = [...new Set([...QUARTERS.filter((q) => q >= "06:00" && (!after || q > after)), value, ...(after ? ["23:59"] : [])])].filter(Boolean).sort();
  return <Select small label={label} value={value} onChange={onChange} options={times.map((v) => ({ value: v, label: v === "23:59" ? "Midnight" : time12(v) }))} className="time-select" />;
}
