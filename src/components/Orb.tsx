import type { CSSProperties, ReactNode } from "react";
import { orbLevel } from "@/lib/orb";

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

// The glass sphere with a lit liquid level (the .rs-orb classes in globals.css). Red pulses, for what needs attention;
// motion stops for whoever asked the system for less. Decorative by default: the number it stands for is said in text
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
      <div className="rs-orb-fill" style={{ height: `${orbLevel(level)}%` }} />
      <div className="rs-orb-shine" />
      {children != null && <div className="rs-orb-glyph">{children}</div>}
    </div>
  );
}
