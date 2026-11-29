import type { Tone } from "./tones";

// Each tone of a badge as one of the chips of globals.css (.rs-chip and its tone classes).
const CHIP_TONES: Record<Tone, string> = {
  neutral: "",
  red: "rs-chip-red",
  amber: "rs-chip-amber",
  green: "rs-chip-green",
  brand: "rs-chip-orange",
  indigo: "rs-chip-violet",
  teal: "rs-chip-blue",
  pink: "rs-chip-red",
};

/** A badge in the new look: a rounded chip, tinted by its tone (the neutral one plain). */
export function chipClass(tone: Tone): string {
  return CHIP_TONES[tone] ? `rs-chip ${CHIP_TONES[tone]}` : "rs-chip";
}
