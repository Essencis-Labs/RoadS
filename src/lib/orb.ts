/** An orb's liquid level as a whole percent from 0 to 100; anything else (NaN, infinite, out of range) is clamped. */
export function orbLevel(level: number): number {
  if (!Number.isFinite(level)) return 0;
  return Math.round(Math.min(100, Math.max(0, level)));
}

export type OrbBubble = { left: number; duration: number; delay: number };

const BUBBLES: OrbBubble[] = [
  { left: 22, duration: 3.6, delay: -0.4 },
  { left: 48, duration: 4.7, delay: -2.1 },
  { left: 66, duration: 3.2, delay: -1.3 },
  { left: 36, duration: 5.4, delay: -3.8 },
];

/** The bubbles that rise in an orb's liquid: where (percent from the left), how long each rise takes and when it
 *  starts (negative, so they are already on their way). The smallest orb has room for two. */
export function orbBubbles(size: "md" | "sm" | "xs"): OrbBubble[] {
  return size === "xs" ? BUBBLES.slice(0, 2) : BUBBLES;
}
