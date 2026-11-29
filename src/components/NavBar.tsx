"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { BrandMark } from "@/components/BrandMark";
import { CommandBar } from "@/components/CommandBar";
import { SessionGuard } from "@/components/SessionGuard";
import { UserMenu } from "@/components/UserMenu";
import { navTabs, type Tab } from "@/lib/command-bar";
import { useTheme } from "@/lib/theme-provider";
import { AUTH, NAV } from "@/lib/text/account";
import type { Role } from "@/lib/types";
import { roleLabel } from "@/lib/viewer";

const ICON: Record<Tab, string> = {
  dashboard: "M3 12l9-8 9 8M5 10v10h5v-6h4v6h5V10",
  roadmap: "M4 6h10M4 12h16M4 18h7M17 4v4M14 16v4",
  controls: "M5 11V8a7 7 0 0114 0v3M4 11h16v10H4zM12 15v2",
  resumo: "M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6",
  config:
    "M12 15a3 3 0 100-6 3 3 0 000 6zM19 12l2-1-1-3-2 .5-1.5-1.5.5-2-3-1-1 2h-2l-1-2-3 1 .5 2L6 7.5 4 7 3 10l2 1v2l-2 1 1 3 2-.5L7.5 18 7 20l3 1 1-2h2l1 2 3-1-.5-2 1.5-1.5 2 .5 1-3-2-1z",
};

function TabIcon({ tab }: { tab: Tab }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
      <path d={ICON[tab]} />
    </svg>
  );
}

function SunMoonIcon({ theme }: { theme: "light" | "dark" }) {
  const d =
    theme === "dark"
      ? "M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z"
      : "M12 3v1M12 20v1M4.2 4.2l.7.7M18.4 18.4l.7.7M3 12h1M20 12h1M4.2 19.8l.7-.7M18.4 5.6l.7-.7M12 7a5 5 0 100 10 5 5 0 000-10z";
  return (
    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

// The shell every signed-in screen shares: a fixed side menu from md up (it turns into a bottom bar on phones), and a
// top bar over the page with the page's own action, the command bar, the theme switch and the user. Pages render it at
// the top of their own markup; globals.css moves the page column over (body:has([data-rs-shell])), so no page has to.
//
// Who sees which tab is src/lib/command-bar.ts's navTabs: showConfig is only ever true for admin, so the Config tab
// doesn't render for anyone else; the Report tab follows the role (admin and scrum master only). `role` is null for a
// visitor; what is shown is decided on the role itself, never on its on-screen label, so translating a label can't
// change who sees what. `actions` is a page's own button (the Roadmap's Sync), shown first in the top bar.
export function NavBar({
  active,
  role,
  avatar = null,
  showConfig = false,
  showControls = false,
  actions = null,
}: {
  active: Tab;
  role: Role | null;
  avatar?: string | null;
  showConfig?: boolean;
  showControls?: boolean;
  actions?: ReactNode;
}) {
  const { theme, toggle } = useTheme();
  const tabs = navTabs({ role, showConfig, showControls });

  return (
    <div data-rs-shell>
      <nav aria-label={NAV.mainNav} className="rs-side">
        <div className="rs-side-brand">
          <BrandMark />
        </div>
        <div className="rs-side-body">
          <p className="rs-eyebrow rs-side-eyebrow">{NAV.workspace}</p>
          <div className="rs-side-nav">
            {tabs.map((tab) => (
              <Link
                key={tab.id}
                href={tab.href}
                aria-current={active === tab.id ? "page" : undefined}
                className="rs-side-link"
              >
                <TabIcon tab={tab.id} />
                <span className="max-w-full truncate">{tab.label}</span>
              </Link>
            ))}
          </div>
        </div>
      </nav>

      <header className="rs-top px-4 py-3 sm:px-6 lg:px-10 md:min-h-[72px]">
        {/* The side menu (and the logo in it) is a bottom bar on phones, so the logo comes up here. */}
        <div className="md:hidden">
          <BrandMark />
        </div>
        <div className="ml-auto flex flex-wrap items-center justify-end gap-2.5 sm:gap-3.5">
          {actions}
          <CommandBar role={role} showConfig={showConfig} showControls={showControls} />
          <button type="button" onClick={toggle} aria-label={NAV.toggleTheme} className="rs-switch">
            <span className="rs-switch-knob">
              <SunMoonIcon theme={theme} />
            </span>
          </button>
          {role === null ? (
            <Link href="/login" className="rs-btn rs-btn-sm rs-btn-primary">
              {AUTH.signIn}
            </Link>
          ) : (
            <>
              <SessionGuard />
              <UserMenu roleLabel={roleLabel(role)} avatar={avatar} />
            </>
          )}
        </div>
      </header>
    </div>
  );
}
