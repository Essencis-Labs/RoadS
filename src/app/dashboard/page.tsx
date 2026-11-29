import { NavBar } from "@/components/NavBar";
import { UsageWeek } from "@/components/UsageWeek";
import { DashboardBranch, DashboardSyncProvider, NavSync, SyncPill } from "@/components/DashboardSync";
import { DashboardView } from "@/components/DashboardView";
import { getDashboard } from "@/lib/actions/dashboard";
import { dashboardTabs, initialTab } from "@/lib/dashboard-view";
import { getViewerOrReset, isControlsMember } from "@/lib/get-viewer";
import { dashboardData } from "@/lib/mock-data";
import { DASHBOARD } from "@/lib/text/dashboard";
import type { Metadata } from "next";
import { getUsageWeek } from "./usage-data";

export const metadata: Metadata = { title: "RoadS — Dashboard" };

// Its server actions sync the board. A sync may run this long (SYNC_MAX_DURATION_S in src/lib/sync-cooldown.ts; Next reads only a literal here).
export const maxDuration = 300;

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ uso?: string | string[]; tab?: string | string[] }>;
}) {
  const viewer = await getViewerOrReset();
  const isAdmin = viewer?.role === "admin";
  const params = await searchParams;

  // Everything comes from the Roadmap + the last GitHub sync; the mock columns (only the KPIs read them) fill in
  // before the very first sync ever ran.
  // "Uso de IA na semana": the usage of a SENT report (the last one, or the one ?uso= asks for), read under the
  // viewer's own session; null (nothing they may read) leaves its tab out.
  const [model, showControls, usageWeek] = await Promise.all([
    getDashboard(dashboardData.columns),
    isControlsMember(),
    viewer ? getUsageWeek(params.uso) : null,
  ]);

  const tabs = dashboardTabs(usageWeek != null);
  // The week's presentation opens for admin and scrum master only (requireReportViewer in src/app/resumo/data.ts),
  // and only for a week with a sent report: the one Uso de IA shows.
  const canPresent = viewer?.role === "admin" || viewer?.role === "scrum_master";
  const presentHref = canPresent && usageWeek ? `/resumo/semana/${usageWeek.weekStart}` : null;

  return (
    <DashboardSyncProvider initialModel={model} canSync={viewer?.role != null}>
    <div className="min-h-screen">
      <NavBar active="dashboard" role={viewer?.role ?? null} avatar={viewer?.avatar ?? null} showConfig={isAdmin} showControls={showControls} actions={<NavSync />} />

      <div className="flex flex-col gap-4 p-4 sm:p-6 lg:p-10">
          <div className="mb-2 flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-col gap-1.5">
              <h1 className="text-2xl font-extrabold tracking-tight text-rs-text sm:text-3xl">{DASHBOARD.title}</h1>
              <p className="text-[15px] text-rs-text-soft">
                GeoCloud · <DashboardBranch />
              </p>
            </div>
            <SyncPill />
          </div>

          <DashboardView
            tabs={tabs}
            initialTab={initialTab(params, tabs)}
            uso={usageWeek && <UsageWeek week={usageWeek} />}
            presentHref={presentHref}
          />

        <div className="mt-6 py-3 text-center text-xs text-rs-text-faint">
          {DASHBOARD.footer}
        </div>
      </div>
    </div>
    </DashboardSyncProvider>
  );
}
