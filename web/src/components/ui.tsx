"use client";

import { AlertCircle, CheckCircle2, Info, MoreHorizontal, X } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { STATUS_LABEL } from "@/lib/format";
import { t, tx } from "@/lib/lang";
import { Pop } from "./Pop";

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  return <span className={`badge badge-${status}`}>{label ?? tx(STATUS_LABEL[status] ?? status)}</span>;
}

export function Notice({ kind = "info", children, action }: { kind?: "info" | "error" | "success" | "warn"; children: ReactNode; action?: ReactNode }) {
  const Icon = kind === "success" ? CheckCircle2 : kind === "info" ? Info : AlertCircle;
  return (
    <div className={`notice notice-${kind}`} role={kind === "error" ? "alert" : "status"}>
      <Icon size={20} aria-hidden />
      <div className="grow">{children}</div>
      {action}
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <strong>{title}</strong>
      {children}
    </div>
  );
}

export function Loading({ rows = 3 }: { rows?: number }) {
  return (
    <div className="stack-sm" role="status" aria-label={t("Loading")}>
      {Array.from({ length: rows }, (_, i) => <div key={i} className="skeleton" />)}
    </div>
  );
}

/** The number a patient is called by. Lit only while that token is being called. */
export function Slip({ no, lit, label }: { no: number | null; lit?: boolean; label?: string }) {
  return (
    <div className={`slip num ${lit ? "lit" : ""}`}>
      <span className="slip-label">{label ?? t("Token")}</span>
      <span className="slip-no">{no ?? "–"}</span>
    </div>
  );
}

export function Token({ no, status }: { no: number | null; status?: string }) {
  return (
    <span className={`token num ${status === "with_doctor" ? "lit" : status === "checked_in" ? "in" : ""}`}>
      <span className="sr-only">{t("Token")} </span>
      {no ?? "–"}
    </span>
  );
}

export function Segmented<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: string; count?: number }[]; label: string }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
          {o.label}
          {o.count !== undefined && <span className="count num">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

/**
 * Pop-up built on the browser's own dialog, so focus and Escape work as people
 * expect. The title and the buttons stay in view while the middle scrolls. On a
 * phone it rises from the bottom. Mount it to open it.
 */
export function Dialog({ title, lead, onClose, children, size = "normal" }: { title: string; lead?: ReactNode; onClose: () => void; children: ReactNode; size?: "normal" | "wide" | "full" }) {
  const ref = useRef<HTMLDialogElement>(null);
  const downOutside = useRef(false);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return (
    <dialog
      ref={ref} className={size} aria-label={title}
      onCancel={(e) => { if (e.target !== ref.current) return; e.preventDefault(); onClose(); }}
      onPointerDown={(e) => { downOutside.current = e.target === ref.current; }}
      onClick={(e) => { if (e.target === ref.current && downOutside.current) onClose(); }}
    >
      <div className="dialog-in">
        <header className="dialog-head">
          <div className="grow"><h2>{title}</h2>{lead && <p className="muted">{lead}</p>}</div>
          <button type="button" className="btn btn-plain btn-icon" onClick={onClose} aria-label={t("Close")}><X size={22} aria-hidden /></button>
        </header>
        <div className="dialog-body">{children}</div>
      </div>
    </dialog>
  );
}

export function Confirm({ title, children, yes, no, danger, onYes, onClose }: { title: string; children: ReactNode; yes: string; no?: string; danger?: boolean; onYes: () => Promise<unknown> | void; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <Dialog title={title} onClose={onClose}>
      <div>{children}</div>
      <div className="dialog-foot">
        <button type="button" className="btn" onClick={onClose}>{no ?? t("Keep it")}</button>
        <button
          type="button"
          className={`btn ${danger ? "btn-danger" : "btn-primary"}`}
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await onYes();
            onClose();
          }}
        >
          {yes}
        </button>
      </div>
    </Dialog>
  );
}

/** The less-used actions for a row. */
export function Menu({ label, items }: { label: string; items: { label: string; icon?: ReactNode; danger?: boolean; onClick: () => void }[] }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const first = useCallback((el: HTMLDivElement | null) => { el?.querySelector("button")?.focus({ preventScroll: true }); }, []);
  function onKey(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === "Tab") return setOpen(false);
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const all = [...e.currentTarget.querySelectorAll("button")];
    const i = all.indexOf(document.activeElement as HTMLButtonElement);
    all[(i + (e.key === "ArrowDown" ? 1 : -1) + all.length) % all.length].focus();
  }
  if (!items.length) return null;
  return (
    <>
      <button ref={button} type="button" className="btn btn-plain btn-icon btn-sm" aria-label={label} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <MoreHorizontal size={22} aria-hidden />
      </button>
      {open && (
        <Pop anchor={button} onClose={() => setOpen(false)} end>
          <div className="menu-pop" role="menu" ref={first} onKeyDown={onKey}>
            {items.map((i) => (
              <button key={i.label} type="button" role="menuitem" className={i.danger ? "danger-text" : undefined} onClick={() => { setOpen(false); i.onClick(); }}>
                {i.icon}
                {i.label}
              </button>
            ))}
          </div>
        </Pop>
      )}
    </>
  );
}

type Toast = { id: number; text: string; error: boolean };
const ToastContext = createContext<{ ok: (text: string) => void; fail: (e: unknown) => void } | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [list, setList] = useState<Toast[]>([]);
  const next = useRef(1);
  const push = useCallback((text: string, error: boolean) => {
    const id = next.current++;
    setList((l) => [...l.slice(-1), { id, text, error }]);
    setTimeout(() => setList((l) => l.filter((x) => x.id !== id)), error ? 8000 : 4000);
  }, []);
  // Shown in the browser's top layer, and raised again for each message, so it is never behind a pop-up.
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const b = box.current;
    if (b?.matches(":popover-open")) b.hidePopover();
    if (list.length) b?.showPopover();
  }, [list]);
  const [value] = useState(() => ({ ok: (text: string) => push(text, false), fail: (e: unknown) => push((e as Error)?.message || t("Something went wrong. Please try again."), true) }));
  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toasts" ref={box} popover="manual">
        {list.map((x) => (
          <div key={x.id} className={`toast ${x.error ? "error" : ""}`} role={x.error ? "alert" : "status"}>
            {x.error ? <AlertCircle size={20} aria-hidden /> : <CheckCircle2 size={20} aria-hidden />}
            {x.text}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

/** ok("Saved") and fail(error), plus run() for the usual try, tell, reload. */
export function useToast() {
  const toast = useContext(ToastContext);
  if (!toast) throw new Error("useToast must be used inside ToastProvider");
  return toast;
}
