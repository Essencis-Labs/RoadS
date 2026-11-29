import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { NavBar } from "@/components/NavBar";
import { ConfigPanel } from "@/components/ConfigPanel";
import { getViewerOrReset, isControlsMember } from "@/lib/get-viewer";

export const metadata: Metadata = { title: "RoadS — Config" };

// Admin-only. Everyone else is sent back to the Dashboard (the tab never shows for them anyway);
// the server actions ConfigPanel calls re-check admin on their own.
export default async function ConfigPage() {
  const viewer = await getViewerOrReset();
  if (!viewer) redirect("/login");
  if (viewer.role !== "admin") redirect("/dashboard");
  const showControls = await isControlsMember();

  return (
    <div className="min-h-screen">
      <NavBar active="config" role="admin" avatar={viewer.avatar} showConfig showControls={showControls} />

      {/* ConfigPanel draws the page's own header (eyebrow, title, count chips) with the table under it. */}
      <div className="p-4 sm:p-6 lg:p-10">
        <ConfigPanel />
      </div>
    </div>
  );
}
