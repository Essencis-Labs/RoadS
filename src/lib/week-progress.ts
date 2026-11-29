import type { RoadmapItem } from "./types";

type Progressing = Pick<RoadmapItem, "status" | "state">;

/** An item is done when RoadS marked it so or its issue is Done on the Project (as its card's "Done" badge says). */
export function isItemDone(item: Partial<Progressing>): boolean {
  return item.status === "done" || item.state === "Done";
}

/** The strip under a week's title: its done items, all of them, and the share done in whole percent (0 for an empty week). */
export function weekProgress(items: Partial<Progressing>[]): { done: number; total: number; percent: number } {
  const total = items.length;
  const done = items.filter(isItemDone).length;
  return { done, total, percent: total === 0 ? 0 : Math.round((done / total) * 100) };
}
