// The small strip under a week's title: how many of its items are done, out of all of them.
import { test } from "node:test";
import assert from "node:assert/strict";
import { isItemDone, weekProgress } from "./week-progress.ts";
import { weekDoneCount } from "./text/roadmap.ts";

test("an item is done by its own status or by the Project's Done", () => {
  assert.equal(isItemDone({ status: "done" }), true);
  assert.equal(isItemDone({ state: "Done" }), true);
  assert.equal(isItemDone({ status: "open", state: "Open" }), false);
  assert.equal(isItemDone({ status: "blocker", state: "Blocker" }), false);
  assert.equal(isItemDone({}), false);
});

test("a week's progress counts its done items and their share, in whole percent", () => {
  assert.deepEqual(weekProgress([{ status: "done" }, { state: "Done" }, { status: "open" }]), { done: 2, total: 3, percent: 67 });
  assert.deepEqual(weekProgress([{ status: "open" }, { status: "dev" }]), { done: 0, total: 2, percent: 0 });
  assert.deepEqual(weekProgress([{ state: "Done" }]), { done: 1, total: 1, percent: 100 });
});

test("an empty week has nothing to show: no share, not a division by zero", () => {
  assert.deepEqual(weekProgress([]), { done: 0, total: 0, percent: 0 });
});

test("the line beside the strip says how many are done", () => {
  assert.equal(weekDoneCount(0, 4), "0 of 4 done");
  assert.equal(weekDoneCount(5, 9), "5 of 9 done");
});
