import { test } from "node:test";
import assert from "node:assert/strict";
import {
  branchOpacity,
  chipClass,
  dashboardTabs,
  deliveries,
  doneShare,
  flowDrops,
  filterItems,
  initialTab,
  kpiOrbs,
  sprintCounts,
  tabSearch,
  toggleFilter,
} from "./dashboard-view.ts";

const items = [
  { key: "dev" as const, title: "a" },
  { key: "done" as const, title: "b" },
  { key: "open" as const, title: "c" },
  { key: null, title: "no issue yet" },
  { key: "done" as const, title: "d" },
  { key: "blocker" as const, title: "e" },
];

test("the sprint's counts per status; an item with no issue counts only in the total", () => {
  assert.deepEqual(sprintCounts(items.map((i) => i.key)), { open: 1, dev: 1, blocker: 1, done: 2, total: 6 });
  assert.deepEqual(sprintCounts([]), { open: 0, dev: 0, blocker: 0, done: 0, total: 0 });
});

test("done share: done over the sprint's total, a whole percent; an empty sprint is 0", () => {
  assert.equal(doneShare({ open: 1, dev: 1, blocker: 1, done: 2, total: 6 }), 33);
  assert.equal(doneShare({ open: 0, dev: 0, blocker: 0, done: 0, total: 0 }), 0);
  assert.equal(doneShare({ open: 0, dev: 0, blocker: 0, done: 4, total: 4 }), 100);
});

test("orbs: Development is the share in development, Done the share done", () => {
  const orbs = kpiOrbs({ open: 1, dev: 3, blocker: 0, done: 2, total: 8 }, 0);
  assert.deepEqual(orbs.dev, { level: 38, tone: "orange" });
  assert.deepEqual(orbs.done, { level: 25, tone: "green" });
});

test("orbs: an empty sprint leaves Development and Done empty", () => {
  const orbs = kpiOrbs({ open: 0, dev: 0, blocker: 0, done: 0, total: 0 }, 0);
  assert.equal(orbs.dev.level, 0);
  assert.equal(orbs.done.level, 0);
});

test("orbs: any blocker on the board fills the Blockers orb in red; none leaves it near empty and blue", () => {
  assert.deepEqual(kpiOrbs({ open: 0, dev: 0, blocker: 0, done: 0, total: 0 }, 2).blockers, { level: 100, tone: "red" });
  const calm = kpiOrbs({ open: 0, dev: 0, blocker: 0, done: 0, total: 0 }, 0).blockers;
  assert.equal(calm.tone, "blue");
  assert.ok(calm.level > 0 && calm.level <= 12, String(calm.level));
});

test("a filter toggles: picking the one on turns it off, picking another switches to it", () => {
  assert.equal(toggleFilter("all", "dev"), "dev");
  assert.equal(toggleFilter("dev", "dev"), "all");
  assert.equal(toggleFilter("dev", "done"), "done");
});

test("the sprint list filtered by status keeps the sprint's order; all shows everything, no-issue items included", () => {
  assert.deepEqual(filterItems(items, "done").map((i) => i.title), ["b", "d"]);
  assert.deepEqual(filterItems(items, "all").map((i) => i.title), items.map((i) => i.title));
  assert.deepEqual(filterItems(items, "open").map((i) => i.title), ["c"]);
});

test("the flow's branches: all lit with no filter, only the chosen one lit with one", () => {
  assert.equal(branchOpacity("all", "open"), 1);
  assert.equal(branchOpacity("dev", "dev"), 1);
  assert.ok(branchOpacity("dev", "open") < 0.3);
});

test("the deliveries are the sprint's done items, in the sprint's order", () => {
  assert.deepEqual(deliveries(items).map((i) => i.title), ["b", "d"]);
});

test("tabs: Uso de IA only when there is a usage week to show", () => {
  assert.deepEqual(dashboardTabs(true), ["sprint", "uso", "entregas"]);
  assert.deepEqual(dashboardTabs(false), ["sprint", "entregas"]);
});

test("the first tab: ?tab= when it names one there is, else ?uso= opens Uso de IA, else Sprint", () => {
  const all = dashboardTabs(true);
  assert.equal(initialTab({}, all), "sprint");
  assert.equal(initialTab({ tab: "entregas" }, all), "entregas");
  assert.equal(initialTab({ uso: "some-id" }, all), "uso");
  assert.equal(initialTab({ uso: "some-id", tab: "sprint" }, all), "sprint");
  assert.equal(initialTab({ tab: "nope" }, all), "sprint");
  assert.equal(initialTab({ tab: ["entregas", "uso"] }, all), "sprint");
  // No usage to show (a dev, a visitor): the Uso tab is not there, whatever the address says.
  assert.equal(initialTab({ tab: "uso" }, dashboardTabs(false)), "sprint");
  assert.equal(initialTab({ uso: "some-id" }, dashboardTabs(false)), "sprint");
});

test("a status pill takes the chip of its tone; a tone with no chip of its own is the neutral chip", () => {
  assert.equal(chipClass("brand"), "rs-chip rs-chip-orange");
  assert.equal(chipClass("green"), "rs-chip rs-chip-green");
  assert.equal(chipClass("red"), "rs-chip rs-chip-red");
  assert.equal(chipClass("amber"), "rs-chip rs-chip-amber");
  assert.equal(chipClass("neutral"), "rs-chip");
  assert.equal(chipClass("pink"), "rs-chip");
});

test("the address of a tab keeps the other parameters and sets ?tab=, Sprint dropping it", () => {
  assert.equal(tabSearch("?uso=abc", "entregas"), "?uso=abc&tab=entregas");
  assert.equal(tabSearch("?uso=abc&tab=entregas", "uso"), "?uso=abc&tab=uso");
  assert.equal(tabSearch("?tab=uso", "sprint"), "");
  assert.equal(tabSearch("", "sprint"), "");
  assert.equal(tabSearch("?uso=abc&tab=uso", "sprint"), "?uso=abc&tab=sprint");
});

test("the flow drops into each status as many drops as its share of the sprint, of eight", () => {
  assert.deepEqual(flowDrops({ open: 6, dev: 4, blocker: 1, done: 9, total: 20 }), { open: 2, dev: 2, blocker: 1, done: 4 });
});

test("a status with items always gets a drop; an empty one gets none", () => {
  assert.deepEqual(flowDrops({ open: 0, dev: 1, blocker: 0, done: 40, total: 41 }), { open: 0, dev: 1, blocker: 0, done: 8 });
  assert.deepEqual(flowDrops({ open: 0, dev: 0, blocker: 0, done: 0, total: 0 }), { open: 0, dev: 0, blocker: 0, done: 0 });
});
