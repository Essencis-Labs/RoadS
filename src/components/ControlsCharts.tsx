"use client";

import type { CategorySlice, ServiceBar } from "@/lib/controls/subscription";
import { formatMoney } from "@/lib/controls/subscription";
import { chartColor } from "@/lib/controls/palette";
import { CONTROLS } from "@/lib/text/controls";

// The palette (orange, violet, blue, green, then more) lives in src/lib/controls/palette.ts, from the theme tokens.

function polar(cx: number, cy: number, r: number, frac: number): [number, number] {
  // 0 at the top, clockwise.
  const angle = frac * 2 * Math.PI - Math.PI / 2;
  return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];
}

function donutArc(cx: number, cy: number, rOuter: number, rInner: number, from: number, to: number): string {
  const [x1, y1] = polar(cx, cy, rOuter, from);
  const [x2, y2] = polar(cx, cy, rOuter, to);
  const [x3, y3] = polar(cx, cy, rInner, to);
  const [x4, y4] = polar(cx, cy, rInner, from);
  const large = to - from > 0.5 ? 1 : 0;
  return `M ${x1} ${y1} A ${rOuter} ${rOuter} 0 ${large} 1 ${x2} ${y2} L ${x3} ${y3} A ${rInner} ${rInner} 0 ${large} 0 ${x4} ${y4} Z`;
}

/** Monthly spend by category, as a donut with a legend. Only categories with a real cost get an arc; a
 *  category with zero spend still shows in the legend (it is a real subscription, just not priced yet). */
export function CategoryDonut({ slices, currency }: { slices: CategorySlice[]; currency: string }) {
  const priced = slices.filter((s) => s.monthly > 0);
  const total = priced.reduce((sum, s) => sum + s.monthly, 0);

  if (total <= 0) {
    return <p className="text-sm text-rs-text-faint">{CONTROLS.noChartData}</p>;
  }

  // A priced category keeps the same color in the arc and in the legend.
  const colorOf = new Map(priced.map((s, i) => [s.category, chartColor(i)]));
  const arcs = priced.map((s, i) => {
    const before = priced.slice(0, i).reduce((sum, p) => sum + p.monthly, 0);
    const from = before / total;
    const to = (before + s.monthly) / total;
    // A single category is a full ring: an arc from 0 to 1 would collapse, so stop just short of it.
    return { d: donutArc(90, 90, 82, 58, from, Math.min(to, 0.99999)), fill: colorOf.get(s.category)!, slice: s };
  });

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center sm:gap-7">
      <div className="relative shrink-0">
        <svg viewBox="0 0 180 180" width="180" height="180" role="img" aria-label={CONTROLS.byCategory} className="drop-shadow-[0_0_18px_rgba(241,114,35,0.18)]">
          <circle cx="90" cy="90" r="70" fill="none" strokeWidth="24" style={{ stroke: "var(--rs-track)" }} />
          {arcs.map((a) => (
            <path key={a.slice.category} d={a.d} style={{ fill: a.fill, stroke: "var(--rs-card)" }} strokeWidth="2" />
          ))}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.12em] text-rs-text-faint">{CONTROLS.monthlyTotal}</span>
          <span className="mt-1 text-[15px] font-bold tabular-nums text-rs-text">{formatMoney(total, currency)}</span>
        </div>
      </div>
      <ul className="flex w-full min-w-0 flex-col gap-2.5">
        {slices.map((s) => {
          const fill = colorOf.get(s.category);
          return (
            <li key={s.category} className="flex items-center justify-between gap-3 text-[13px]">
              <span className="flex min-w-0 items-center gap-2.5">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={fill ? { background: fill, boxShadow: `0 0 8px ${fill}` } : { background: "var(--rs-track)" }}
                />
                <span className="truncate font-semibold text-rs-text">{s.category}</span>
                <span className="text-xs text-rs-text-faint">({s.count})</span>
              </span>
              <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-rs-text-soft">{formatMoney(s.monthly, currency)}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Monthly spend by service, horizontal bars scaled to the biggest. Priced active subs only. */
export function ServiceBars({ bars, currency }: { bars: ServiceBar[]; currency: string }) {
  if (bars.length === 0) {
    return <p className="text-sm text-rs-text-faint">{CONTROLS.noChartData}</p>;
  }
  const max = Math.max(...bars.map((b) => b.monthly));
  return (
    <ul className="flex flex-col gap-3.5">
      {bars.map((b, i) => (
        <li key={b.id} className="grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)_auto] items-center gap-3 text-[13px] sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)_auto]">
          <span className="truncate font-semibold text-rs-text">{b.name}</span>
          <span className="h-2 overflow-hidden rounded-full bg-rs-track">
            <span
              className="block h-full rounded-full transition-[width] duration-500"
              style={{
                width: `${Math.max(3, (b.monthly / max) * 100)}%`,
                background: i === 0 ? "linear-gradient(90deg, #ff9a55, #f17223)" : chartColor(i),
                boxShadow: i === 0 ? "0 0 12px rgba(241, 114, 35, 0.5)" : undefined,
              }}
            />
          </span>
          <span className="text-right font-mono text-xs font-semibold tabular-nums text-rs-text-soft">{formatMoney(b.monthly, currency)}</span>
        </li>
      ))}
    </ul>
  );
}
