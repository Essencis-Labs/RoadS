import { test } from "node:test";
import assert from "node:assert/strict";
import { orbLevel } from "./orb.ts";

test("an orb's level is a whole percent, kept between 0 and 100", () => {
  assert.equal(orbLevel(56), 56);
  assert.equal(orbLevel(33.4), 33);
  assert.equal(orbLevel(-5), 0);
  assert.equal(orbLevel(140), 100);
});

test("a level that is not a number draws an empty orb", () => {
  assert.equal(orbLevel(Number.NaN), 0);
  assert.equal(orbLevel(Number.POSITIVE_INFINITY), 0);
});
