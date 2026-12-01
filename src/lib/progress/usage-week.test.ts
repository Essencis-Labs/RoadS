import assert from "node:assert/strict";
import test from "node:test";
import type { MachineFront, ProgressContent, UsageModel } from "../progress-report.ts";
import {
  heatLevels,
  loadUsageWeek,
  usageWeekView,
  weekBlock,
  weekNav,
  weekTileNote,
  withoutMoney,
  platformCard,
  sentRef,
  type SentRef,
  type UsageWeekPorts,
  type UsageWeekRow,
} from "./usage-week.ts";

const zeros = (): number[] => Array(24).fill(0);
const hourly = (cells: Record<number, number>): number[] => zeros().map((_, h) => cells[h] ?? 0);

const machineA: MachineFront = {
  name: "Alfa",
  sessions: 3,
  subagents: 10,
  requests: 1500,
  messages: 1200,
  tokens: { input: 45_600, output: 7_800_000 },
  agentMinutes: 600,
  models: [
    { model: "claude-sonnet-5-5", requests: 300 },
    { model: "claude-opus-5-5", requests: 1200 },
  ],
  days: [
    { date: "2026-11-21", messages: 700, agentMinutes: 360, firstPromptAt: "2026-11-21T11:14:00Z", lastPromptAt: "2026-11-21T12:03:00Z", hourly: hourly({ 9: 400, 10: 300 }) },
    { date: "2026-11-22", messages: 500, agentMinutes: 240, firstPromptAt: null, lastPromptAt: null, hourly: hourly({ 9: 500 }) },
  ],
};

const machineB: MachineFront = {
  name: "Beta",
  sessions: 2,
  subagents: 1,
  requests: 400,
  messages: 300,
  tokens: { input: 1_000, output: 200_000 },
  agentMinutes: 90,
  models: [{ model: "claude-opus-5-5", requests: 400 }],
  days: [
    // A day Alfa did not work, and one they share.
    { date: "2026-11-23", messages: 100, agentMinutes: 30, firstPromptAt: "2026-11-23T03:54:00Z", lastPromptAt: "2026-11-23T19:46:00Z", hourly: hourly({ 0: 100 }) },
    { date: "2026-11-21", messages: 200, agentMinutes: 60, firstPromptAt: "2026-11-21T03:17:00Z", lastPromptAt: "2026-11-22T02:06:00Z", hourly: hourly({ 9: 50, 23: 150 }) },
  ],
};

function usage(extra: Partial<UsageModel> = {}): UsageModel {
  return {
    scope: "Produto",
    window: { start: "2026-11-21T00:00:00-03:00", end: "2026-11-28T00:00:00-03:00" },
    generatedAt: "2026-11-28T10:00:00Z",
    totals: { sessions: 5, messages: 4321, activeDays: 3, tokens: { input: 12_345, output: 2_500_000, cacheRead: 0, cacheWrite: 0 } },
    byModel: [],
    favoriteModel: null,
    peakHour: null,
    days: [
      { date: "2026-11-21", sessions: [], firstPromptAt: null, lastPromptAt: null, messages: 10, tokens: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, hourly: hourly({ 8: 10 }) },
      { date: "2026-11-22", sessions: [], firstPromptAt: null, lastPromptAt: null, messages: 3, tokens: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, hourly: [1, 2] /* short: older data */ },
    ],
    ...extra,
  };
}

function content(u: UsageModel): ProgressContent {
  return {
    window: u.window,
    headline: "",
    entries: [],
    internal: { count: 0, text: "" },
    difficulties: [],
    nextSteps: [],
    usage: u,
  };
}

const row = (u: UsageModel): UsageWeekRow => ({
  produto: "GeoCloud",
  period_start: "2026-11-21T03:00:00Z",
  period_end: "2026-11-28T03:00:00Z",
  content: content(u),
});

const withFronts = () =>
  row(
    usage({
      fronts: {
        machines: [machineA, machineB],
        platforms: [{ name: "Gama", readAt: "2026-11-28", tile: { value: "x", caption: "y" }, items: [{ label: "Gasto", value: "USD 10,00 · sem teto" }, { label: "Últimos dias", value: "USD 5,00 · 300 requisições" }] }],
      },
    })
  );

test("the subtitle names the product, the days of the window (end exclusive) and every front", () => {
  const v = usageWeekView(withFronts());
  assert.equal(v.range, "21/11 a 27/11");
  assert.equal(v.subtitle, "GeoCloud · 21/11 a 27/11 · Alfa, Beta e Gama · o mesmo do resumo da semana");
});

test("the four tiles sum the machines; agent hours are minutes / 60 with one decimal and a comma", () => {
  const v = usageWeekView(withFronts());
  assert.deepEqual(
    v.tiles.map((t) => [t.label, t.value]),
    [
      ["Mensagens", "1.500"],
      ["Tokens de entrada", "46,6k"],
      ["Tokens de saída", "8M"],
      ["Horas de agente", "11,5 h"],
    ]
  );
  assert.equal(v.tiles[3].caption, "soma do tempo de todos os agentes");
});

test("one card per machine with its seven rows, models by share of requests", () => {
  const v = usageWeekView(withFronts());
  assert.equal(v.cards.length, 3);
  assert.equal(v.cards[0].title, "Alfa");
  assert.deepEqual(v.cards[0].rows, [
    { label: "Mensagens", value: "1.200" },
    { label: "Tokens de entrada", value: "45,6k" },
    { label: "Tokens de saída", value: "7,8M" },
    { label: "Horas de agente", value: "10,0 h" },
    { label: "Sessões · subagentes", value: "3 · 10" },
    { label: "Requisições", value: "1.500" },
    { label: "Modelos", value: "Opus 5.5 80%, Sonnet 5.5 20%" },
  ]);
});

test("a platform's card has the computers' rows, each from its page with its period, never money", () => {
  const v = usageWeekView(withFronts());
  assert.equal(v.cards[2].title, "Gama · lido em 28/11");
  assert.deepEqual(v.cards[2].rows.slice(0, 7).map((r) => r.label), v.cards[0].rows.map((r) => r.label));
  assert.deepEqual(v.cards[2].rows.slice(7), [{ label: "Últimos dias", value: "300 requisições" }]);
  assert.ok(v.cards[2].rows.every((r) => !r.value.includes("USD")));
  const page = platformCard("P", [
    { label: "Últimos 14 dias", value: "USD 945,36 · 6.257 requisições" },
    { label: "Tokens (14 dias)", value: "710,6M" },
    { label: "Nuvem", value: "145,6 de 250 h no mês · 117 sessões + 4 no computador" },
    { label: "Modelos", value: "Opus 5.5 · Haiku 4.5 no roteamento" },
  ]);
  assert.deepEqual(page.rows.map((r) => r.value), [
    "não disponível na página",
    "710,6M em 14 dias (entrada e saída juntas)",
    "junto com a entrada",
    "145,6 h de máquina no mês",
    "121 no mês · não disponível na página",
    "6.257 em 14 dias",
    "Opus 5.5 · Haiku 4.5 no roteamento",
  ]);
});

test("the heatmap has one row per day of any machine, each hour the sum of the machines", () => {
  const v = usageWeekView(withFronts());
  assert.deepEqual(
    v.heat.map((r) => r.label),
    ["sáb 21/11", "dom 22/11", "seg 23/11"]
  );
  assert.deepEqual(v.heat[0].values.slice(8, 11), [0, 450, 300]);
  assert.equal(v.heat[0].values[23], 150);
  assert.equal(v.heat[2].values[0], 100);
  assert.equal(v.heat[0].values.length, 24);
  // Levels 0..5: empty hours are 0, the busiest hour of the week is 5.
  assert.equal(v.heat[0].levels[1], 0);
  assert.equal(v.heat[1].levels[9], 5);
});

test("heat levels: 0 only for empty hours, quartiles (and the top 8%) split the rest into 1..5", () => {
  const values = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  const levels = heatLevels(values);
  assert.equal(levels[0], 0);
  assert.equal(levels[1], 1);
  assert.equal(levels[12], 5);
  assert.ok(levels.every((l, i) => i === 0 || l >= 1));
  for (let i = 2; i < levels.length; i++) assert.ok(levels[i] >= levels[i - 1]);
  assert.deepEqual(heatLevels([0, 0]), [0, 0]);
});

test("hours per day: messages, each machine's agent hours, the bold sum and each machine's first-last prompt", () => {
  const v = usageWeekView(withFronts());
  const t = v.hours!;
  assert.deepEqual(t.machines, ["Alfa", "Beta"]);
  assert.deepEqual(t.rows[0], { label: "sáb 21/11", messages: "900", agent: ["6,0", "1,0"], total: "7,0", prompts: ["08:14–09:03", "00:17–23:06"] });
  assert.deepEqual(t.rows[1], { label: "dom 22/11", messages: "500", agent: ["4,0", "0,0"], total: "4,0", prompts: ["—", "—"] });
  assert.deepEqual(t.rows[2], { label: "seg 23/11", messages: "100", agent: ["0,0", "0,5"], total: "0,5", prompts: ["—", "00:54–16:46"] });
  assert.deepEqual(t.total, { messages: "1.500", agent: ["10,0", "1,5"], total: "11,5" });
});

test("a report without fronts shows its totals and its usage heatmap, with the note; never crashes", () => {
  const v = usageWeekView(row(usage()));
  assert.equal(v.subtitle, "GeoCloud · 21/11 a 27/11 · o mesmo do resumo da semana");
  assert.deepEqual(
    v.tiles.map((t) => [t.label, t.value]),
    [
      ["Mensagens", "4.321"],
      ["Tokens de entrada", "12,3k"],
      ["Tokens de saída", "2,5M"],
    ]
  );
  assert.equal(v.cards.length, 0);
  assert.equal(v.hours, null);
  assert.ok(v.note && /começou depois/.test(v.note));
  assert.deepEqual(v.heat.map((r) => r.label), ["sáb 21/11", "dom 22/11"]);
  assert.equal(v.heat[0].values[8], 10);
  assert.deepEqual(v.heat[1].values.slice(0, 3), [1, 2, 0]);
  assert.equal(v.heat[1].values.length, 24);

  // Even a usage with nothing in it.
  const empty = usageWeekView({ ...row(usage()), content: { ...content(usage()), usage: undefined as unknown as UsageModel } });
  assert.deepEqual(empty.tiles.map((t) => t.value), ["0", "0", "0"]);
  assert.deepEqual(empty.heat, []);
});

const list: SentRef[] = [
  { id: "c", period_start: "2026-11-21T03:00:00Z", period_end: "2026-11-28T03:00:00Z", fronts: true },
  { id: "b", period_start: "2026-11-14T03:00:00Z", period_end: "2026-11-21T03:00:00Z", fronts: false },
  { id: "a", period_start: "2026-11-07T03:00:00Z", period_end: "2026-11-14T03:00:00Z", fronts: false },
];

test("the week block: every sent report, grouped by the month it starts in, newest first, the chosen one marked", () => {
  const all: SentRef[] = [
    ...list,
    // Starts on 01/11 00:00 in São Paulo (03:00Z): November, not October.
    { id: "n1", period_start: "2026-11-01T03:00:00Z", period_end: "2026-11-07T03:00:00Z", fronts: false },
    // Starts on 31/10 in São Paulo although it is already 01/11 in UTC.
    { id: "o31", period_start: "2026-11-01T02:00:00Z", period_end: "2026-11-01T03:00:00Z", fronts: false },
    { id: "s", period_start: "2026-09-28T03:00:00Z", period_end: "2026-10-01T03:00:00Z", fronts: false },
  ];
  const block = weekBlock(all, "b");
  assert.deepEqual(
    block.months.map((m) => [m.label, m.items.map((i) => i.id)]),
    [
      ["novembro 2026", ["c", "b", "a", "n1"]],
      ["outubro 2026", ["o31"]],
      ["setembro 2026", ["s"]],
    ]
  );
  assert.deepEqual(block.months[0].items[0], { id: "c", label: "21/11 a 27/11", fronts: true, current: false });
  assert.deepEqual(block.months[0].items[1], { id: "b", label: "14/11 a 20/11", fronts: false, current: true });
  // A one-day period (end exclusive) reads as that day to itself.
  assert.equal(block.months[1].items[0].label, "31/10 a 31/10");
  assert.equal(block.months[2].items[0].label, "28/09 a 30/09");
  assert.equal(block.count, 6);
  assert.equal(block.footer, "6 resumos enviados · o mais recente primeiro");
  assert.equal(weekBlock(all.slice(0, 1), "c").footer, "1 resumo enviado · o mais recente primeiro");
  assert.deepEqual(weekBlock([], null), { months: [], count: 0, footer: "0 resumos enviados · o mais recente primeiro" });
});

test("the week block's tile says whether the report has fronts or only totals", () => {
  assert.equal(weekTileNote(true), "por frente");
  assert.equal(weekTileNote(false), "só totais");
});

test("a sent report's row from the list query: fronts when it names a first machine or a first platform", () => {
  const base = { id: "x", period_start: "2026-11-21T03:00:00Z", period_end: "2026-11-28T03:00:00Z" };
  assert.deepEqual(sentRef({ ...base, first_machine: "M", first_platform: null }), { ...base, fronts: true });
  assert.deepEqual(sentRef({ ...base, first_machine: null, first_platform: "P" }), { ...base, fronts: true });
  assert.deepEqual(sentRef({ ...base, first_machine: null, first_platform: null }), { ...base, fronts: false });
  assert.deepEqual(sentRef({ ...base }), { ...base, fronts: false });
});

test("navigation: the latest sent by default; previous is older, next is newer", () => {
  assert.deepEqual(weekNav(list, undefined), { selectedId: "c", previousId: "b", nextId: null });
  assert.deepEqual(weekNav(list, "b"), { selectedId: "b", previousId: "a", nextId: "c" });
  assert.deepEqual(weekNav(list, "a"), { selectedId: "a", previousId: null, nextId: "b" });
  // An unknown id (or a repeated parameter) falls back to the latest.
  assert.deepEqual(weekNav(list, "zzz"), { selectedId: "c", previousId: "b", nextId: null });
  assert.deepEqual(weekNav(list, ["a", "b"]), { selectedId: "c", previousId: "b", nextId: null });
  assert.deepEqual(weekNav([], "a"), { selectedId: null, previousId: null, nextId: null });
});

function ports(over: Partial<UsageWeekPorts> = {}): UsageWeekPorts & { reads: string[] } {
  const reads: string[] = [];
  return {
    reads,
    listSent: async () => list,
    readSent: async (id) => {
      reads.push(id);
      return withFronts();
    },
    ...over,
  };
}

test("loading: reads the chosen sent report and builds its view with the navigation", async () => {
  const p = ports();
  const week = await loadUsageWeek(p, "b");
  assert.deepEqual(p.reads, ["b"]);
  assert.equal(week?.previousId, "a");
  assert.equal(week?.nextId, "c");
  assert.equal(week?.view.range, "21/11 a 27/11");
  // The block of every sent week comes with it, the chosen one marked.
  assert.deepEqual(week?.block.months[0].items.map((i) => [i.id, i.current]), [["c", false], ["b", true], ["a", false]]);
});

test("loading: nothing sent, nothing readable (RLS) or a failed read means no section", async () => {
  assert.equal(await loadUsageWeek(ports({ listSent: async () => [] }), undefined), null);
  assert.equal(await loadUsageWeek(ports({ listSent: async () => null }), undefined), null);
  assert.equal(await loadUsageWeek(ports({ readSent: async () => null }), undefined), null);
});

test("each machine's card carries its share of the week's agent hours, for its orb; a platform's carries none", () => {
  const v = usageWeekView(withFronts());
  // Alfa 600 min, Beta 90 min of 690.
  assert.deepEqual(v.cards.map((c) => c.share), [87, 13, undefined]);
});

test("a machine's share is 0 when no agent worked at all", () => {
  const idle = (m: MachineFront): MachineFront => ({ ...m, agentMinutes: 0 });
  const v = usageWeekView(row(usage({ fronts: { machines: [idle(machineA), idle(machineB)], platforms: [] } })));
  assert.deepEqual(v.cards.map((c) => c.share), [0, 0]);
});

test("loading: the week carries the Monday of the report's week, the address of its presentation", async () => {
  const week = await loadUsageWeek(ports(), "b");
  // The period ends (exclusive) on Saturday 28/11 00:00 in São Paulo: its last day is Friday 27/11, week of Monday 23/11.
  assert.equal(week?.weekStart, "2026-11-23");
});

test("a platform's card without money: the USD amounts leave, the rest of each row stays, an empty row goes", () => {
  const card = withoutMoney({
    title: "Plataforma",
    rows: [
      { label: "Gasto no mês", value: "USD 1.124,63 · sem teto" },
      { label: "Últimos 14 dias", value: "USD 945,36 · 6.257 requisições" },
      { label: "Tokens (14 dias)", value: "710,6M" },
    ],
  });
  assert.deepEqual(card.rows, [
    { label: "Últimos 14 dias", value: "6.257 requisições" },
    { label: "Tokens (14 dias)", value: "710,6M" },
  ]);
});

test("a platform whose page says other things keeps the computers' rows and adds its own, never money", () => {
  const card = platformCard("R · lido em 04/12", [
    { label: "Gasto no mês", value: "USD 12,30 de USD 100,00" },
    { label: "Renova em", value: "26/12/2026" },
    { label: "Uso", value: "8 agentes · 40 checkpoints" },
  ]);
  assert.deepEqual(card.rows.slice(0, 7).map((r) => r.value), Array(7).fill("não disponível na página"));
  assert.deepEqual(card.rows.slice(7), [
    { label: "Renova em", value: "26/12/2026" },
    { label: "Uso", value: "8 agentes · 40 checkpoints" },
  ]);
  assert.ok(card.rows.every((r) => !/USD|R\$/.test(r.value)));
});
