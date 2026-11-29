"use client";

import { useState } from "react";
import Link from "next/link";
import { AUTH_CARD, AUTH_ERROR, AUTH_FIELD, AUTH_HINT, AUTH_INPUT, AUTH_LABEL, AUTH_SUBMIT, AUTH_TITLE, AuthShell } from "@/components/AuthCard";
import { BrandMark } from "@/components/BrandMark";
import { Orb } from "@/components/Orb";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { AUTH, AUTH_HEAD } from "@/lib/text/account";
import { emailDomainHint, isAllowedEmail, isValidPassword, PASSWORD_HINT } from "@/lib/validation";

export default function CadastroPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!isAllowedEmail(email)) {
      setError(AUTH.allowedEmailOnly(emailDomainHint()));
      return;
    }
    if (!isValidPassword(password)) {
      setError(PASSWORD_HINT);
      return;
    }

    setLoading(true);
    const supabase = createClient();
    const { data, error: signUpError } = await supabase.auth.signUp({ email, password });
    setLoading(false);

    if (signUpError) {
      setError(signUpError.message === "User already registered" ? AUTH.alreadyRegistered : signUpError.message);
      return;
    }

    if (data.session) {
      router.push("/dashboard");
      router.refresh();
      return;
    }

    // Email confirmation is on for this project — no session until the user clicks the link.
    setNotice(AUTH.checkEmail);
  }

  return (
    <AuthShell>
      <div className={AUTH_CARD}>
        <BrandMark />

        {notice ? (
          <div data-signup-done className="flex flex-col items-center gap-4 py-2 text-center">
            <Orb level={100} tone="green" style={{ width: 96, height: 96 }}>
              <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#06281a" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            </Orb>
            <p className="rs-eyebrow justify-center">
              <span className="rs-dot rs-dot-green" />
              {AUTH_HEAD.newAccount}
            </p>
            <p role="status" className="text-[15px] leading-relaxed text-rs-text">
              {notice}
            </p>
          </div>
        ) : (
          <>
            <div>
              <p className="rs-eyebrow">
                <span className="rs-dot rs-dot-violet" />
                {AUTH_HEAD.newAccount}
              </p>
              <h1 className={AUTH_TITLE}>{AUTH.signUp}</h1>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-[18px]">
              <label className={AUTH_FIELD}>
                <span className={AUTH_LABEL}>{AUTH.email}</span>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={AUTH.emailPlaceholder(emailDomainHint())}
                  className={AUTH_INPUT}
                />
                <span className={AUTH_HINT}>{AUTH.onlyAllowedEmails(emailDomainHint())}</span>
              </label>
              <label className={AUTH_FIELD}>
                <span className={AUTH_LABEL}>{AUTH.password}</span>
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
                {loading ? AUTH.creatingAccount : AUTH.signUp}
              </button>
            </form>
          </>
        )}

        <p className="text-center text-[13px] text-rs-text-soft">
          {AUTH.haveAccount}{" "}
          <Link href="/login" className="font-bold text-rs-brand-text underline-offset-2 hover:underline">
            {AUTH.signIn}
          </Link>
        </p>
      </div>
    </AuthShell>
  );
}
