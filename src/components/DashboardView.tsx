"use client";

import Link from "next/link";
import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useSync } from "@/components/DashboardSync";
import { Orb } from "@/components/Orb";
import type { DashboardModel } from "@/lib/actions/dashboard";
import type { StatusKey } from "@/lib/board";
import {
  branchOpacity,
  chipClass,
  deliveries,
  doneShare,
  flowDrops,
  filterItems,
  kpiOrbs,
  sprintCounts,
  STATUS_KEYS,
  tabSearch,
  toggleFilter,
  type DashboardTab,
  type OrbState,
  type SprintFilter,
  type StatusCounts,
} from "@/lib/dashboard-view";
import { DASHBOARD, KPI, ofTotal, STATUS_NAME, VIEW } from "@/lib/text/dashboard";
import styles from "./DashboardView.module.css";

// The Dashboard under its title: the sprint in numbers (three orbs) beside the current sprint, the board flow, and the
// tabs (Sprint, Uso de IA, Entregas). The orbs and the flow's status buttons share one filter of the Sprint list: a
// click picks a status, a second click shows everything again. What is derived (levels, counts, the filter, the tab
// in the address) is src/lib/dashboard-view.ts; the model and its Sync are DashboardSync's.

type Entrega = DashboardModel["entregas"][number];

const LIST_ID = "dashboard-sprint-list";
const tabId = (t: DashboardTab) => `dashboard-tab-${t}`;
const panelId = (t: DashboardTab) => `dashboard-panel-${t}`;

export function DashboardView({
  tabs,
  initialTab,
  uso,
  presentHref,
}: {
  tabs: DashboardTab[];
  initialTab: DashboardTab;
  /** The "Uso de IA na semana" block (a server component), or null when the viewer may read no sent week. */
  uso: ReactNode;
  /** The week's presentation, only for the roles that may open it (admin, scrum master). */
  presentHref: string | null;
}) {
  const { model } = useSync();
  const [filter, setFilter] = useState<SprintFilter>("all");
  const [tab, setTab] = useState<DashboardTab>(initialTab);
  const counts = sprintCounts(model.entregas.map((e) => e.key));

  function pickTab(t: DashboardTab) {
    setTab(t);
    // The address says the tab, so a reload or a shared link opens on it (?uso= keeps working beside it).
    window.history.replaceState(null, "", window.location.pathname + tabSearch(window.location.search, t));
  }
  function pickStatus(key: StatusKey) {
    setFilter((f) => toggleFilter(f, key));
    if (tab !== "sprint") pickTab("sprint");
  }

  return (
    <>
      <div className="flex flex-wrap items-stretch gap-4">
        <Hero model={model} counts={counts} filter={filter} onPick={pickStatus} />
        <CurrentSprint model={model} counts={counts} />
      </div>
      <BoardFlow counts={counts} filter={filter} onPick={pickStatus} onClear={() => setFilter("all")} />

      <div className="mt-2 flex flex-col gap-5">
        <TabList tabs={tabs} tab={tab} counts={{ sprint: counts.total, entregas: counts.done }} onPick={pickTab} />
        <div role="tabpanel" id={panelId("sprint")} aria-labelledby={tabId("sprint")} hidden={tab !== "sprint"}>
          <SprintList items={model.entregas} filter={filter} />
        </div>
        {tabs.includes("uso") && (
          <div role="tabpanel" id={panelId("uso")} aria-labelledby={tabId("uso")} hidden={tab !== "uso"}>
            {uso}
          </div>
        )}
        <div role="tabpanel" id={panelId("entregas")} aria-labelledby={tabId("entregas")} hidden={tab !== "entregas"}>
          <Deliveries items={model.entregas} presentHref={presentHref} />
        </div>
      </div>
    </>
  );
}

/* ---------- the sprint in numbers ---------- */

const KPI_OF: { key: StatusKey; label: string; chip: string; orb: (o: ReturnType<typeof kpiOrbs>) => OrbState }[] = [
  { key: "dev", label: KPI.development, chip: "rs-chip rs-chip-orange", orb: (o) => o.dev },
  { key: "done", label: KPI.done, chip: "rs-chip rs-chip-green", orb: (o) => o.done },
  { key: "blocker", label: KPI.blockers, chip: "rs-chip rs-chip-red", orb: (o) => o.blockers },
];

function Hero({ model, counts, filter, onPick }: { model: DashboardModel; counts: StatusCounts; filter: SprintFilter; onPick: (k: StatusKey) => void }) {
  const orbs = kpiOrbs(counts, model.boardBlockers);
  return (
    <section aria-label={VIEW.heroLabel} className="rs-panel flex-[2_1_560px]">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5">
        <p className="rs-eyebrow">
          <span className="rs-dot" />
          {VIEW.heroEyebrow}
        </p>
        <span className="text-xs text-rs-text-faint">{VIEW.heroHint}</span>
      </div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,200px),1fr))] gap-2">
        {KPI_OF.map((k) => {
          const kpi = model.kpis.find((x) => x.label === k.label);
          if (!kpi) return null;
          const orb = k.orb(orbs);
          const on = filter === k.key;
          return (
            <button
              key={k.key}
              type="button"
              aria-pressed={on}
              aria-controls={LIST_ID}
              title={VIEW.filterBy(STATUS_NAME[k.key])}
              onClick={() => onPick(k.key)}
              className={`flex min-w-0 items-center gap-4 rounded-[18px] p-2 text-left hover:bg-rs-hover ${
                on ? "bg-rs-hover shadow-[inset_0_0_0_1px_rgba(241,114,35,0.45)]" : ""
              }`}
            >
              <Orb level={orb.level} tone={orb.tone} className="size-[76px] sm:size-[88px]" />
              <span className="flex min-w-0 flex-col items-start gap-2">
                <span className="text-[32px] leading-none font-bold tracking-tight whitespace-nowrap tabular-nums text-rs-text sm:text-[36px]">{kpi.value}</span>
                <span className={k.chip}>{kpi.label}</span>
                <span className="text-xs text-rs-text-faint">{kpi.hint}</span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function CurrentSprint({ model, counts }: { model: DashboardModel; counts: StatusCounts }) {
  const pct = doneShare(counts);
  return (
    <section aria-label={VIEW.currentSprint} className="rs-panel rs-panel-glow flex flex-[1_1_300px] flex-col gap-3.5">
      <div className="flex items-center justify-between gap-2">
        <p className="rs-eyebrow">
          <span className="rs-dot" />
          {VIEW.currentSprint}
        </p>
        <span className="font-mono text-xs font-semibold text-rs-text-faint">{VIEW.project}</span>
      </div>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[28px] leading-tight font-bold tracking-tight text-rs-amber sm:text-[30px]">{model.sprint?.dates ?? KPI.noSprintThisWeek}</p>
          <p className="mt-1.5 text-sm text-rs-text-soft">{VIEW.sprintSummary(counts.total, counts.done, counts.blocker)}</p>
        </div>
        <Spark />
      </div>
      <div className="rs-bar" role="img" aria-label={VIEW.progressLabel(pct)}>
        <i style={{ width: `${pct}%` }} />
      </div>
      <div className="mt-auto flex flex-wrap gap-2">
        <span className="rs-chip rs-chip-orange">{VIEW.statusCount(STATUS_NAME.open, counts.open)}</span>
        <span className="rs-chip rs-chip-green">{VIEW.statusCount(STATUS_NAME.done, counts.done)}</span>
        <span className="rs-chip rs-chip-red">{VIEW.statusCount(STATUS_NAME.blocker, counts.blocker)}</span>
      </div>
    </section>
  );
}

/** The small star beside the sprint's dates: decoration only. */
function Spark() {
  return (
    <svg width="76" height="76" viewBox="0 0 84 84" aria-hidden="true" className="shrink-0">
      <defs>
        <radialGradient id="dashboard-spark" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#fff" stopOpacity=".9" />
          <stop offset=".25" stopColor="#ffb067" stopOpacity=".6" />
          <stop offset="1" stopColor="#ffb067" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="42" cy="42" r="40" fill="none" style={{ stroke: "var(--rs-border)" }} />
      <circle cx="42" cy="42" r="26" fill="url(#dashboard-spark)" />
      <g className="rs-twinkle">
        <circle cx="22" cy="30" r="1.4" fill="#f5a36b" />
        <circle cx="64" cy="56" r="1.6" fill="#f5a36b" />
        <circle cx="50" cy="14" r="1.1" fill="#a597ff" />
      </g>
      <g className="rs-twinkle" style={{ animationDelay: "1.4s" }}>
        <circle cx="60" cy="24" r="1.2" fill="#a597ff" />
        <circle cx="28" cy="62" r="1.1" fill="#a597ff" />
        <circle cx="14" cy="48" r="1.1" fill="#f5a36b" />
      </g>
    </svg>
  );
}

/* ---------- the board flow ---------- */

const W = 820;
const NODE_X: Record<StatusKey, number> = { open: 430, dev: 540, blocker: 650, done: 760 };
const NODE_DOT: Record<StatusKey, string> = { open: "var(--rs-text-faint)", dev: "var(--rs-brand)", blocker: "var(--rs-red)", done: "var(--rs-green)" };
const RAYS: [number, number][] = [[40, 90], [60, 50], [118, 32], [182, 54], [34, 140], [52, 192], [118, 206], [190, 196], [78, 178], [80, 76]];
const SPARKS_A: [number, number, number][] = [[48, 100, 1.6], [70, 60, 1.2], [96, 42, 1.5], [160, 68, 1.3], [40, 170, 1.4], [86, 200, 1.2], [150, 198, 1.6]];
const SPARKS_B: [number, number, number][] = [[60, 120, 1.1], [140, 50, 1.2], [104, 184, 1.2], [170, 150, 1.4], [194, 170, 1.1], [30, 120, 1]];
const RIBBON = "M150 120 C 250 120, 260 56, 360 56 L 800 56";
// The particles that run along the ribbon: seconds per run, start (negative: already on the way), width and color.
const PARTICLES: [number, number, number, string][] = [
  [3.6, 0, 5, "#fff"],
  [4.4, -1.2, 3.5, "#ffd2ad"],
  [3.2, -2.1, 4, "#fff"],
  [5.2, -3.3, 3, "#d9c8ff"],
  [4.0, -2.8, 4.5, "#fff"],
  [4.8, -0.6, 3, "#cfe2ff"],
];
const DROP_SECONDS = 2.4;

function BoardFlow({
  counts,
  filter,
  onPick,
  onClear,
}: {
  counts: StatusCounts;
  filter: SprintFilter;
  onPick: (k: StatusKey) => void;
  onClear: () => void;
}) {
  const drops = flowDrops(counts);
  return (
    <section aria-label={VIEW.flowLabel} className="rs-panel">
      <div className="flex flex-wrap items-stretch gap-5">
        <div className="flex min-w-0 flex-[1_1_240px] flex-col gap-3.5">
          <p className="rs-eyebrow">
            <span className="rs-dot rs-dot-violet" />
            {VIEW.flowEyebrow}
          </p>
          <div className="rs-tile flex items-center justify-between gap-2.5">
            <span className="text-xs font-semibold text-rs-text-soft">{VIEW.flowFilter}</span>
            <span className={filter === "all" ? "rs-chip" : "rs-chip rs-chip-orange"} aria-live="polite">
              {filter === "all" ? VIEW.allStatuses : VIEW.showing(STATUS_NAME[filter])}
            </span>
          </div>
          <p className="text-xs leading-relaxed text-rs-text-faint">{VIEW.flowHint}</p>
          {filter !== "all" && (
            <button type="button" onClick={onClear} className="rs-btn rs-btn-sm self-start">
              {VIEW.showAll}
            </button>
          )}
        </div>
        <div className="relative min-w-0 flex-[3_1_520px]">
          <svg viewBox={`0 0 ${W} 210`} width="100%" role="img" aria-label={VIEW.flowPicture(counts.total)} className="block">
            <defs>
              <radialGradient id="dashboard-burst" cx="50%" cy="50%" r="50%">
                <stop offset="0" stopColor="#fff" />
                <stop offset=".18" stopColor="#ffc28f" stopOpacity=".9" />
                <stop offset=".5" stopColor="#a597ff" stopOpacity=".28" />
                <stop offset="1" stopColor="#a597ff" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="dashboard-ribbon" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#ffb067" />
                <stop offset=".45" stopColor="#f17223" />
                <stop offset=".75" stopColor="#c58cff" />
                <stop offset="1" stopColor="#74afff" />
              </linearGradient>
              {/* In user space: a vertical line has no width, so a gradient over its own box would not draw at all. */}
              <linearGradient id="dashboard-drop" gradientUnits="userSpaceOnUse" x1="0" y1="72" x2="0" y2="168">
                <stop offset="0" stopColor="#c58cff" />
                <stop offset="1" stopColor="#a597ff" stopOpacity=".15" />
              </linearGradient>
              <linearGradient id="dashboard-sweep" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#fff" stopOpacity="0" />
                <stop offset=".5" stopColor="#fff" />
                <stop offset="1" stopColor="#fff" stopOpacity="0" />
              </linearGradient>
              <filter id="dashboard-glow" x="-50%" y="-50%" width="200%" height="200%">
                <feGaussianBlur stdDeviation="2.2" result="b" />
                <feMerge>
                  <feMergeNode in="b" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
              <filter id="dashboard-soft" x="-10%" y="-50%" width="120%" height="200%">
                <feGaussianBlur stdDeviation="4" />
              </filter>
            </defs>
            <circle className={styles.core} cx="120" cy="120" r="88" fill="url(#dashboard-burst)" />
            <circle className={styles.ring} cx="120" cy="120" r="100" fill="none" strokeDasharray="2 6" style={{ stroke: "var(--rs-border)" }} />
            <g className={styles.rays} stroke="#f5a36b" strokeOpacity=".45" strokeWidth="1">
              {RAYS.map(([x, y]) => (
                <line key={`${x}-${y}`} x1="120" y1="120" x2={x} y2={y} />
              ))}
            </g>
            <g className="rs-twinkle" fill="#f5a36b">
              {SPARKS_A.map(([x, y, r]) => (
                <circle key={`${x}-${y}`} cx={x} cy={y} r={r} />
              ))}
            </g>
            <g className="rs-twinkle" fill="#a597ff" style={{ animationDelay: "1.2s" }}>
              {SPARKS_B.map(([x, y, r]) => (
                <circle key={`${x}-${y}`} cx={x} cy={y} r={r} />
              ))}
            </g>
            <path d={RIBBON} fill="none" stroke="url(#dashboard-ribbon)" strokeWidth="28" strokeLinecap="round" opacity=".9" />
            <path
              className={styles.sweep}
              d={RIBBON}
              pathLength={100}
              fill="none"
              stroke="url(#dashboard-sweep)"
              strokeWidth="26"
              strokeLinecap="round"
              strokeDasharray="22 130"
              opacity=".55"
              filter="url(#dashboard-soft)"
            />
            {PARTICLES.map(([seconds, delay, width, color]) => {
              const timing = { animationDuration: `${seconds}s`, animationDelay: `${delay}s` };
              return (
                <g key={`${seconds}${delay}`}>
                  <path className={`${styles.particle} ${styles.tail}`} d={RIBBON} pathLength={100} stroke={color} strokeOpacity=".35" strokeWidth={width * 0.7} style={timing} />
                  <path className={styles.particle} d={RIBBON} pathLength={100} stroke={color} strokeWidth={width} filter="url(#dashboard-glow)" style={timing} />
                </g>
              );
            })}
            {STATUS_KEYS.map((k) => (
              <g key={k} opacity={branchOpacity(filter, k)} style={{ transition: "opacity .3s" }}>
                <line x1={NODE_X[k]} y1="72" x2={NODE_X[k]} y2="168" stroke="url(#dashboard-drop)" strokeWidth="3" />
                <circle cx={NODE_X[k]} cy="184" r="13" style={{ fill: "var(--rs-panel-2)", stroke: "var(--rs-border)" }} />
                <circle cx={NODE_X[k]} cy="184" r="4.5" style={{ fill: NODE_DOT[k] }} />
                {Array.from({ length: drops[k] }, (_, j) => {
                  const delay = -((j * DROP_SECONDS) / drops[k] + STATUS_KEYS.indexOf(k) * 0.37);
                  const timing = { animationDuration: `${DROP_SECONDS}s`, animationDelay: `${delay}s` };
                  return (
                    <g key={j}>
                      <line className={styles.drop} x1={NODE_X[k]} y1="66" x2={NODE_X[k]} y2="172" pathLength={100} strokeWidth="5" filter="url(#dashboard-glow)" style={{ ...timing, stroke: NODE_DOT[k] }} />
                      <circle className={styles.ripple} cx={NODE_X[k]} cy="184" r="13" style={{ ...timing, stroke: NODE_DOT[k] }} />
                    </g>
                  );
                })}
              </g>
            ))}
            <rect x="66" y="109" width="108" height="22" rx="11" style={{ fill: "var(--rs-inset)", stroke: "var(--rs-border)" }} />
            <text x="120" y="124" textAnchor="middle" style={{ fill: "var(--rs-text)", font: "700 11px var(--font-plus-jakarta), sans-serif" }}>
              {VIEW.flowPill(counts.total)}
            </text>
            <text x="300" y="104" style={{ fill: "var(--rs-text-faint)", font: "600 10px var(--font-jetbrains), monospace", letterSpacing: "1.4px" }}>
              {VIEW.flowStatus}
            </text>
          </svg>
          {/* Over the ribbon from lg up; below it, a row of the same buttons under the picture. */}
          <div className="mt-3 flex flex-wrap gap-2 lg:contents">
            {STATUS_KEYS.map((k) => {
              const on = filter === k;
              return (
                <button
                  key={k}
                  type="button"
                  aria-pressed={on}
                  aria-controls={LIST_ID}
                  title={VIEW.filterBy(STATUS_NAME[k])}
                  onClick={() => onPick(k)}
                  style={{ left: `${(100 * NODE_X[k]) / W}%` }}
                  className={`min-h-9 rounded-full border px-3 py-2 text-xs leading-none font-bold whitespace-nowrap lg:absolute lg:top-[1%] lg:-translate-x-1/2 ${
                    on
                      ? "border-transparent bg-[linear-gradient(180deg,#ff8a40,#f17223)] text-[#170a02] shadow-[0_0_20px_rgba(241,114,35,0.45)]"
                      : "border-rs-border bg-rs-panel-2 text-rs-text-soft hover:border-rs-brand hover:text-rs-text"
                  }`}
                >
                  {VIEW.flowNode(k, counts[k])}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- the tabs ---------- */

const TAB_LABEL: Record<DashboardTab, string> = { sprint: VIEW.tabSprint, uso: VIEW.tabUso, entregas: VIEW.tabEntregas };

function TabList({
  tabs,
  tab,
  counts,
  onPick,
}: {
  tabs: DashboardTab[];
  tab: DashboardTab;
  counts: Partial<Record<DashboardTab, number>>;
  onPick: (t: DashboardTab) => void;
}) {
  const refs = useRef<Partial<Record<DashboardTab, HTMLButtonElement | null>>>({});
  // Arrows, Home and End move between the tabs and pick the one reached (the tab pattern of the ARIA practices).
  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const i = tabs.indexOf(tab);
    const next =
      e.key === "ArrowRight" ? tabs[(i + 1) % tabs.length]
      : e.key === "ArrowLeft" ? tabs[(i - 1 + tabs.length) % tabs.length]
      : e.key === "Home" ? tabs[0]
      : e.key === "End" ? tabs[tabs.length - 1]
      : null;
    if (!next) return;
    e.preventDefault();
    onPick(next);
    refs.current[next]?.focus();
  }
  return (
    <div role="tablist" aria-label={VIEW.tabsLabel} onKeyDown={onKeyDown} className="rs-seg self-start">
      {tabs.map((t) => (
        <button
          key={t}
          ref={(el) => {
            refs.current[t] = el;
          }}
          type="button"
          role="tab"
          id={tabId(t)}
          aria-selected={t === tab}
          aria-controls={panelId(t)}
          tabIndex={t === tab ? 0 : -1}
          onClick={() => onPick(t)}
          className="min-h-10 px-4 py-2.5 text-[13px] sm:px-5 sm:text-sm"
        >
          {TAB_LABEL[t]}
          {counts[t] !== undefined && (
            <>
              {" "}
              <span className="ml-1 font-mono text-[11px] text-rs-text-faint tabular-nums">{counts[t]}</span>
            </>
          )}
        </button>
      ))}
    </div>
  );
}

/* ---------- Sprint ---------- */

const ROW = "flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-[14px] border border-rs-line-soft px-4 py-3";

// The issues of the current sprint, each followed by its parts (src/lib/slices.ts): one indented row per box of its
// acceptance criteria (no link: the boxes are ticked on the issue) and one per sub-issue still open, with its link.
// "x of y" counts the parts by the rule of src/lib/parts.ts. The filter keeps the issues of one status, parts and all.
function SprintList({ items, filter }: { items: Entrega[]; filter: SprintFilter }) {
  const visible = filterItems(items, filter);
  return (
    <section id={LIST_ID} aria-label={DASHBOARD.sprint} className="rs-panel grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2.5">
      <p className="rs-eyebrow">
        <span className="rs-dot" />
        {DASHBOARD.sprint}
      </p>
      <Link href="/roadmap" className="rs-btn rs-btn-sm">
        {VIEW.openRoadmap}
        <span aria-hidden="true">→</span>
      </Link>
      {visible.map((e, i) => (
        <SprintIssue key={`${e.url ?? e.title}|${i}`} e={e} />
      ))}
      {visible.length === 0 && (
        <p className="col-span-2 rounded-[14px] border border-dashed border-rs-border px-4 py-6 text-center text-sm text-rs-text-faint">
          {items.length === 0 ? DASHBOARD.noSprintItems : VIEW.noItemsWithStatus}
        </p>
      )}
    </section>
  );
}

function SprintIssue({ e }: { e: Entrega }) {
  const row = (
    <>
      <span className={chipClass(e.tone)}>{e.status}</span>
      <span className="order-first min-w-0 basis-full wrap-anywhere text-[15px] font-semibold text-rs-text sm:order-none sm:basis-0 sm:flex-grow">{e.title}</span>
      <span className="text-xs text-rs-text-faint">{e.effort}</span>
      {e.parts && (
        <span data-parts-count className="whitespace-nowrap text-xs text-rs-text-faint">
          {ofTotal(e.parts.done, e.parts.total)}
        </span>
      )}
      <span className="font-mono text-xs font-semibold text-rs-brand-text">{e.ref}</span>
    </>
  );
  const rowClass = `${ROW} bg-rs-inset sm:flex-nowrap`;
  return (
    <section data-issue className="col-span-2 flex flex-col gap-1.5">
      {e.url ? (
        <a href={e.url} target="_blank" rel="noreferrer" className={`${rowClass} hover:border-rs-brand`}>
          {row}
        </a>
      ) : (
        <div className={rowClass}>{row}</div>
      )}
      {e.parts?.rows.map((part, j) => {
        const partClass = `${ROW} ml-5 py-2.5 sm:ml-7 sm:flex-nowrap`;
        const inner = (
          <>
            <span className={chipClass(part.tone)}>{part.status}</span>
            <span className="order-first min-w-0 basis-full wrap-anywhere text-sm text-rs-text sm:order-none sm:basis-0 sm:flex-grow">{part.title}</span>
            {part.ref && <span className="font-mono text-xs font-semibold text-rs-brand-text">{part.ref}</span>}
          </>
        );
        return part.url ? (
          <a key={`${part.url}|${j}`} data-part="sub-issue" href={part.url} target="_blank" rel="noreferrer" className={`${partClass} hover:border-rs-brand`}>
            {inner}
          </a>
        ) : (
          <div key={`box|${j}`} data-part="box" className={partClass}>
            {inner}
          </div>
        );
      })}
    </section>
  );
}

/* ---------- Entregas ---------- */

function Deliveries({ items, presentHref }: { items: Entrega[]; presentHref: string | null }) {
  const done = deliveries(items);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-rs-text-soft">{VIEW.deliveriesIntro}</p>
        {presentHref && (
          <Link
            href={presentHref}
            data-dashboard-present
            className="rs-btn rs-btn-sm border-[rgba(241,114,35,0.5)] bg-[rgba(241,114,35,0.1)] text-rs-brand-text hover:bg-[rgba(241,114,35,0.16)]"
          >
            <span aria-hidden="true">▶</span>
            {VIEW.presentWeek}
          </Link>
        )}
      </div>
      {done.length > 0 ? (
        <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))] gap-4">
          {done.map((e, i) => (
            <li key={`${e.url ?? e.title}|${i}`} data-delivery className="rs-panel flex flex-col items-start gap-2.5">
              <span className={chipClass(e.tone)}>{e.status}</span>
              {e.url ? (
                <a href={e.url} target="_blank" rel="noreferrer" className="wrap-anywhere font-bold text-rs-text hover:text-rs-brand-text hover:underline">
                  {e.title}
                </a>
              ) : (
                <p className="wrap-anywhere font-bold text-rs-text">{e.title}</p>
              )}
              <p className="mt-auto flex flex-wrap gap-x-3 text-xs text-rs-text-faint">
                <span>{e.effort}</span>
                <span className="font-mono font-semibold text-rs-brand-text">{e.ref}</span>
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-[14px] border border-dashed border-rs-border px-4 py-6 text-center text-sm text-rs-text-faint">{VIEW.noDeliveries}</p>
      )}
    </div>
  );
}
