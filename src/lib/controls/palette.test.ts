import { test } from "node:test";
import assert from "node:assert/strict";
import { CHART_COLORS, cardSwatch, chartColor, statusChip } from "./palette.ts";

test("the chart palette starts orange, violet, blue, green, from the theme tokens", () => {
  assert.deepEqual(CHART_COLORS.slice(0, 4), ["var(--rs-brand)", "var(--rs-violet)", "var(--rs-blue)", "var(--rs-green)"]);
});

test("chart colors cycle when there are more series than colors", () => {
  assert.equal(chartColor(0), CHART_COLORS[0]);
  assert.equal(chartColor(CHART_COLORS.length), CHART_COLORS[0]);
  assert.equal(chartColor(CHART_COLORS.length + 2), CHART_COLORS[2]);
});

test("a negative or broken index still gets a color", () => {
  assert.equal(chartColor(-1), CHART_COLORS[0]);
  assert.equal(chartColor(Number.NaN), CHART_COLORS[0]);
});

test("each card gets its own swatch gradient, orange first, cycling after four", () => {
  assert.match(cardSwatch(0), /^linear-gradient\(135deg, #ff9a55, /);
  assert.notEqual(cardSwatch(0), cardSwatch(1));
  assert.equal(cardSwatch(4), cardSwatch(0));
  assert.equal(cardSwatch(-3), cardSwatch(0));
});

test("status chips: active green, to register amber, inactive neutral", () => {
  assert.equal(statusChip("active"), "rs-chip rs-chip-green");
  assert.equal(statusChip("to_register"), "rs-chip rs-chip-amber");
  assert.equal(statusChip("inactive"), "rs-chip");
});
