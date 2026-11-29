import { test } from "node:test";
import assert from "node:assert/strict";
import { avatarTone, configSummary, initialsOf } from "./config-view.ts";
import { CONFIG_HEAD } from "./text/account.ts";

test("initials are the first letters of the first and last words of the name, upper case", () => {
  assert.equal(initialsOf("Ana Maria Souza", "x@y.z"), "AS");
  assert.equal(initialsOf("  tester   dev ", "x@y.z"), "TD");
  assert.equal(initialsOf("Admin", "x@y.z"), "AD");
  assert.equal(initialsOf("Q", "x@y.z"), "Q");
});

test("without a name, the initials come from the e-mail's local part", () => {
  assert.equal(initialsOf("", "dev.one@domain.test"), "DO");
  assert.equal(initialsOf("   ", "sm@domain.test"), "SM");
  assert.equal(initialsOf("", ""), "?");
});

test("initials skip leading punctuation and keep accented letters", () => {
  assert.equal(initialsOf("[Teste] Ícaro", "x@y.z"), "TÍ");
});

test("the avatar tone follows the role: admin orange, scrum master violet, a dev green or blue, stable per id", () => {
  assert.equal(avatarTone("admin", "a"), "orange");
  assert.equal(avatarTone("scrum_master", "a"), "violet");
  const tone = avatarTone("dev", "some-id");
  assert.ok(tone === "green" || tone === "blue");
  assert.equal(avatarTone("dev", "some-id"), tone);
  const tones = new Set(["a", "b", "c", "d", "e", "f"].map((id) => avatarTone("dev", id)));
  assert.equal(tones.size, 2);
});

test("the summary counts the users and those who need a new password", () => {
  const users = [{ mustResetPassword: false }, { mustResetPassword: true }, { mustResetPassword: false }];
  assert.deepEqual(configSummary(users), { total: 3, needsReset: 1 });
  assert.deepEqual(configSummary([]), { total: 0, needsReset: 0 });
});

test("the summary chips read in singular and plural", () => {
  assert.equal(CONFIG_HEAD.usersCount(1), "1 user");
  assert.equal(CONFIG_HEAD.usersCount(5), "5 users");
  assert.equal(CONFIG_HEAD.needsResetCount(1), "1 needs a new password");
  assert.equal(CONFIG_HEAD.needsResetCount(2), "2 need a new password");
});
