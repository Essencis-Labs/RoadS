"use client";

import { createContext, useContext, useState, useTransition, type ReactNode } from "react";
import { BarSync } from "@/components/SyncButton";
import { syncDashboard, type DashboardModel } from "@/lib/actions/dashboard";
import { SYNC_FAILED } from "@/lib/sync-message";
import { DASHBOARD } from "@/lib/text/dashboard";
import { useAutoSync } from "@/lib/use-auto-sync";
import { useLocalTime } from "@/lib/use-local-time";

type SyncContextValue = {
  model: DashboardModel;
  error: string | null;
  notice: string | null;
  isPending: boolean;
  canSync: boolean;
  sync: () => void;
  /** Takes the message under the Sync button away (BarSync calls it after SYNC_NOTICE_MS). */
  clearMessage: () => void;
};

const SyncContext = createContext<SyncContextValue | null>(null);

/** The Dashboard's model and its Sync, for every block of the page (src/components/DashboardView.tsx too). */
export function useSync() {
  const ctx = useContext(SyncContext);
  if (!ctx) throw new Error("useSync must be used inside DashboardSyncProvider");
  return ctx;
}

// Holds the whole Dashboard. "Sync" pulls GitHub Project #7 and re-reads the Roadmap, so every block below
// reflects the latest state. The Kanban is no longer here: it is on the Roadmap, under the weeks.
export function DashboardSyncProvider({
  initialModel,
  canSync,
  children,
}: {
  initialModel: DashboardModel;
  canSync: boolean;
  children: ReactNode;
}) {
  const [model, setModel] = useState(initialModel);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function clearMessage() {
    setError(null);
    setNotice(null);
  }

  function sync() {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      try {
        const result = await syncDashboard();
        setModel(result.model);
        setError(result.error);
        setNotice(result.notice);
      } catch (e) {
        setError(e instanceof Error ? e.message : SYNC_FAILED);
      }
    });
  }

  // The page keeps itself in step with GitHub (src/lib/auto-sync.ts), quietly: no spinner, a notice only when the
  // sync changed something, and an answer from the brake leaves the last error standing (nothing was fixed). Never
  // while the button's own sync is under way.
  useAutoSync(() => {
    if (isPending) return;
    syncDashboard({ auto: true })
      .then((result) => {
        setModel(result.model);
        if (result.cached) return;
        setError(result.error);
        setNotice(result.notice);
      })
      .catch((e) => console.error("auto sync failed", e));
  }, canSync);

  return (
    <SyncContext.Provider value={{ model, error, notice, isPending, canSync, sync, clearMessage }}>{children}</SyncContext.Provider>
  );
}

export function DashboardBranch() {
  const { model } = useSync();
  return <span className="font-mono">{model.branch}</span>;
}

// Sync sits in the bar, beside the theme toggle: the same BarSync as on the Roadmap.
export function NavSync() {
  const { isPending, error, notice, canSync, sync, clearMessage } = useSync();
  if (!canSync) return null;
  const shown = error ? { text: error, error: true } : notice ? { text: notice, error: false } : null;
  return <BarSync onSync={sync} isPending={isPending} notice={shown} onClear={clearMessage} />;
}

export function SyncPill() {
  const { model } = useSync();
  // Shown in the viewer's time zone, which only the browser knows: "—" holds the line until then.
  const syncedAt = useLocalTime(model.syncedAt);
  if (!model.syncedAt) return null;
  return <span className="text-[11px] text-rs-text-faint">{DASHBOARD.lastSync}: {syncedAt ?? "—"}</span>;
}
