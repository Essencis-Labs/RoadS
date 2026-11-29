// Who sees which page in the shell (the side menu, the phone's bottom bar and the command bar), and the command bar's
// list, filter and keyboard rules. Pure, so the permission rule lives in one tested place for the nav and the bar alike.

import { COMMAND_BAR } from "./text/account.ts";
import { CONTROLS_NAME } from "./text/controls.ts";
import { RESUMO_NAME } from "./text/resumo.ts";
import type { Role } from "./types.ts";

export type Tab = "dashboard" | "roadmap" | "controls" | "resumo" | "config";

export type NavTab = { id: Tab; href: string; label: string };

/** What the page tells the shell about its viewer: the role (null for a visitor) and the two flags the page decides. */
export type NavAccess = { role: Role | null; showConfig: boolean; showControls: boolean };

// showConfig is only ever true for admin; the Report tab follows the role itself (admin and scrum master), never its
// on-screen label, so translating a label can't change who sees what.
export function navTabs({ role, showConfig, showControls }: NavAccess): NavTab[] {
  const showResumo = role === "admin" || role === "scrum_master";
  const tabs: (NavTab | false)[] = [
    { id: "dashboard", href: "/dashboard", label: "Dashboard" },
    { id: "roadmap", href: "/roadmap", label: "Roadmap" },
    showControls && { id: "controls", href: "/controls", label: CONTROLS_NAME },
    showResumo && { id: "resumo", href: "/resumo", label: RESUMO_NAME },
    showConfig && { id: "config", href: "/config", label: "Config" },
  ];
  return tabs.filter((t): t is NavTab => t !== false);
}

export type CommandItem =
  | { id: `page:${Tab}`; kind: "page"; group: "pages"; label: string; href: string; tab: Tab }
  | { id: "theme" | "sign-out"; kind: "theme" | "sign-out"; group: "actions"; label: string };

/** The pages the viewer may open, the theme switch and, for a signed-in user, Sign out. */
export function commandItems(access: NavAccess): CommandItem[] {
  const pages: CommandItem[] = navTabs(access).map((t) => ({
    id: `page:${t.id}`,
    kind: "page",
    group: "pages",
    label: t.label,
    href: t.href,
    tab: t.id,
  }));
  const actions: CommandItem[] = [{ id: "theme", kind: "theme", group: "actions", label: COMMAND_BAR.toggleTheme }];
  if (access.role !== null) actions.push({ id: "sign-out", kind: "sign-out", group: "actions", label: COMMAND_BAR.signOut });
  return [...pages, ...actions];
}

export function filterCommands<T extends { label: string }>(items: T[], query: string): T[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return items;
  return items.filter((item) => item.label.toLowerCase().includes(needle));
}

/** The next active index after an arrow key, wrapping at both ends; 0 when nothing is listed. */
export function moveActive(index: number, delta: number, length: number): number {
  if (length <= 0) return 0;
  const from = index >= 0 && index < length ? index : 0;
  if (from !== index) return 0;
  return (((from + delta) % length) + length) % length;
}

type ShortcutEvent = Pick<KeyboardEvent, "key" | "ctrlKey" | "metaKey" | "shiftKey" | "altKey">;

/** Ctrl+K (Windows, Linux) or Cmd+K (Mac), with no other modifier. */
export function isCommandBarShortcut(e: ShortcutEvent): boolean {
  return e.key.toLowerCase() === "k" && (e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey;
}
