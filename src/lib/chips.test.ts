// The badges of a card in the new look: each tone of src/lib/tones.ts as one of the rs-chip tones of globals.css.
import { test } from "node:test";
import assert from "node:assert/strict";
import { chipClass } from "./chips.ts";
import type { Tone } from "./tones.ts";

test("every tone is a chip, the tinted ones with their chip tone", () => {
  const expected: Record<Tone, string> = {
    neutral: "rs-chip",
    red: "rs-chip rs-chip-red",
    amber: "rs-chip rs-chip-amber",
    green: "rs-chip rs-chip-green",
    brand: "rs-chip rs-chip-orange",
    indigo: "rs-chip rs-chip-violet",
    teal: "rs-chip rs-chip-blue",
    pink: "rs-chip rs-chip-red",
  };
  for (const [tone, cls] of Object.entries(expected)) assert.equal(chipClass(tone as Tone), cls, tone);
});

test("a card's badges keep the tones they had: product violet, High orange, effort High red", () => {
  // Through the same tone functions the badges used, so the meaning of each color does not change.
  return import("./tones.ts").then(({ prioridadeTone, effortTone, produtoTone }) => {
    assert.equal(chipClass(produtoTone("GeoCloud")), "rs-chip rs-chip-violet");
    assert.equal(chipClass(prioridadeTone("High")), "rs-chip rs-chip-orange");
    assert.equal(chipClass(prioridadeTone("Low")), "rs-chip");
    assert.equal(chipClass(effortTone("High")), "rs-chip rs-chip-red");
    assert.equal(chipClass(effortTone("Low")), "rs-chip rs-chip-green");
  });
});
