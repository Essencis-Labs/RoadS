import { test } from "node:test";
import assert from "node:assert/strict";
import { commandItems, filterCommands, isCommandBarShortcut, moveActive, navTabs } from "./command-bar.ts";

const ids = (list: { id: string }[]) => list.map((x) => x.id);

test("the nav shows Dashboard, Roadmap, ControlS, Report and Config in that order, each only to whom may see it", () => {
  assert.deepEqual(ids(navTabs({ role: "admin", showConfig: true, showControls: true })), ["dashboard", "roadmap", "controls", "resumo", "config"]);
  assert.deepEqual(ids(navTabs({ role: "scrum_master", showConfig: false, showControls: false })), ["dashboard", "roadmap", "resumo"]);
  assert.deepEqual(ids(navTabs({ role: "dev", showConfig: false, showControls: true })), ["dashboard", "roadmap", "controls"]);
  assert.deepEqual(ids(navTabs({ role: null, showConfig: false, showControls: false })), ["dashboard", "roadmap"]);
});

test("each tab keeps its link and the label the screens and the e2e scripts know", () => {
  const tabs = navTabs({ role: "admin", showConfig: true, showControls: true });
  assert.deepEqual(
    tabs.map((t) => [t.href, t.label]),
    [
      ["/dashboard", "Dashboard"],
      ["/roadmap", "Roadmap"],
      ["/controls", "ControlS"],
      ["/resumo", "Report"],
      ["/config", "Config"],
    ]
  );
});

test("the Report tab follows the role, never showConfig: a dev never gets it", () => {
  assert.ok(!ids(navTabs({ role: "dev", showConfig: true, showControls: false })).includes("resumo"));
});

test("the command bar lists the pages the viewer may see, then the theme switch, then Sign out for a signed-in user", () => {
  const admin = commandItems({ role: "admin", showConfig: true, showControls: true });
  assert.deepEqual(ids(admin), ["page:dashboard", "page:roadmap", "page:controls", "page:resumo", "page:config", "theme", "sign-out"]);
  const dev = commandItems({ role: "dev", showConfig: false, showControls: false });
  assert.deepEqual(ids(dev), ["page:dashboard", "page:roadmap", "theme", "sign-out"]);
});

test("a visitor's command bar has no Sign out and none of the members' pages", () => {
  const visitor = commandItems({ role: null, showConfig: false, showControls: false });
  assert.deepEqual(ids(visitor), ["page:dashboard", "page:roadmap", "theme"]);
});

test("the query filters by label, case-insensitively, ignoring surrounding spaces", () => {
  const items = commandItems({ role: "admin", showConfig: true, showControls: true });
  assert.deepEqual(ids(filterCommands(items, "  road ")), ["page:roadmap"]);
  assert.deepEqual(ids(filterCommands(items, "CONTROLS")), ["page:controls"]);
  assert.deepEqual(ids(filterCommands(items, "theme")), ["theme"]);
  assert.deepEqual(ids(filterCommands(items, "zzz")), []);
});

test("an empty query keeps every item", () => {
  const items = commandItems({ role: "dev", showConfig: false, showControls: false });
  assert.deepEqual(filterCommands(items, ""), items);
  assert.deepEqual(filterCommands(items, "   "), items);
});

test("the active item moves with the arrows and wraps at both ends", () => {
  assert.equal(moveActive(0, 1, 3), 1);
  assert.equal(moveActive(2, 1, 3), 0);
  assert.equal(moveActive(0, -1, 3), 2);
  assert.equal(moveActive(1, -1, 3), 0);
});

test("with nothing listed the active index stays at 0, and an index past the end comes back inside", () => {
  assert.equal(moveActive(0, 1, 0), 0);
  assert.equal(moveActive(5, 1, 3), 0);
});

test("Ctrl+K and Cmd+K open the command bar; a bare K or Ctrl+Shift+K does not", () => {
  assert.equal(isCommandBarShortcut({ key: "k", ctrlKey: true, metaKey: false, shiftKey: false, altKey: false }), true);
  assert.equal(isCommandBarShortcut({ key: "K", ctrlKey: false, metaKey: true, shiftKey: false, altKey: false }), true);
  assert.equal(isCommandBarShortcut({ key: "k", ctrlKey: false, metaKey: false, shiftKey: false, altKey: false }), false);
  assert.equal(isCommandBarShortcut({ key: "k", ctrlKey: true, metaKey: false, shiftKey: true, altKey: false }), false);
  assert.equal(isCommandBarShortcut({ key: "j", ctrlKey: true, metaKey: false, shiftKey: false, altKey: false }), false);
});
