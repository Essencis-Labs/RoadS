// The sections of the week's presentation (WeekPresentation.tsx) and the small rules its look leans on: which
// sections a week has, in the e-mail's order, the accent tone of each delivery status, the share a sprint
// cover's bar fills and the number before a next step. Pure, so the screen only draws.
import type { EntryStatus, ProgressContent } from "../progress-report.ts";
import { STATUS, WEEK } from "../text/resumo.ts";
import { visibleOf } from "./shot-place.ts";

export type WeekSection = { id: string; label: string };

/** The sections a week has, in the e-mail's order: the anchors of the top bar and the dots of the cover. */
export function weekSections(content: ProgressContent): WeekSection[] {
  const visible = visibleOf(content);
  const has = (s: EntryStatus) => visible.some((e) => e.status === s);
  const covers = (content.sprint?.epics ?? []).some((c) => c.parts.remaining > 0);
  const all: (WeekSection & { show: boolean })[] = [
    { id: "concluido", label: STATUS.concluido, show: has("concluido") },
    { id: "em_validacao", label: STATUS.em_validacao, show: has("em_validacao") },
    { id: "em_andamento", label: STATUS.em_andamento, show: has("em_andamento") },
    { id: "sprint", label: WEEK.sprint, show: covers },
    { id: "dificuldades", label: WEEK.difficulties, show: true },
    { id: "proximos", label: WEEK.nextSteps, show: has("proximo") || content.nextSteps.length > 0 },
    { id: "uso", label: WEEK.usage, show: true },
  ];
  return all.filter((s) => s.show).map(({ id, label }) => ({ id, label }));
}

export type Tone = "green" | "blue" | "orange" | "red" | "neutral";

/** The color of a delivery's left accent, by its status. */
export const STATUS_TONE: Record<EntryStatus, Tone> = {
  concluido: "green",
  em_validacao: "blue",
  em_andamento: "orange",
  bloqueado: "red",
  proximo: "neutral",
};

/** How much of a sprint cover's bar is filled: the parts done as a whole percent, from 0 to 100. */
export function barShare(done: number, total: number): number {
  if (!(total > 0) || !Number.isFinite(done)) return 0;
  return Math.round(Math.min(100, Math.max(0, (done / total) * 100)));
}

/** The number before a next step, from its place in the list: "01", "02"… */
export const stepNumber = (index: number): string => String(index + 1).padStart(2, "0");
