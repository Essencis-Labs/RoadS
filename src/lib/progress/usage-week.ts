// The Dashboard's "Uso de IA na semana": the usage of a SENT report (the last one by default), the same numbers
// its e-mail carried, laid out as tiles, one card per front, the messages per hour and the hours per day. A
// report sent before the fronts existed shows its totals and its heatmap, with a note. Every figure is the
// report's own: nothing here measures clock hours or agents at the same time. Pure on purpose: no
// "server-only", no "@/" imports; the reading is behind ports (see src/app/dashboard/usage-data.ts).
import { localDay, type MachineFront, type ProgressContent, type UsageModel } from "../progress-report.ts";
import { USAGE_WEEK as T, joinNames, monthLabel, platformTitle, rangeLabel, sentCount, weekTileNote } from "../text/usage-week.ts";
import { friendlyModel } from "./usage-parse.ts";
import { formatClock, formatTokens } from "./usage-report.ts";
import { weekOfPeriod } from "./week.ts";

/** What the section needs of a row: `content` already resolved (resolveContent), as the e-mail used it. */
export type UsageWeekRow = { produto: string; period_start: string; period_end: string; content: ProgressContent };

export type Tile = { label: string; value: string; caption?: string };
/** `share`: a machine's whole percent of the week's agent hours (the level of its orb); a platform has none. */
export type Card = { title: string; rows: { label: string; value: string }[]; share?: number };
export type HeatRow = { date: string; label: string; values: number[]; levels: number[] };
export type HoursRow = { label: string; messages: string; agent: string[]; total: string; prompts: string[] };
export type HoursTable = { machines: string[]; rows: HoursRow[]; total: { messages: string; agent: string[]; total: string } };

export type UsageWeekView = {
  range: string;
  subtitle: string;
  tiles: Tile[];
  cards: Card[];
  heat: HeatRow[];
  hours: HoursTable | null;
  /** The one line shown when the report has no fronts. */
  note: string | null;
};

const WEEKDAYS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const integer = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });
const oneDecimal = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1, useGrouping: true });

const finite = (n: unknown): number => (typeof n === "number" && Number.isFinite(n) ? n : 0);
const count = (n: unknown): string => integer.format(finite(n));
const hours = (minutes: number): string => oneDecimal.format(Math.round((finite(minutes) / 60) * 10) / 10);
const ddmm = (date: string): string => `${date.slice(8, 10)}/${date.slice(5, 7)}`;
/** "21/11 a 27/11", in São Paulo. The end of a period is exclusive: its last day is the one just before it. */
function periodRange(start: string, end: string): string {
  const lastInstant = new Date(Math.max(Date.parse(start), Date.parse(end) - 1));
  return rangeLabel(ddmm(localDay(start)), ddmm(localDay(lastInstant)));
}
const dayLabel = (date: string): string => `${WEEKDAYS[new Date(`${date}T12:00:00Z`).getUTCDay()] ?? ""} ${ddmm(date)}`;

/** Always 24 whole, non-negative cells: older data may be short or odd. */
function cells(hourly: unknown): number[] {
  const list = Array.isArray(hourly) ? hourly : [];
  return Array.from({ length: 24 }, (_, h) => Math.max(0, finite(list[h])));
}

/**
 * The shade of each hour, 0 (no message) to 5: the busy hours are split at the quartiles of the week's non-empty
 * hours, with the top ~8% in the darkest step, so one huge hour does not wash the rest out.
 */
export function heatLevels(values: number[]): number[] {
  const positive = values.filter((v) => v > 0).sort((a, b) => a - b);
  if (positive.length === 0) return values.map(() => 0);
  const at = (f: number) => positive[Math.min(positive.length - 1, Math.ceil(positive.length * f))];
  const thresholds = [0.25, 0.5, 0.75, 0.92].map(at);
  return values.map((v) => (v > 0 ? Math.min(5, 1 + thresholds.filter((t) => v >= t).length) : 0));
}

function withLevels(rows: { date: string; values: number[] }[]): HeatRow[] {
  const levels = heatLevels(rows.flatMap((r) => r.values));
  return rows.map((r, i) => ({ date: r.date, label: dayLabel(r.date), values: r.values, levels: levels.slice(i * 24, i * 24 + 24) }));
}

function modelsLine(models: MachineFront["models"]): string {
  const total = models.reduce((s, m) => s + finite(m.requests), 0);
  if (total <= 0) return T.none;
  return [...models]
    .sort((a, b) => finite(b.requests) - finite(a.requests))
    .map((m) => `${friendlyModel(m.model)} ${Math.round((100 * finite(m.requests)) / total)}%`)
    .join(", ");
}

const prompts = (first: string | null, last: string | null): string =>
  first ? `${formatClock(first)}–${formatClock(last ?? first)}` : T.none;

function machineCard(m: MachineFront, totalMinutes: number): Card {
  return {
    title: m.name,
    share: totalMinutes > 0 ? Math.round((100 * finite(m.agentMinutes)) / totalMinutes) : 0,
    rows: [
      { label: T.messages, value: count(m.messages) },
      { label: T.inputTokens, value: formatTokens(finite(m.tokens?.input)) },
      { label: T.outputTokens, value: formatTokens(finite(m.tokens?.output)) },
      { label: T.agentHours, value: `${hours(m.agentMinutes)} h` },
      { label: T.sessionsSubagents, value: `${count(m.sessions)} · ${count(m.subagents)}` },
      { label: T.requests, value: count(m.requests) },
      { label: T.models, value: modelsLine(m.models ?? []) },
    ],
  };
}

/** A platform's card in the computers' rows, from what its page shows (read by hand, so matched by the words of each
 *  item): each value says the period the page counts it over, and a row the page has nothing for says so. No money. */
export function platformCard(title: string, items: { label: string; value: string }[]): Card {
  const all = items.map((it) => `${it.label}: ${it.value}`).join(" | ");
  const find = (re: RegExp) => all.match(re);
  const none = "não disponível na página";
  const requests = find(/14 dias:[^|]*?([\d.]+) requisições/);
  const tokens = find(/Tokens \(14 dias\): ([^|]+)/);
  const machine = find(/([\d.,]+) de [\d.,]+ h no mês/);
  const sessions = find(/(\d+) sessões \+ (\d+) no computador/);
  const models = find(/Modelos: ([^|]+)/);
  // A page in other words than these (another platform): its own lines follow the common rows, without money.
  const own = requests || tokens || machine || sessions || models ? [] : ownRows(items);
  return {
    title,
    rows: [
      { label: T.messages, value: none },
      { label: T.inputTokens, value: tokens ? `${tokens[1].trim()} em 14 dias (entrada e saída juntas)` : none },
      { label: T.outputTokens, value: tokens ? "junto com a entrada" : none },
      { label: T.agentHours, value: machine ? `${machine[1]} h de máquina no mês` : none },
      { label: T.sessionsSubagents, value: sessions ? `${Number(sessions[1]) + Number(sessions[2])} no mês · ${none}` : none },
      { label: T.requests, value: requests ? `${requests[1]} em 14 dias` : none },
      { label: T.models, value: models ? models[1].trim() : none },
      ...own,
    ],
  };
}

/** A platform's own lines, as its page said them, less what is only money (a spend, a cost, a price). */
function ownRows(items: { label: string; value: string }[]): { label: string; value: string }[] {
  return items
    .filter((it) => !/gasto|custo|valor|pre[çc]o/i.test(it.label))
    .map((it) => ({ label: it.label.trim(), value: it.value.replace(/(USD|R\$)\s?[\d.,]+/g, "").replace(/\s{2,}/g, " ").replace(/^[\s·]+|[\s·]+$/g, "").trim() }))
    .filter((it) => it.label !== "" && it.value !== "");
}

function hoursTable(machines: MachineFront[], dates: string[]): HoursTable {
  const dayOf = (m: MachineFront, date: string) => (m.days ?? []).find((d) => d.date === date);
  const sums = { messages: 0, agent: machines.map(() => 0) };
  const rows = dates.map((date): HoursRow => {
    const days = machines.map((m) => dayOf(m, date));
    const messages = days.reduce((s, d) => s + finite(d?.messages), 0);
    const minutes = days.map((d) => finite(d?.agentMinutes));
    sums.messages += messages;
    minutes.forEach((x, i) => (sums.agent[i] += x));
    return {
      label: dayLabel(date),
      messages: count(messages),
      agent: minutes.map(hours),
      total: hours(minutes.reduce((a, b) => a + b, 0)),
      prompts: days.map((d) => prompts(d?.firstPromptAt ?? null, d?.lastPromptAt ?? null)),
    };
  });
  return {
    machines: machines.map((m) => m.name),
    rows,
    total: { messages: count(sums.messages), agent: sums.agent.map(hours), total: hours(sums.agent.reduce((a, b) => a + b, 0)) },
  };
}

export function usageWeekView(row: UsageWeekRow): UsageWeekView {
  const usage: Partial<UsageModel> = row.content?.usage ?? {};
  const range = periodRange(row.period_start, row.period_end);
  const machines = usage.fronts?.machines ?? [];
  const platforms = usage.fronts?.platforms ?? [];
  const fronts = [...machines, ...platforms].map((f) => f.name);
  const subtitle = [row.produto, range, ...(fronts.length > 0 ? [joinNames(fronts)] : []), T.sameAsReport].join(" · ");

  if (!usage.fronts) {
    const totals = usage.totals;
    return {
      range,
      subtitle,
      tiles: [
        { label: T.messages, value: count(totals?.messages) },
        { label: T.inputTokens, value: formatTokens(finite(totals?.tokens?.input)) },
        { label: T.outputTokens, value: formatTokens(finite(totals?.tokens?.output)) },
      ],
      cards: [],
      heat: withLevels((usage.days ?? []).map((d) => ({ date: d.date, values: cells(d.hourly) })).sort((a, b) => a.date.localeCompare(b.date))),
      hours: null,
      note: T.noFronts,
    };
  }

  const dates = [...new Set(machines.flatMap((m) => (m.days ?? []).map((d) => d.date)))].sort();
  const sum = (pick: (m: MachineFront) => number) => machines.reduce((s, m) => s + finite(pick(m)), 0);
  const heat = dates.map((date) => {
    const values = Array<number>(24).fill(0);
    for (const m of machines) for (const d of m.days ?? []) if (d.date === date) cells(d.hourly).forEach((v, h) => (values[h] += v));
    return { date, values };
  });

  return {
    range,
    subtitle,
    tiles: [
      { label: T.messages, value: count(sum((m) => m.messages)) },
      { label: T.inputTokens, value: formatTokens(sum((m) => m.tokens?.input)) },
      { label: T.outputTokens, value: formatTokens(sum((m) => m.tokens?.output)) },
      { label: T.agentHours, value: `${hours(sum((m) => m.agentMinutes))} h`, caption: T.agentHoursCaption },
    ],
    cards: [
      ...machines.map((m) => machineCard(m, sum((x) => x.agentMinutes))),
      // No money anywhere a platform is shown: its card tells the work done, not what it cost.
      ...platforms.map((p): Card => platformCard(platformTitle(p.name, ddmm(p.readAt)), p.items ?? [])),
    ],
    heat: withLevels(heat),
    hours: machines.length > 0 ? hoursTable(machines, dates) : null,
    note: null,
  };
}

/* ---------- which sent report, and its neighbours ---------- */

/** `fronts`: the report measured its fronts (computers and platforms), else it carries only totals. */
export type SentRef = { id: string; period_start: string; period_end: string; fronts: boolean };

/** A row of the list query: the first machine's and first platform's names stand for "has fronts" (light to read). */
export type SentRow = { id: string; period_start: string; period_end: string; first_machine?: string | null; first_platform?: string | null };

export function sentRef(row: SentRow): SentRef {
  return { id: row.id, period_start: row.period_start, period_end: row.period_end, fronts: row.first_machine != null || row.first_platform != null };
}

export type WeekBlockItem = { id: string; label: string; fronts: boolean; current: boolean };
export type WeekBlock = { months: { label: string; items: WeekBlockItem[] }[]; count: number; footer: string };

export { weekTileNote };

/** Every sent week at once, grouped by the month (in São Paulo) its period starts in; `list` is newest first. */
export function weekBlock(list: SentRef[], selectedId: string | null): WeekBlock {
  const months: WeekBlock["months"] = [];
  let key = "";
  for (const r of list) {
    const day = localDay(r.period_start);
    if (day.slice(0, 7) !== key) {
      key = day.slice(0, 7);
      months.push({ label: monthLabel(day.slice(0, 4), Number(day.slice(5, 7))), items: [] });
    }
    months[months.length - 1].items.push({ id: r.id, label: periodRange(r.period_start, r.period_end), fronts: r.fronts, current: r.id === selectedId });
  }
  return { months, count: list.length, footer: sentCount(list.length) };
}
export type WeekNav = { selectedId: string | null; previousId: string | null; nextId: string | null };

/** `list` is newest first. The requested id when it is one of them, else the latest; previous is older, next newer. */
export function weekNav(list: SentRef[], requested: string | string[] | undefined): WeekNav {
  if (list.length === 0) return { selectedId: null, previousId: null, nextId: null };
  const found = typeof requested === "string" ? list.findIndex((r) => r.id === requested) : -1;
  const i = found >= 0 ? found : 0;
  return { selectedId: list[i].id, previousId: list[i + 1]?.id ?? null, nextId: i > 0 ? list[i - 1].id : null };
}

/** How the section reads: through the viewer's own database session, so Row Level Security decides. null = nothing (or a failure). */
export type UsageWeekPorts = {
  listSent: () => Promise<SentRef[] | null>;
  readSent: (id: string) => Promise<UsageWeekRow | null>;
};

/** `weekStart`: the Monday of the week the report belongs to (weekOfPeriod), the address of its presentation. */
export type UsageWeek = WeekNav & { view: UsageWeekView; weekStart: string; block: WeekBlock };

export async function loadUsageWeek(ports: UsageWeekPorts, requested: string | string[] | undefined): Promise<UsageWeek | null> {
  const list = (await ports.listSent()) ?? [];
  const nav = weekNav(list, requested);
  if (!nav.selectedId) return null;
  const row = await ports.readSent(nav.selectedId);
  return row ? { ...nav, view: usageWeekView(row), weekStart: weekOfPeriod(row), block: weekBlock(list, nav.selectedId) } : null;
}

/** A card with no money: every "USD …" amount leaves its value, and a row left with nothing to say goes (the week's
 *  presentation shows a platform as the computers are shown, by work done, never by what it cost). */
export function withoutMoney(card: Card): Card {
  const rows = card.rows
    .map((r) => ({ label: r.label, value: r.value.replace(/USD\s?[\d.,]+\s*(·\s*)?/g, "").replace(/^·\s*|\s*·$/g, "").trim() }))
    .filter((r) => r.value !== "" && r.value !== "sem teto");
  return { ...card, rows };
}

