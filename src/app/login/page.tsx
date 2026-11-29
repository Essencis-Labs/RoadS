"use client";

import { useState } from "react";
import Link from "next/link";
import { AUTH_CARD, AUTH_ERROR, AUTH_FIELD, AUTH_INPUT, AUTH_LABEL, AUTH_SUBMIT, AUTH_TITLE, AuthShell } from "@/components/AuthCard";
import { BrandMark } from "@/components/BrandMark";
import { Orb } from "@/components/Orb";
import { useRouter } from "next/navigation";
import { touchActivity } from "@/lib/idle-storage";
import { createClient } from "@/lib/supabase/client";
import { AUTH, AUTH_HEAD } from "@/lib/text/account";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const supabase = createClient();
    const { data, error: signInError } = await supabase.auth.signInWithPassword({ email, password });

    if (signInError || !data.user) {
      setError(AUTH.wrongCredentials);
      setLoading(false);
      return;
    }

    touchActivity();

    const { data: profile } = await supabase
      .from("profiles")
      .select("must_reset_password")
      .eq("id", data.user.id)
      .single();

    router.push(profile?.must_reset_password ? "/redefinir-senha" : "/dashboard");
    router.refresh();
  }

  return (
    <AuthShell>
      <div className={AUTH_CARD}>
        <div className="flex items-center justify-between gap-3">
          <BrandMark />
          <Orb level={60} tone="violet" size="xs" />
        </div>

        <div>
          <p className="rs-eyebrow">
            <span className="rs-dot" />
            {AUTH_HEAD.welcomeBack}
          </p>
          <h1 className={AUTH_TITLE}>{AUTH.signIn}</h1>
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
              className={AUTH_INPUT}
            />
          </label>
          <label className={AUTH_FIELD}>
            <span className={AUTH_LABEL}>{AUTH.password}</span>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={AUTH_INPUT}
            />
          </label>

          {error && (
            <p role="alert" className={AUTH_ERROR}>
              {error}
            </p>
          )}

          <button type="submit" disabled={loading} className={AUTH_SUBMIT}>
            {loading ? AUTH.signingIn : AUTH.signIn}
          </button>
        </form>

        <p className="text-center text-[13px] text-rs-text-soft">
          {AUTH.noAccount}{" "}
          <Link href="/cadastro" className="font-bold text-rs-brand-text underline-offset-2 hover:underline">
            {AUTH.signUp}
          </Link>
        </p>
      </div>
    </AuthShell>
  );
}
