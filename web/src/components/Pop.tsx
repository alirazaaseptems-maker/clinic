"use client";

import { useEffect, useLayoutEffect, useRef, type CSSProperties, type ReactNode, type RefObject } from "react";

/**
 * A panel attached to a button. It uses the browser's top layer, so it is never
 * cut off by a scrolling list or a pop-up, and it flips up when there is no room
 * below. Mount it to open it.
 */
export function Pop({ anchor, onClose, children, className = "", match, end, style }: { anchor: RefObject<HTMLElement | null>; onClose: () => void; children: ReactNode; className?: string; /** at least as wide as the button */ match?: boolean; /** line up with the button's far side */ end?: boolean; style?: CSSProperties }) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });

  useLayoutEffect(() => {
    const p = ref.current!;
    const a = anchor.current!;
    p.showPopover?.();
    const place = () => {
      const r = a.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) return close.current();
      if (match) p.style.minWidth = `${r.width}px`;
      p.style.maxHeight = "";
      const gap = 6, edge = 12;
      const below = window.innerHeight - r.bottom - gap - edge;
      const above = r.top - gap - edge;
      const up = p.offsetHeight > below && above > below;
      p.style.maxHeight = `${Math.max(140, up ? above : below)}px`;
      const h = p.offsetHeight;
      const w = p.offsetWidth;
      const rtl = document.documentElement.dir === "rtl";
      const left = !!end !== rtl ? r.right - w : r.left;
      p.style.top = `${up ? r.top - gap - h : r.bottom + gap}px`;
      p.style.left = `${Math.max(edge, Math.min(left, window.innerWidth - w - edge))}px`;
    };
    place();
    const size = new ResizeObserver(place);
    size.observe(p);
    const moved = (e: Event) => { if (!p.contains(e.target as Node)) place(); };
    const away = (e: PointerEvent) => { if (!p.contains(e.target as Node) && !a.contains(e.target as Node)) close.current(); };
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // Only this panel closes, not the pop-up it sits in.
      e.preventDefault();
      e.stopPropagation();
      close.current();
      a.focus();
    };
    window.addEventListener("scroll", moved, true);
    window.addEventListener("resize", place);
    document.addEventListener("pointerdown", away, true);
    document.addEventListener("keydown", key, true);
    return () => {
      size.disconnect();
      window.removeEventListener("scroll", moved, true);
      window.removeEventListener("resize", place);
      document.removeEventListener("pointerdown", away, true);
      document.removeEventListener("keydown", key, true);
    };
  }, [anchor, match, end]);

  return <div ref={ref} popover="manual" className={`pop ${className}`} style={style}>{children}</div>;
}
