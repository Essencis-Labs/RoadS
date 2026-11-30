import "server-only";
import type { ProgressReportRow } from "@/lib/progress-report";
import { resolveContent } from "@/lib/progress/resolve";
import { loadUsageWeek, sentRef, type SentRow, type UsageWeek, type UsageWeekPorts } from "@/lib/progress/usage-week";
import { createClient } from "@/lib/supabase/server";

// "Uso de IA na semana" on the Dashboard: the SENT reports, read with the viewer's own client so Row Level
// Security decides (admin and scrum master read sent reports; anyone else reads nothing, and the section is
// simply not there). Only sent ones are asked for, whatever the role: a draft never shows here.

const PRODUCT = "GeoCloud";

function failed(what: string, error: { code?: string } | null): boolean {
  if (!error) return false;
  // The code is enough to diagnose; the message could echo row contents.
  console.error(`dashboard usage ${what} failed`, error.code ?? "unknown");
  return true;
}

async function ports(): Promise<UsageWeekPorts> {
  const supabase = await createClient();
  return {
    listSent: async () => {
      const { data, error } = await supabase
        .from("progress_reports")
        // Two short json paths stand for "the report has fronts": the whole usage is far heavier than the list needs.
        .select("id, period_start, period_end, first_machine:content->usage->fronts->machines->0->>name, first_platform:content->usage->fronts->platforms->0->>name")
        .eq("produto", PRODUCT)
        .eq("status", "sent")
        .order("period_start", { ascending: false })
        .limit(60);
      if (failed("list", error)) return null;
      return ((data ?? []) as unknown as SentRow[]).map(sentRef);
    },
    readSent: async (id) => {
      const { data, error } = await supabase
        .from("progress_reports")
        .select("produto, period_start, period_end, content, overrides")
        .eq("id", id)
        .eq("status", "sent")
        .maybeSingle();
      if (failed("read", error) || !data) return null;
      const row = data as unknown as Pick<ProgressReportRow, "produto" | "period_start" | "period_end" | "content" | "overrides">;
      // The same content the e-mail was built from: what was pushed with the user's edits on top.
      return { produto: row.produto, period_start: row.period_start, period_end: row.period_end, content: resolveContent(row) };
    },
  };
}

/** The week the `?uso=<report id>` of the address asks for, else the last one sent; null when the viewer may read none. */
export async function getUsageWeek(requested: string | string[] | undefined): Promise<UsageWeek | null> {
  try {
    return await loadUsageWeek(await ports(), requested);
  } catch (error) {
    // A malformed old report must never take the Dashboard down with it.
    console.error("dashboard usage section failed", error instanceof Error ? error.name : "unknown");
    return null;
  }
}
