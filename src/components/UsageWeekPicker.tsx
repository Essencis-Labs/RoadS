"use client";

import Link from "next/link";
import { useId, useState, type ReactNode } from "react";
import type { WeekBlock } from "@/lib/progress/usage-week";
import { USAGE_WEEK as T, WEEK_BLOCK, weekTileNote } from "@/lib/text/usage-week";

// The header of "Uso de IA na semana" with the week's picker: previous and next stay, and the week's chip opens a
// block below with every sent report at once, by month, newest first. Each tile is a plain link to `?uso=<id>`.

const href = (id: string) => `/dashboard?uso=${encodeURIComponent(id)}`;

function WeekLink({ id, children, rel }: { id: string | null; children: ReactNode; rel: "prev" | "next" }) {
  const pill = "inline-flex min-h-8 items-center rounded-full px-3 py-1.5";
  if (!id) return <span className={`${pill} text-rs-text-faint`}>{children}</span>;
  return (
    <Link href={href(id)} rel={rel} scroll={false} className={`${pill} font-semibold text-rs-text-soft hover:bg-rs-hover hover:text-rs-text`}>
      {children}
    </Link>
  );
}

export function UsageWeekPicker({
  heading,
  range,
  previousId,
  nextId,
  block,
}: {
  heading: ReactNode;
  range: string;
  previousId: string | null;
  nextId: string | null;
  block: WeekBlock;
}) {
  const [open, setOpen] = useState(false);
  const blockId = useId();
  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        {heading}
        <nav aria-label={T.navLabel} className="rs-seg flex-wrap items-center text-xs">
          <WeekLink id={previousId} rel="prev">‹ {T.previous}</WeekLink>
          <button
            type="button"
            aria-expanded={open}
            aria-controls={blockId}
            onClick={() => setOpen((o) => !o)}
            className={`inline-flex min-h-8 items-center gap-1.5 rounded-full bg-rs-seg-on px-3 py-1.5 font-semibold text-rs-text shadow-[0_0_0_1px_var(--rs-border)] ${
              open ? "shadow-[0_0_0_1px_var(--rs-brand)]" : ""
            }`}
          >
            {range}
            <span className="font-medium text-rs-text-faint">
              · {WEEK_BLOCK.toggle} <span aria-hidden="true">▾</span>
            </span>
          </button>
          <WeekLink id={nextId} rel="next">{T.next} ›</WeekLink>
        </nav>
      </div>

      <div id={blockId} hidden={!open} className={`${open ? "grid" : "hidden"} gap-3.5 rounded-2xl border border-rs-border bg-rs-panel-2 p-4`}>
        <nav aria-label={WEEK_BLOCK.label} className="grid gap-3.5">
          {block.months.map((m) => (
            <div key={m.label} className="grid gap-2">
              <h3 className="font-mono text-[11px] leading-none font-semibold tracking-[0.12em] text-rs-text-faint uppercase">{m.label}</h3>
              <ul className="grid grid-cols-[repeat(auto-fill,minmax(132px,1fr))] gap-2">
                {m.items.map((w) => (
                  <li key={w.id} className="min-w-0">
                    <Link
                      href={href(w.id)}
                      scroll={false}
                      aria-current={w.current ? "page" : undefined}
                      onClick={() => setOpen(false)}
                      className={`grid gap-0.5 rounded-xl border px-3 py-2.5 ${
                        w.current
                          ? "border-transparent bg-[linear-gradient(180deg,#ff8a40,#f17223)] text-[#170a02] shadow-[0_0_20px_rgba(241,114,35,0.45)]"
                          : "border-rs-border bg-rs-card text-rs-text hover:border-rs-brand"
                      }`}
                    >
                      <b className="text-[13px] tabular-nums">{w.label}</b>
                      <span
                        className={`text-[11px] ${
                          w.current ? (w.fronts ? "font-semibold text-[#3a1a05]" : "text-[#3a1a05]") : w.fronts ? "font-semibold text-rs-brand-text" : "text-rs-text-faint"
                        }`}
                      >
                        {weekTileNote(w.fronts)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <p className="m-0 text-xs text-rs-text-faint">{block.footer}</p>
      </div>
    </div>
  );
}
