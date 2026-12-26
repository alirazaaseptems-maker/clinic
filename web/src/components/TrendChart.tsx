"use client";

export interface Bar { key: string; label: string; value: number | null; display: string; detail?: string }

/**
 * Plain bars over time. Up to 12 bars show every value and label; a month of
 * days shows the picked bar's value and a label now and then, so nothing overlaps.
 */
export function TrendChart({ bars, picked, onPick, label }: { bars: Bar[]; picked: string; onPick: (key: string) => void; label: string }) {
  const top = Math.max(1, ...bars.map((b) => b.value ?? 0));
  const dense = bars.length > 12;
  const every = Math.ceil(bars.length / 6);
  return (
    <div className={`chart ${dense ? "dense" : ""}`} role="group" aria-label={label}>
      {bars.map((b, i) => (
        <button key={b.key} type="button" aria-pressed={b.key === picked} onClick={() => onPick(b.key)} aria-label={`${b.detail ?? b.label}: ${b.display}`} title={`${b.detail ?? b.label}: ${b.display}`}>
          <span className="plot">
            {(!dense || b.key === picked) && <span className="val">{b.display}</span>}
            <span className="bar" style={{ height: `${((b.value ?? 0) / top) * 82}%` }} />
          </span>
          <span className="lab">{!dense || (bars.length - 1 - i) % every === 0 ? <span>{b.label}</span> : "\u00a0"}</span>
        </button>
      ))}
    </div>
  );
}
