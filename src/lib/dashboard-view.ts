// What the Dashboard derives from its model, for the orbs, the board flow, the sprint list's filter and the tabs.
// Pure on purpose: no "server-only", no "@/" imports; the screen (src/components/DashboardSync.tsx) and the tests use it.
import type { StatusKey } from "./board.ts";
import { orbLevel } from "./orb.ts";
import type { Tone } from "./tones.ts";

/** What the sprint list shows: every item, or the ones of one status of the board. */
export type SprintFilter = "all" | StatusKey;
export type DashboardTab = "sprint" | "uso" | "entregas";
export type StatusCounts = Record<StatusKey, number> & { total: number };
export type OrbState = { level: number; tone: "orange" | "green" | "red" | "blue" };

export const STATUS_KEYS: StatusKey[] = ["open", "dev", "blocker", "done"];
const TABS: DashboardTab[] = ["sprint", "uso", "entregas"];

/** The calm Blockers orb: a little liquid, so it still reads as an orb and not as a hole. */
const CALM_LEVEL = 8;
/** A branch of the flow that is not the chosen status. */
const DIMMED = 0.15;

/** The sprint's items per status of their issue; an item with no issue (null) counts only in the total. */
export function sprintCounts(keys: (StatusKey | null)[]): StatusCounts {
  const counts: StatusCounts = { open: 0, dev: 0, blocker: 0, done: 0, total: keys.length };
  for (const k of keys) if (k) counts[k] += 1;
  return counts;
}

const share = (part: number, total: number): number => (total > 0 ? orbLevel((100 * part) / total) : 0);

/** The share of the sprint done, a whole percent (the progress bar of the current sprint). */
export function doneShare(counts: StatusCounts): number {
  return share(counts.done, counts.total);
}

/**
 * The three orbs of the hero. Development: the share of the sprint in development. Done: done over the sprint's total
 * (the "x of y"). Blockers counts the whole board, as its number does: full and red when there is any, near empty and
 * blue when there is none.
 */
export function kpiOrbs(counts: StatusCounts, boardBlockers: number): { dev: OrbState; done: OrbState; blockers: OrbState } {
  return {
    dev: { level: share(counts.dev, counts.total), tone: "orange" },
    done: { level: doneShare(counts), tone: "green" },
    blockers: boardBlockers > 0 ? { level: 100, tone: "red" } : { level: CALM_LEVEL, tone: "blue" },
  };
}

/** Picking the status already chosen shows everything again; picking another switches to it. */
export function toggleFilter(current: SprintFilter, picked: StatusKey): SprintFilter {
  return current === picked ? "all" : picked;
}

/** The sprint's items of the chosen status, in the sprint's order. */
export function filterItems<T extends { key: StatusKey | null }>(items: T[], filter: SprintFilter): T[] {
  return filter === "all" ? items : items.filter((it) => it.key === filter);
}

/** How lit a branch of the flow is: every one with no filter, only the chosen one with a filter. */
export function branchOpacity(filter: SprintFilter, key: StatusKey): number {
  return filter === "all" || filter === key ? 1 : DIMMED;
}

/** The Entregas tab: the sprint's done items, in the sprint's order. */
export function deliveries<T extends { key: StatusKey | null }>(items: T[]): T[] {
  return items.filter((it) => it.key === "done");
}

const CHIP: Partial<Record<Tone, string>> = { brand: "rs-chip-orange", green: "rs-chip-green", red: "rs-chip-red", amber: "rs-chip-amber" };

/** The pill of a status (src/lib/text/dashboard.ts STATUS_PILL) as a chip of globals.css. */
export function chipClass(tone: Tone): string {
  const chip = CHIP[tone];
  return chip ? `rs-chip ${chip}` : "rs-chip";
}

/** The tabs there are: Uso de IA only when there is a sent week the viewer may read. */
export function dashboardTabs(hasUsage: boolean): DashboardTab[] {
  return TABS.filter((t) => t !== "uso" || hasUsage);
}

const isTab = (value: unknown, available: DashboardTab[]): value is DashboardTab =>
  typeof value === "string" && (available as string[]).includes(value);

/** The tab the page opens on: `?tab=` when it names one there is, else `?uso=` opens Uso de IA, else Sprint. */
export function initialTab(params: { tab?: string | string[]; uso?: string | string[] }, available: DashboardTab[]): DashboardTab {
  if (isTab(params.tab, available)) return params.tab;
  if (params.uso !== undefined && available.includes("uso")) return "uso";
  return "sprint";
}

/**
 * The query of the address once a tab is picked: the other parameters kept, `?tab=` set. Sprint, the default, drops
 * it, unless a `?uso=` would open the page on Uso de IA again.
 */
export function tabSearch(search: string, tab: DashboardTab): string {
  const params = new URLSearchParams(search);
  if (tab === "sprint" && !params.has("uso")) params.delete("tab");
  else params.set("tab", tab);
  const query = params.toString();
  return query ? `?${query}` : "";
}

/** How many drops fall into each status in the board flow: its share of the sprint, of eight; a status with items gets
 *  at least one, an empty one none. */
export function flowDrops(counts: StatusCounts): Record<StatusKey, number> {
  const drops = (n: number) => (n > 0 && counts.total > 0 ? Math.max(1, Math.round((n / counts.total) * 8)) : 0);
  return { open: drops(counts.open), dev: drops(counts.dev), blocker: drops(counts.blocker), done: drops(counts.done) };
}
