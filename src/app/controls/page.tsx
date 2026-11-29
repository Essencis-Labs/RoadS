import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { NavBar } from "@/components/NavBar";
import { ControlS } from "@/components/ControlS";
import { vaultKey } from "@/lib/controls/vault";
import { getViewerOrReset, isControlsMember } from "@/lib/get-viewer";
import { CONTROLS } from "@/lib/text/controls";

export const metadata: Metadata = { title: CONTROLS.pageTitle };

// ControlS is limited to its two members (the e-mail allowlist, same boundary RLS enforces). Anyone else —
// signed in or not — is sent back to the Dashboard; the tab never shows for them anyway, and every server
// action re-checks membership on its own.
export default async function ControlsPage() {
  const viewer = await getViewerOrReset();
  if (!viewer) redirect("/login");
  const member = await isControlsMember();
  if (!member) redirect("/dashboard");

  return (
    <div className="min-h-screen">
      <NavBar active="controls" role={viewer.role} avatar={viewer.avatar} showConfig={viewer.role === "admin"} showControls />

      {/* ControlS draws the page's own header (eyebrow, title, Add subscription) over its panels. */}
      <div className="p-4 sm:p-6 lg:p-10">
        <ControlS initialVaultReady={vaultKey() !== null} />
      </div>
    </div>
  );
}
