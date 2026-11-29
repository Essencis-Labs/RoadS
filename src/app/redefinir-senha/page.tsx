"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AUTH_CARD, AUTH_ERROR, AUTH_FIELD, AUTH_HINT, AUTH_INPUT, AUTH_LABEL, AUTH_SUBMIT, AuthShell } from "@/components/AuthCard";
import { BrandMark } from "@/components/BrandMark";
import { Orb } from "@/components/Orb";
import { SessionGuard } from "@/components/SessionGuard";
import { completePasswordReset } from "@/lib/actions/account";
import { createClient } from "@/lib/supabase/client";
import { ACTION } from "@/lib/text/common";
import { AUTH, AUTH_HEAD, RESET } from "@/lib/text/account";
import { useLogout } from "@/lib/use-logout";
import { isValidPassword, PASSWORD_HINT } from "@/lib/validation";

const LINK_ERROR = RESET.linkExpired;

export default function RedefinirSenhaPage() {
  const router = useRouter();
  const logout = useLogout();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  // Settles once a recovery link's tokens (when the page was opened from one) have become a session.
  const linkSession = useRef<Promise<boolean>>(Promise.resolve(true));

  // A recovery link carries its tokens in the URL fragment, so it works in whichever browser the person
  // opens it. Turn them into a session, then take them out of the address bar and the history.
  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1));
    const accessToken = params.get("access_token");
    const refreshToken = params.get("refresh_token");
    if (!accessToken || !refreshToken) return;
    linkSession.current = createClient()
      .auth.setSession({ access_token: accessToken, refresh_token: refreshToken })
      .then(({ error: sessionError }) => {
        window.history.replaceState(null, "", window.location.pathname);
        if (sessionError) setError(LINK_ERROR);
        return !sessionError;
      });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!isValidPassword(password)) {
      setError(PASSWORD_HINT);
      return;
    }

    setLoading(true);
    if (!(await linkSession.current)) {
      setError(LINK_ERROR);
      setLoading(false);
      return;
    }

    // The server checks the password again, sets it and clears the "must reset" flag; this page can't.
    const result = await completePasswordReset(password);
    if (!result.ok) {
      setError(result.error);
      setLoading(false);
      return;
    }

    router.push("/dashboard");
    router.refresh();
  }

  return (
    <AuthShell>
      <SessionGuard />
      <div className={AUTH_CARD}>
        <BrandMark />

        <div className="flex items-center gap-3.5">
          <Orb level={40} size="sm" style={{ width: 64, height: 64 }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="text-rs-text" aria-hidden="true">
              <path d="M7 11V8a5 5 0 0110 0v3M6 11h12v9H6z" />
            </svg>
          </Orb>
          <div className="min-w-0">
            <p className="rs-eyebrow">
              <span className="rs-dot" />
              {AUTH_HEAD.security}
            </p>
            <h1 className="mt-2 text-2xl font-bold leading-tight tracking-[-0.02em] text-rs-text">{AUTH_HEAD.newPasswordTitle}</h1>
          </div>
        </div>

        <p className="text-sm leading-relaxed text-rs-text-soft">{RESET.intro}</p>

        <form onSubmit={handleSubmit} className="flex flex-col gap-[18px]">
          <label className={AUTH_FIELD}>
            <span className={AUTH_LABEL}>{AUTH.newPassword}</span>
            <input
              type="password"
              required
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={AUTH_INPUT}
            />
            <span className={AUTH_HINT}>{PASSWORD_HINT}</span>
          </label>

          {error && (
            <p role="alert" className={AUTH_ERROR}>
              {error}
            </p>
          )}

          <button type="submit" disabled={loading} className={AUTH_SUBMIT}>
            {loading ? ACTION.saving : RESET.saveAndContinue}
          </button>
        </form>

        <button type="button" onClick={logout} className="mx-auto min-h-11 px-3 text-center text-[13px] font-bold text-rs-brand-text underline-offset-2 hover:underline">
          {AUTH.signOut}
        </button>
      </div>
    </AuthShell>
  );
}
