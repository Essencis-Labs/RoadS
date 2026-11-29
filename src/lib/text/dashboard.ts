// The Dashboard's screen texts, in English (issue #23). The words every screen shares are in common.ts; what the
// Sync buttons say after a sync is in src/lib/sync-message.ts.

import type { StatusKey } from "../board.ts";
import type { Tone } from "../tones.ts";

export const DASHBOARD = {
  title: "Dashboard",
  sprint: "Sprint",
  noSprintItems: "No items in the current sprint.",
  lastSync: "Last sync",
  footer: "RoadS · live data from GitHub Projects, Essencis-Labs #7",
} as const;

/** "x of y": the parts of an issue done, and the sprint's issues done. */
export const ofTotal = (done: number, total: number): string => `${done} of ${total}`;

/** An issue's (or a part's) pill in the Sprint block, by its column on the board: the Project's own Status names. */
export const STATUS_PILL: Record<StatusKey, { status: string; tone: Tone }> = {
  open: { status: "OPEN", tone: "neutral" },
  dev: { status: "DEVELOPMENT", tone: "brand" },
  blocker: { status: "BLOCKER", tone: "red" },
  done: { status: "DONE", tone: "green" },
};
/** A sprint item with no issue yet. */
export const NO_ISSUE_PILL = { status: "NO ISSUE", tone: "neutral" as Tone };

/** The status names of the board, as the flow, the filter and the current sprint's chips say them. */
export const STATUS_NAME: Record<StatusKey, string> = { open: "Open", dev: "Development", blocker: "Blocker", done: "Done" };

/** The hero, the board flow, the tabs and their panels. "Uso de IA" and "Entregas" keep their Portuguese names. */
export const VIEW = {
  heroEyebrow: "Sprint in numbers",
  heroHint: "Click an orb to filter the list",
  heroLabel: "Sprint indicators",
  filterBy: (label: string) => `Filter the sprint list by ${label}`,
  currentSprint: "Current sprint",
  project: "Project #7",
  sprintSummary: (items: number, done: number, blocked: number) =>
    `${items} ${items === 1 ? "item" : "items"} · ${done} done · ${blocked} blocked`,
  progressLabel: (pct: number) => `${pct}% of the sprint done`,
  /** A chip of the current sprint card, one text so it never reads as a bare status name. */
  statusCount: (name: string, n: number) => `${name} ${n}`,
  flowEyebrow: "Board flow",
  flowLabel: "Board flow",
  flowFilter: "Filter",
  flowHint: "Click a status to filter the sprint list. Click it again to see everything.",
  flowPicture: (n: number) => `The sprint's ${n} items flowing into the board's statuses`,
  flowPill: (n: number) => `Sprint · ${n} ${n === 1 ? "item" : "items"}`,
  flowStatus: "STATUS",
  /** A status button on the ribbon, short so the four fit side by side; with its count, as one text. */
  flowNode: (key: StatusKey, n: number) => `${key === "dev" ? "Dev" : STATUS_NAME[key]} ${n}`,
  showAll: "Show all",
  allStatuses: "All statuses",
  showing: (label: string) => `Showing: ${label}`,
  tabsLabel: "Dashboard sections",
  tabSprint: "Sprint",
  tabUso: "Uso de IA",
  tabEntregas: "Entregas",
  openRoadmap: "Open the Roadmap",
  noItemsWithStatus: "No items with this status in the current sprint.",
  deliveriesIntro: "The items of the current sprint already done, each with its link.",
  noDeliveries: "Nothing done in the current sprint yet.",
  presentWeek: "Present the week",
} as const;

export const KPI = {
  development: "Development",
  noSprintThisWeek: "No sprint this week",
  done: "Done",
  committedThisWeek: "Committed this week",
  blockers: "Blockers",
  noneNow: "None now",
  inThisSprint: (n: number) => `${n} in this sprint`,
  outsideThisSprint: "Outside this sprint",
} as const;
