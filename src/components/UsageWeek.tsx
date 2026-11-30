import Link from "next/link";
import type { ReactNode } from "react";
import { Orb, type OrbTone } from "@/components/Orb";
import type { Card, HeatRow, HoursTable, Tile, UsageWeek as UsageWeekModel } from "@/lib/progress/usage-week";
import { USAGE_WEEK as T, machineAgentColumn, machinePromptsColumn } from "@/lib/text/usage-week";

// "Uso de IA na semana" on the Dashboard (its Uso de IA tab): a server component over the view
// src/lib/progress/usage-week.ts computes. The week is chosen by `?uso=<report id>` in the address, so going back and
// forth is a plain link (and that parameter opens the page on this tab).

const href = (id: string) => `/dashboard?uso=${encodeURIComponent(id)}`;
const HOUR_MARKS = [0, 3, 6, 9, 12, 15, 18, 21];
/** The orbs of the fronts take turns in these tones; the dots of their titles follow. */
const FRONT_TONES: { orb: OrbTone; dot: string }[] = [
  { orb: "orange", dot: "rs-dot" },
  { orb: "violet", dot: "rs-dot rs-dot-violet" },
  { orb: "blue", dot: "rs-dot rs-dot-blue" },
  { orb: "green", dot: "rs-dot rs-dot-green" },
];
/** A platform's card has no share of the agent hours: its orb stands half full, as a picture only. */
const PLATFORM_LEVEL = 50;

function WeekLink({ id, children, rel }: { id: string | null; children: ReactNode; rel: "prev" | "next" }) {
  const pill = "inline-flex min-h-8 items-center rounded-full px-3 py-1.5";
  if (!id) return <span className={`${pill} text-rs-text-faint`}>{children}</span>;
  return (
    <Link href={href(id)} rel={rel} scroll={false} className={`${pill} font-semibold text-rs-text-soft hover:bg-rs-hover hover:text-rs-text`}>
      {children}
    </Link>
  );
}

function Tiles({ tiles }: { tiles: Tile[] }) {
  return (
    <div className={`grid grid-cols-1 gap-4 sm:grid-cols-2 ${tiles.length === 4 ? "xl:grid-cols-4" : "xl:grid-cols-3"}`}>
      {tiles.map((t, i) => {
        // The agent hours, the tile with the caption, is the one ringed in orange, as on the report.
        const lead = tiles.length === 4 && i === 3;
        return (
          <div key={t.label} className={`rs-panel flex flex-col gap-3 ${lead ? "rs-panel-glow" : ""}`}>
            <p className="rs-eyebrow">
              {lead && <span className="rs-dot" />}
              {t.label}
            </p>
            <span className={`text-[36px] leading-none font-bold tracking-tight tabular-nums ${lead ? "text-rs-amber" : "text-rs-text"}`}>{t.value}</span>
            {t.caption && <span className="text-xs text-rs-text-faint">{t.caption}</span>}
          </div>
        );
      })}
    </div>
  );
}

export function FrontCard({ card, index }: { card: Card; index: number }) {
  const tone = FRONT_TONES[index % FRONT_TONES.length];
  return (
    <div className="rs-panel flex flex-col gap-4">
      <div className="flex items-center gap-4">
        <Orb level={card.share ?? PLATFORM_LEVEL} tone={tone.orb} size="sm" />
        <h3 className="rs-eyebrow min-w-0 wrap-anywhere">
          <span className={tone.dot} />
          {card.title}
        </h3>
      </div>
      <dl>
        {card.rows.map((r, i) => (
          <div key={`${r.label}|${i}`} className="flex justify-between gap-3 border-t border-rs-line-soft py-1.5 text-[13px]">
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
    <div className="rs-panel min-w-0">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5">
        <h3 className="rs-eyebrow">
          <span className="rs-dot rs-dot-violet" />
          {T.heatTitle}
        </h3>
        <div className="flex items-center gap-1 text-[11px] text-rs-text-faint">
          {T.less}
          {[0, 1, 2, 3, 4, 5].map((l) => (
            <i key={l} className="block size-3 rounded-[3px]" style={heat(l)} />
          ))}
          {T.more}
        </div>
      </div>
      <div className={grid} aria-hidden="true">
        <span />
        {HOUR_MARKS.map((h) => (
          <span key={h} className="col-span-3 font-mono text-[10px] font-semibold text-rs-text-faint">
            {String(h).padStart(2, "0")}h
          </span>
        ))}
      </div>
      {rows.map((r) => (
        <div key={r.date} className={`${grid} mt-1`}>
          <span className="truncate font-mono text-[11px] font-semibold text-rs-text-faint">{r.label}</span>
          {r.values.map((v, h) => (
            <i
              key={h}
              className="block aspect-square max-h-4 w-full max-w-4 rounded-[4px]"
              style={heat(r.levels[h] ?? 0)}
              title={`${r.label}, ${String(h).padStart(2, "0")}h: ${v}`}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

export function HoursPerDay({ table }: { table: HoursTable }) {
  const th = "border-b border-rs-border px-3 py-3 align-bottom font-mono text-[10.5px] font-semibold tracking-[0.12em] whitespace-nowrap text-rs-text-faint uppercase";
  const td = "border-b border-rs-line-soft px-3 py-2.5 text-[13px] text-rs-text";
  const foot = `${td} border-b-0 bg-rs-hover font-extrabold`;
  return (
    <div className="rs-panel min-w-0">
      <div className="mb-4">
        <h3 className="rs-eyebrow">
          <span className="rs-dot" />
          {T.hoursTitle}
        </h3>
      </div>
      <div className="overflow-x-auto rounded-2xl border border-rs-line-soft bg-rs-inset">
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
              <td className={`${foot} text-left`}>{T.total}</td>
              <td className={`${foot} text-right`}>{table.total.messages}</td>
              {table.total.agent.map((a, i) => (
                <td key={i} className={`${foot} text-right`}>{a}</td>
              ))}
              <td className={`${foot} text-right`}>{table.total.total}</td>
              {table.machines.map((m) => (
                <td key={m} className={foot} />
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs leading-relaxed text-rs-text-faint">{T.hoursNote}</p>
    </div>
  );
}

export function UsageWeek({ week }: { week: UsageWeekModel }) {
  const { view } = week;
  return (
    <section id="uso-ia-semana" aria-labelledby="uso-ia-semana-title" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 id="uso-ia-semana-title" className="text-xl font-extrabold text-rs-text">
            {T.title}
          </h2>
          <p className="text-sm text-rs-text-soft">{view.subtitle}</p>
        </div>
        <nav aria-label={T.navLabel} className="rs-seg items-center text-xs">
          <WeekLink id={week.previousId} rel="prev">‹ {T.previous}</WeekLink>
          <span aria-current="page" className="inline-flex min-h-8 items-center rounded-full bg-rs-seg-on px-3 py-1.5 font-semibold text-rs-text shadow-[0_0_0_1px_var(--rs-border)]">
            {view.range}
          </span>
          <WeekLink id={week.nextId} rel="next">{T.next} ›</WeekLink>
        </nav>
      </div>

      <Tiles tiles={view.tiles} />

      {view.cards.length > 0 && (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))] gap-4">
          {view.cards.map((c, i) => (
            <FrontCard key={c.title} card={c} index={i} />
          ))}
        </div>
      )}

      {(view.heat.length > 0 || view.hours) && (
        <div className={`grid grid-cols-1 items-start gap-4 ${view.hours ? "" : "max-w-[40rem]"}`}>
          {view.heat.length > 0 && <Heatmap rows={view.heat} />}
          {/* The per-day table has a column per computer: it gets the whole width, under the heatmap, never a scroll. */}
          {view.hours && <HoursPerDay table={view.hours} />}
        </div>
      )}

      {view.note && <p className="text-xs text-rs-text-faint">{view.note}</p>}
    </section>
  );
}
