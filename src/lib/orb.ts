/** An orb's liquid level as a whole percent from 0 to 100; anything else (NaN, infinite, out of range) is clamped. */
export function orbLevel(level: number): number {
  if (!Number.isFinite(level)) return 0;
  return Math.round(Math.min(100, Math.max(0, level)));
}
