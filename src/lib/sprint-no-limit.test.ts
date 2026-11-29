// A week (sprint) holds as many items as it is given: no limit in the database, no warning on the board.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import * as types from "./types.ts";
import { ROADMAP, moveTargetLabel, weekItemCount } from "./text/roadmap.ts";

test("the week's counter is just its number of items, never against a limit", () => {
  assert.equal(weekItemCount(0), "0 items");
  assert.equal(weekItemCount(1), "1 item");
  assert.equal(weekItemCount(9), "9 items");
  assert.doesNotMatch(weekItemCount(9), /\//);
});

test("a Move to option names the week and its number of items, with no limit", () => {
  assert.equal(moveTargetLabel("Sprint 02–06/03", 6), "Sprint 02–06/03 (6 items)");
  assert.equal(moveTargetLabel("Sprint 02–06/03", 1), "Sprint 02–06/03 (1 item)");
});

test("the board has no over-the-limit warning and the app no per-sprint limit", () => {
  assert.ok(!("sprintOverLimit" in ROADMAP));
  assert.ok(!("MAX_ITEMS_PER_SPRINT" in types));
});

test("after the last migration no trigger limits the items of a sprint", () => {
  const dir = new URL("../../supabase/migrations/", import.meta.url);
  const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
  const read = (f: string) => readFileSync(new URL(f, dir), "utf8");
  const lastIndex = (re: RegExp) => files.reduce((last, f, i) => (re.test(read(f)) ? i : last), -1);
  const created = lastIndex(/create trigger roadmap_items_sprint_capacity/);
  const dropped = lastIndex(/drop trigger if exists roadmap_items_sprint_capacity on public\.roadmap_items;\s*drop function if exists public\.enforce_sprint_capacity\(\);/);
  assert.ok(dropped > created, "the sprint capacity trigger is still created after its last drop");
  assert.match(read(files[dropped]), /drop function if exists public\.enforce_sprint_capacity\(\)/);
  assert.ok(files.includes("0049_drop_sprint_capacity.sql"));
});
