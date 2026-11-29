"use client";

import { useEffect, useState, useTransition, type ReactNode } from "react";
import type { AppUser } from "@/lib/types";
import { listUsersForConfig, resetUserPassword, setUserGithubLogin, updateUserRole } from "@/lib/actions/admin";
import { avatarTone, configSummary, initialsOf, type AvatarTone } from "@/lib/config-view";
import { CONFIG, CONFIG_HEAD, ROLE_LABEL } from "@/lib/text/account";
import { ACTION } from "@/lib/text/common";

const LOGIN_ERROR: Record<string, string> = {
  invalid_login: CONFIG.invalidLogin,
  login_taken: CONFIG.loginTaken,
  save_failed: CONFIG.notSaved,
};

// The lit sphere behind each avatar's initials; dark initials read at 4.5:1 on all four in both themes.
const AVATAR_BG: Record<AvatarTone, string> = {
  orange: "radial-gradient(circle at 35% 30%, #ffd0a8, #f17223 70%)",
  violet: "radial-gradient(circle at 35% 30%, #e1dbff, #a597ff 70%)",
  green: "radial-gradient(circle at 35% 30%, #d4f8e8, #4fd8a0 70%)",
  blue: "radial-gradient(circle at 35% 30%, #d8e8ff, #74afff 70%)",
};

const INPUT =
  "min-h-9 rounded-xl border bg-rs-inset px-3 text-[13px] text-rs-text placeholder:text-rs-text-faint focus-visible:border-rs-brand disabled:opacity-60";
const TH = "whitespace-nowrap border-b border-rs-border px-4 py-3 font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-rs-text-faint";
const TD = "border-b border-rs-line-soft px-4 py-3.5 align-middle";

// The GitHub login of a profile (issue #23): it ties the profile to Assignees and to comments on the issues. Saved
// when the field loses focus or on Enter; empty clears it.
function GithubLoginInput({ user, onSaved }: { user: AppUser; onSaved: () => void }) {
  const [value, setValue] = useState(user.githubLogin ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const errorId = `gh-err-${user.id}`;
  const save = () => {
    if (value.trim() === (user.githubLogin ?? "")) return;
    setSaving(true);
    setError(null);
    setUserGithubLogin(user.id, value)
      .then((r) => (r.ok ? onSaved() : setError(LOGIN_ERROR[r.error] ?? LOGIN_ERROR.save_failed)))
      .catch(() => setError(LOGIN_ERROR.save_failed))
      .finally(() => setSaving(false));
  };
  return (
    <div className="flex w-44 flex-col gap-1.5">
      <input
        aria-label={CONFIG.githubLoginOf(user.name)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        value={value}
        disabled={saving}
        placeholder={CONFIG.loginPlaceholder}
        onChange={(e) => setValue(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => e.key === "Enter" && (e.currentTarget as HTMLInputElement).blur()}
        className={`${INPUT} w-full font-mono ${error ? "border-rs-red/60" : "border-rs-border"}`}
      />
      {error && (
        <span id={errorId} className="whitespace-normal text-[11px] font-semibold leading-snug text-rs-t-red">
          {error}
        </span>
      )}
    </div>
  );
}

function Header({ users }: { users: AppUser[] | null }) {
  const summary = users ? configSummary(users) : null;
  return (
    <div className="flex flex-wrap items-end justify-between gap-3.5">
      <div className="flex min-w-0 flex-col">
        <p className="rs-eyebrow">{CONFIG_HEAD.eyebrow}</p>
        <h1 className="mt-1.5 text-[32px] font-bold leading-tight tracking-[-0.03em] text-rs-text sm:text-[40px]">{CONFIG_HEAD.title}</h1>
        <p className="mt-2 text-sm leading-normal text-rs-text-soft">{CONFIG.resetExplained}</p>
      </div>
      {summary && (
        <div className="flex flex-wrap gap-2">
          <span className="rs-chip">{CONFIG_HEAD.usersCount(summary.total)}</span>
          {summary.needsReset > 0 && <span className="rs-chip rs-chip-orange">{CONFIG_HEAD.needsResetCount(summary.needsReset)}</span>}
        </div>
      )}
    </div>
  );
}

export function ConfigPanel() {
  const [users, setUsers] = useState<AppUser[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [resetId, setResetId] = useState<string | null>(null);
  const [resetSentTo, setResetSentTo] = useState<string | null>(null);
  const [resetError, setResetError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function reload() {
    listUsersForConfig()
      .then(setUsers)
      .catch((e) => setLoadError(e instanceof Error ? e.message : CONFIG.loadFailed));
  }

  useEffect(reload, []);

  // Esc closes the reset question, like Cancel.
  useEffect(() => {
    if (!resetId) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setResetId(null);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [resetId]);

  let body: ReactNode = null;
  if (loadError === "not_authenticated") body = <p className="text-sm text-rs-text-soft">{CONFIG.signInToSee}</p>;
  else if (loadError === "not_admin") body = <p className="text-sm text-rs-text-soft">{CONFIG.adminOnly}</p>;
  else if (loadError) body = <p className="text-sm font-semibold text-rs-t-red">{loadError}</p>;
  else if (!users) body = <p className="text-sm text-rs-text-soft">{CONFIG.loading}</p>;

  if (body) {
    return (
      <div className="flex flex-col gap-6">
        <Header users={null} />
        {body}
      </div>
    );
  }
  const list = users!;
  const resetUser = list.find((u) => u.id === resetId);

  return (
    <div className="flex flex-col gap-6">
      <Header users={list} />

      <section className="rs-panel" aria-labelledby="config-users">
        <div className="mb-4 flex items-center justify-between gap-2.5">
          <h2 id="config-users" className="rs-eyebrow">
            <span className="rs-dot" />
            {CONFIG.users}
          </h2>
        </div>
        {/* relative: the header's sr-only label is absolutely placed and must stay inside this scroll box. */}
        <div className="relative overflow-x-auto rounded-2xl border border-rs-line-soft bg-rs-inset">
          <table className="w-full min-w-[720px] border-collapse text-left text-[13px]">
            <thead>
              <tr>
                <th className={TH}>{CONFIG.nameEmail}</th>
                <th className={TH}>{CONFIG.role}</th>
                <th className={TH}>{CONFIG.github}</th>
                <th className={TH}>{CONFIG.password}</th>
                <th className={TH}>
                  <span className="sr-only">{CONFIG.resetPassword}</span>
                </th>
              </tr>
            </thead>
            <tbody className="[&>tr:last-child>td]:border-b-0">
              {list.map((u) => (
                <tr key={u.id}>
                  <td className={TD}>
                    <div className="flex items-center gap-3">
                      <span
                        aria-hidden="true"
                        className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full text-xs font-extrabold text-[#0b0c10]"
                        style={{ background: AVATAR_BG[avatarTone(u.role, u.id)] }}
                      >
                        {initialsOf(u.name, u.email)}
                      </span>
                      <div className="min-w-0">
                        <div className="font-bold text-rs-text">{u.name}</div>
                        <div className="text-xs text-rs-text-faint">{u.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className={TD}>
                    {u.role === "admin" ? (
                      <span className="rs-chip rs-chip-orange">{ROLE_LABEL.admin}</span>
                    ) : (
                      <select
                        aria-label={`${CONFIG.role}: ${u.name}`}
                        defaultValue={u.role}
                        disabled={isPending}
                        onChange={(e) => {
                          const role = e.target.value as "dev" | "scrum_master";
                          startTransition(async () => {
                            await updateUserRole(u.id, role);
                            reload();
                          });
                        }}
                        className={`${INPUT} w-[150px] border-rs-border font-semibold`}
                      >
                        <option value="dev">{ROLE_LABEL.dev}</option>
                        <option value="scrum_master">{ROLE_LABEL.scrum_master}</option>
                      </select>
                    )}
                  </td>
                  <td className={TD}>
                    <GithubLoginInput user={u} onSaved={reload} />
                  </td>
                  <td className={TD}>
                    {u.mustResetPassword ? (
                      <span className="rs-chip rs-chip-amber">{CONFIG.needsNewPassword}</span>
                    ) : (
                      <span className="rs-chip rs-chip-green">{CONFIG.passwordOk}</span>
                    )}
                  </td>
                  <td className={`${TD} text-right`}>
                    <button onClick={() => setResetId(u.id)} className="rs-btn rs-btn-sm whitespace-nowrap">
                      {CONFIG.resetPassword}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {resetError && (
        <p role="alert" className="text-[13px] font-semibold text-rs-t-red">
          {resetError}{" "}
          <button onClick={() => setResetError(null)} className="font-bold text-rs-brand-text underline-offset-2 hover:underline">
            {CONFIG.dismiss}
          </button>
        </p>
      )}

      {resetSentTo && (
        <p role="status" className="text-[13px] text-rs-text-soft">
          {CONFIG.resetSentBefore}
          <b className="text-rs-text">{resetSentTo}</b>.{" "}
          <button onClick={() => setResetSentTo(null)} className="font-bold text-rs-brand-text underline-offset-2 hover:underline">
            {CONFIG.dismiss}
          </button>
        </p>
      )}

      {resetId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(5,6,10,0.55)] p-4 backdrop-blur-sm">
          <div role="dialog" aria-modal="true" aria-labelledby="config-reset-title" className="rs-panel rs-panel-glow w-full max-w-[620px]">
            <h2 id="config-reset-title" className="rs-eyebrow">
              <span className="rs-dot" />
              {CONFIG.confirmReset}
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed text-rs-text">
              {CONFIG.resetQuestionBefore}
              <b>{resetUser?.name}</b>
              {CONFIG.resetQuestionAfter}
            </p>
            <div className="mt-[18px] flex flex-wrap gap-2.5">
              <button
                disabled={isPending}
                onClick={() => {
                  if (!resetUser) return;
                  startTransition(async () => {
                    const result = await resetUserPassword(resetUser.id);
                    setResetId(null);
                    setResetSentTo(result.ok ? result.email : null);
                    setResetError(result.ok ? null : result.error);
                    reload();
                  });
                }}
                className="rs-btn rs-btn-primary disabled:opacity-60"
              >
                {CONFIG.confirmReset}
              </button>
              {/* Focus lands on Cancel, so Enter never resets anyone by accident. */}
              <button autoFocus onClick={() => setResetId(null)} className="rs-btn">
                {ACTION.cancel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
