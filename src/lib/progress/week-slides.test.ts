import { test } from "node:test";
import assert from "node:assert/strict";
import type { EntryStatus, ProgressContent, ProgressEntry } from "../progress-report.ts";
import { barShare, stepNumber, STATUS_TONE, weekSections } from "./week-slides.ts";

const entry = (id: number, status: EntryStatus, extra: Partial<ProgressEntry> = {}): ProgressEntry => ({
  id: `gc-${id}`,
  issue: id,
  status,
  title: `Entry ${id}`,
  summary: "",
  deliveredAt: null,
  subIssues: null,
  hidden: false,
  edited: false,
  noScreen: false,
  sources: [],
  ...extra,
});

const content = (over: Partial<ProgressContent> = {}): ProgressContent =>
  ({
    window: { start: "2099-01-05", end: "2099-01-09" },
    headline: "",
    entries: [],
    internal: { count: 0, text: "" },
    difficulties: [],
    nextSteps: [],
    usage: { label: "", totals: { sessions: 0, messages: 0 }, days: [] },
    ...over,
  }) as unknown as ProgressContent;

test("an empty week still has the difficulties and the usage sections, in that order", () => {
  assert.deepEqual(
    weekSections(content()).map((s) => s.id),
    ["dificuldades", "uso"]
  );
});

test("the sections follow the e-mail's order and keep only the statuses that have a visible delivery", () => {
  const c = content({
    entries: [entry(1, "em_andamento"), entry(2, "concluido"), entry(3, "em_validacao", { hidden: true }), entry(4, "proximo")],
  });
  assert.deepEqual(
    weekSections(c).map((s) => s.id),
    ["concluido", "em_andamento", "dificuldades", "proximos", "uso"]
  );
});

test("each section carries the presentation's English name", () => {
  const c = content({ entries: [entry(1, "concluido")], nextSteps: [{ text: "Next" }] });
  assert.deepEqual(
    weekSections(c).map((s) => s.label),
    ["Done", "Difficulties", "Next steps", "Claude usage"]
  );
});

test("the sprint section shows only when a cover still has parts left", () => {
  const cover = (remaining: number) => ({ issue: 9, title: "", summary: "", issues: { total: 1, done: 0 }, parts: { total: 2, done: 2 - remaining, remaining }, open: [] });
  const ids = (remaining: number) => weekSections(content({ sprint: { epics: [cover(remaining)] } as unknown as ProgressContent["sprint"] })).map((s) => s.id);
  assert.ok(ids(1).includes("sprint"));
  assert.ok(!ids(0).includes("sprint"));
});

test("every status has a tone for its accent", () => {
  assert.deepEqual(STATUS_TONE, { concluido: "green", em_validacao: "blue", em_andamento: "orange", bloqueado: "red", proximo: "neutral" });
});

test("a bar's share is a whole percent of the parts done, 0 with nothing to count", () => {
  assert.equal(barShare(1, 4), 25);
  assert.equal(barShare(2, 3), 67);
  assert.equal(barShare(5, 4), 100);
  assert.equal(barShare(0, 0), 0);
  assert.equal(barShare(-1, 4), 0);
});

test("a next step's number has two digits", () => {
  assert.equal(stepNumber(0), "01");
  assert.equal(stepNumber(11), "12");
});
