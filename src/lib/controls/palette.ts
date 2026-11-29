// ControlS colors: the chart palette, the small swatch drawn for each payment card and the chip of each status.
// The first colors are the theme tokens (globals.css), so they switch with the theme and stay readable on both
// backgrounds; the rest are mid-tone hues that hold up in either theme. Colors cycle past the end.

import type { SubStatus } from "./subscription.ts";

export const CHART_COLORS = [
  "var(--rs-brand)",
  "var(--rs-violet)",
  "var(--rs-blue)",
  "var(--rs-green)",
  "#e0559b",
  "#14a9b8",
  "var(--rs-t-amber)",
  "var(--rs-red)",
  "#7b8396",
] as const;

function cycle(i: number, length: number): number {
  if (!Number.isFinite(i) || i < 0) return 0;
  return Math.floor(i) % length;
}

export function chartColor(i: number): string {
  return CHART_COLORS[cycle(i, CHART_COLORS.length)];
}

// A plastic-card look: a light top-left fading to a deep bottom-right, in orange, violet, blue and green.
const SWATCHES = [
  "linear-gradient(135deg, #ff9a55, #8a2f05)",
  "linear-gradient(135deg, #c3b9ff, #3b2c9e)",
  "linear-gradient(135deg, #a9ccff, #1d4f9e)",
  "linear-gradient(135deg, #7ef0c1, #0d6a45)",
] as const;

export function cardSwatch(i: number): string {
  return SWATCHES[cycle(i, SWATCHES.length)];
}

/** The chip classes (globals.css) for a subscription's status. */
export function statusChip(status: SubStatus): string {
  if (status === "active") return "rs-chip rs-chip-green";
  if (status === "to_register") return "rs-chip rs-chip-amber";
  return "rs-chip";
}
