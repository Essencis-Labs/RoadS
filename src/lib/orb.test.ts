import { test } from "node:test";
import assert from "node:assert/strict";
import { orbBubbles, orbLevel } from "./orb.ts";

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

test("an orb has four bubbles, the smallest two; each its own place, speed and start", () => {
  assert.equal(orbBubbles("md").length, 4);
  assert.equal(orbBubbles("sm").length, 4);
  assert.equal(orbBubbles("xs").length, 2);
  const b = orbBubbles("md");
  assert.equal(new Set(b.map((x) => x.left)).size, 4);
  for (const x of b) {
    assert.ok(x.left > 10 && x.left < 80);
    assert.ok(x.duration >= 3 && x.duration <= 6);
    assert.ok(x.delay <= 0 && -x.delay < x.duration);
  }
});
