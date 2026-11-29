import type { ReactNode } from "react";

// The account pages (login, sign-up, new password): a centered glass card on the page's glow, with an extra soft
// orange light behind the card. The classes below are the pieces each form repeats.
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-screen place-items-center bg-[radial-gradient(520px_360px_at_50%_28%,rgba(241,114,35,0.16),transparent_70%)] px-4 py-10">
      {children}
    </div>
  );
}

export const AUTH_CARD = "rs-panel flex w-full max-w-[400px] flex-col gap-[18px] rounded-3xl p-6 sm:p-8";
export const AUTH_TITLE = "mt-2.5 text-[28px] font-bold leading-tight tracking-[-0.02em] text-rs-text";
export const AUTH_FIELD = "flex flex-col gap-[7px]";
export const AUTH_LABEL = "text-xs font-semibold text-rs-text-soft";
export const AUTH_INPUT =
  "min-h-11 w-full rounded-xl border border-rs-border bg-rs-inset px-3.5 text-sm text-rs-text placeholder:text-rs-text-faint focus-visible:border-rs-brand";
export const AUTH_HINT = "text-xs text-rs-text-faint";
export const AUTH_ERROR = "text-[13px] font-semibold text-rs-t-red";
export const AUTH_SUBMIT = "rs-btn rs-btn-primary min-h-[46px] w-full disabled:opacity-60";
