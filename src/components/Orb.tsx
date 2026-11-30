import type { CSSProperties, ReactNode } from "react";
import { orbBubbles, orbLevel } from "@/lib/orb";

export type OrbTone = "orange" | "green" | "violet" | "blue" | "red";
export type OrbSize = "md" | "sm" | "xs";

const TONE: Record<OrbTone, string> = {
  orange: "",
  green: "rs-orb-green",
  violet: "rs-orb-violet",
  blue: "rs-orb-blue",
  red: "rs-orb-red",
};
const SIZE: Record<OrbSize, string> = { md: "", sm: "rs-orb-sm", xs: "rs-orb-xs" };

// The glass sphere with a lit liquid level (the .rs-orb classes in globals.css): the liquid fills up when it appears,
// its surface is two waves running opposite ways, bubbles rise and a light band drifts across it. Red pulses, for what
// needs attention, and its liquid is choppier. Motion stops for whoever asked the system for less. Decorative by default: the number it stands for is said in text
// beside it. Given a `label`, it is an image with that name instead. `size` picks 132 / 76 / 44px; `style` can set any
// other width and height. `children` (a number, an icon) sit centered over the liquid.
export function Orb({
  level,
  tone = "orange",
  size = "md",
  label,
  className = "",
  style,
  children,
}: {
  level: number;
  tone?: OrbTone;
  size?: OrbSize;
  label?: string;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}) {
  const a11y = label ? { role: "img", "aria-label": label } : { "aria-hidden": true as const };
  return (
    <div data-orb className={["rs-orb", TONE[tone], SIZE[size], className].filter(Boolean).join(" ")} style={style} {...a11y}>
      <div className="rs-orb-fill" style={{ height: `${orbLevel(level)}%` }}>
        <svg className="rs-orb-wave rs-orb-wave-back" viewBox="0 0 200 20" preserveAspectRatio="none">
          <path d={wave(9)} />
        </svg>
        <div className="rs-orb-body">
          {orbBubbles(size).map((b) => (
            <i key={b.left} className="rs-orb-bubble" style={{ left: `${b.left}%`, animationDuration: `${b.duration}s`, animationDelay: `${b.delay}s` }} />
          ))}
        </div>
        <svg className="rs-orb-wave rs-orb-wave-front" viewBox="0 0 200 20" preserveAspectRatio="none">
          <path d={wave(8)} />
        </svg>
      </div>
      <div className="rs-orb-shine" />
      {children != null && <div className="rs-orb-glyph">{children}</div>}
    </div>
  );
}

/** Two periods of a sine over the 200-wide tile, so sliding it by half loops without a seam; `amp` is its height. */
function wave(amp: number): string {
  return `M0 10 Q 25 ${10 - amp} 50 10 T 100 10 T 150 10 T 200 10 V 20 H 0 Z`;
}
