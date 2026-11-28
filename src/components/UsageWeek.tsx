import Link from "next/link";
import type { ReactNode } from "react";
import type { Card, HeatRow, HoursTable, Tile, UsageWeek as UsageWeekModel } from "@/lib/progress/usage-week";
import { USAGE_WEEK as T, machineAgentColumn, machinePromptsColumn } from "@/lib/text/usage-week";

// "Uso de IA na semana" on the Dashboard: a server component over the view src/lib/progress/usage-week.ts
// computes. The week is chosen by `?uso=<report id>` in the address, so going back and forth is a plain link.

const CARD = "rounded-2xl border border-rs-border bg-rs-card";
const href = (id: string) => `/dashboard?uso=${encodeURIComponent(id)}`;
const HOUR_MARKS = [0, 3, 6, 9, 12, 15, 18, 21];

function WeekLink({ id, children, rel }: { id: string | null; children: ReactNode; rel: "prev" | "next" }) {
  if (!id) return <span className="text-rs-text-faint opacity-60">{children}</span>;
  return (
    <Link href={href(id)} rel={rel} scroll={false} className="font-semibold text-rs-brand-text hover:underline">
      {children}
    </Link>
  );
}

function Tiles({ tiles }: { tiles: Tile[] }) {
  return (
    <div className={`grid grid-cols-1 gap-3 sm:grid-cols-2 ${tiles.length === 4 ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
      {tiles.map((t) => (
        <div key={t.label} className={`${CARD} flex flex-col gap-0.5 px-4 py-3.5 sm:px-5`}>
          <span className="text-[13px] text-rs-text-soft">{t.label}</span>
          <span className="text-[28px] font-extrabold tabular-nums text-rs-text">{t.value}</span>
          {t.caption && <span className="text-xs text-rs-text-faint">{t.caption}</span>}
        </div>
      ))}
    </div>
  );
}

function FrontCard({ card }: { card: Card }) {
  return (
    <div className={`${CARD} px-4 py-4 sm:px-5`}>
      <h3 className="mb-2 text-[15px] font-bold text-rs-text">{card.title}</h3>
      <dl>
        {card.rows.map((r, i) => (
          <div key={`${r.label}|${i}`} className="flex justify-between gap-3 border-t border-rs-border py-1 text-[13px]">
            <dt className="shrink-0 text-rs-text-soft">{r.label}</dt>
            <dd className="min-w-0 text-right tabular-nums text-rs-text wrap-anywhere">{r.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

const heat = (level: number) => ({ background: `var(--rs-heat-${level})` });

function Heatmap({ rows }: { rows: HeatRow[] }) {
  const grid = "grid grid-cols-[4.75rem_repeat(24,minmax(0,1fr))] items-center gap-[3px]";
  return (
    <div className={`${CARD} px-4 py-4 sm:px-5`}>
      <h3 className="mb-2 text-[15px] font-bold text-rs-text">{T.heatTitle}</h3>
      <div className={grid} aria-hidden="true">
        <span />
        {HOUR_MARKS.map((h) => (
          <span key={h} className="col-span-3 text-[11px] text-rs-text-faint">
            {String(h).padStart(2, "0")}h
          </span>
        ))}
      </div>
      {rows.map((r) => (
        <div key={r.date} className={`${grid} mt-1`}>
          <span className="truncate text-xs text-rs-text-soft">{r.label}</span>
          {r.values.map((v, h) => (
            <i
              key={h}
              className="block aspect-square max-h-4 w-full max-w-4 rounded-[3px]"
              style={heat(r.levels[h] ?? 0)}
              title={`${r.label}, ${String(h).padStart(2, "0")}h: ${v}`}
            />
          ))}
        </div>
      ))}
      <div className="mt-2.5 flex items-center justify-end gap-1 text-xs text-rs-text-faint">
        {T.less}
        {[0, 1, 2, 3, 4, 5].map((l) => (
          <i key={l} className="block size-3 rounded-[3px]" style={heat(l)} />
        ))}
        {T.more}
      </div>
    </div>
  );
}

function HoursPerDay({ table }: { table: HoursTable }) {
  const th = "border-b border-rs-border px-2 py-1.5 text-[11px] font-semibold text-rs-text-faint align-bottom";
  const td = "border-b border-rs-border px-2 py-1.5 text-[13px] text-rs-text";
  return (
    <div className={`${CARD} min-w-0 px-4 py-4 sm:px-5`}>
      <h3 className="mb-2 text-[15px] font-bold text-rs-text">{T.hoursTitle}</h3>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[36rem] border-collapse tabular-nums">
          <thead>
            <tr>
              <th className={`${th} text-left`}>{T.day}</th>
              <th className={`${th} text-right`}>{T.messages}</th>
              {table.machines.map((m) => (
                <th key={`a|${m}`} className={`${th} text-right`}>{machineAgentColumn(m)}</th>
              ))}
              <th className={`${th} text-right`}>{T.agentHours}</th>
              {table.machines.map((m) => (
                <th key={`p|${m}`} className={`${th} text-left`}>{machinePromptsColumn(m)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((r) => (
              <tr key={r.label}>
                <td className={`${td} whitespace-nowrap text-left`}>{r.label}</td>
                <td className={`${td} text-right`}>{r.messages}</td>
                {r.agent.map((a, i) => (
                  <td key={i} className={`${td} text-right`}>{a}</td>
                ))}
                <td className={`${td} text-right font-bold`}>{r.total}</td>
                {r.prompts.map((p, i) => (
                  <td key={i} className={`${td} whitespace-nowrap text-left`}>{p}</td>
                ))}
              </tr>
            ))}
            <tr>
              <td className={`${td} text-left font-bold`}>{T.total}</td>
              <td className={`${td} text-right font-bold`}>{table.total.messages}</td>
              {table.total.agent.map((a, i) => (
                <td key={i} className={`${td} text-right font-bold`}>{a}</td>
              ))}
              <td className={`${td} text-right font-bold`}>{table.total.total}</td>
              {table.machines.map((m) => (
                <td key={m} className={td} />
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <p className="mt-2.5 text-xs text-rs-text-faint">{T.hoursNote}</p>
    </div>
  );
}

export function UsageWeek({ week }: { week: UsageWeekModel }) {
  const { view } = week;
  return (
    <section id="uso-ia-semana" aria-labelledby="uso-ia-semana-title" className="flex flex-col gap-3.5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 id="uso-ia-semana-title" className="text-xl font-extrabold text-rs-text">
            {T.title}
          </h2>
          <p className="text-sm text-rs-text-soft">{view.subtitle}</p>
        </div>
        <nav
          aria-label={T.navLabel}
          className="flex flex-wrap items-center gap-x-1.5 rounded-full border border-rs-brand-soft bg-rs-brand-soft px-3 py-1 text-[13px] text-rs-brand-text"
        >
          <WeekLink id={week.previousId} rel="prev">‹ {T.previous}</WeekLink>
          <span aria-hidden="true">·</span>
          <span aria-current="page">{view.range}</span>
          <span aria-hidden="true">·</span>
          <WeekLink id={week.nextId} rel="next">{T.next} ›</WeekLink>
        </nav>
      </div>

      <Tiles tiles={view.tiles} />

      {view.cards.length > 0 && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {view.cards.map((c) => (
            <FrontCard key={c.title} card={c} />
          ))}
        </div>
      )}

      {(view.heat.length > 0 || view.hours) && (
        <div className={`grid grid-cols-1 items-start gap-3 ${view.hours ? "xl:grid-cols-[minmax(0,34rem)_minmax(0,1fr)]" : "max-w-[34rem]"}`}>
          {view.heat.length > 0 && <Heatmap rows={view.heat} />}
          {view.hours && <HoursPerDay table={view.hours} />}
        </div>
      )}

      {view.note && <p className="text-xs text-rs-text-faint">{view.note}</p>}
    </section>
  );
}
