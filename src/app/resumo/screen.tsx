import Link from "next/link";
import { NavBar } from "@/components/NavBar";
import { ProgressReportPreview } from "@/components/ProgressReportPreview";
import { formatStamp, reportPeriodLabel } from "@/lib/progress/report-view";
import { RESUMO } from "@/lib/text/resumo";
import type { Viewer } from "@/lib/viewer";
import { groupByWeek } from "@/lib/progress/week";
import { canReview, type ReportLoad, type SentSummary } from "./data";

function SentLink({ item, currentId }: { item: SentSummary; currentId: string | null }) {
  const current = item.id === currentId;
  return (
    <Link
      href={`/resumo/${item.id}`}
      aria-current={current ? "page" : undefined}
      className={`flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-0.5 rounded-xl px-3 py-2 text-[13px] hover:bg-rs-hover ${
        current ? "bg-rs-hover text-rs-t-orange" : "text-rs-text"
      }`}
    >
      <span className="font-bold">{reportPeriodLabel({ start: item.period_start, end: item.period_end }, "en")}</span>
      <span className="text-rs-text-faint">{RESUMO.sentOn(formatStamp(item.sent_at))}</span>
    </Link>
  );
}

// The sent reports in weeks (Monday to Sunday). Between the reports of a week, centred, the link to present
// the whole week at the scrum; a week with one report so far has it right under that report.
function SentList({ sent, currentId }: { sent: { list: SentSummary[]; failed: boolean }; currentId: string | null }) {
  if (sent.failed) {
    return (
      <p role="status" className="rs-panel text-[13px] text-rs-text-soft">
        {RESUMO.sentListFailed}
      </p>
    );
  }
  if (sent.list.length === 0) return null;
  return (
    <section aria-labelledby="resumo-enviados" className="rs-panel flex flex-col">
      <h2 id="resumo-enviados" className="rs-eyebrow mb-2">
        <span className="rs-dot rs-dot-green" />
        {RESUMO.sentHeading}
      </h2>
      {groupByWeek(sent.list).map((week) => {
        const middle = Math.ceil(week.items.length / 2);
        const present = (
          <li key="present" className="flex justify-center py-1.5">
            <Link
              href={`/resumo/semana/${week.start}`}
              data-present-week={week.start}
              className="rs-btn rs-btn-sm min-h-11 border-[rgba(241,114,35,0.5)] bg-[rgba(241,114,35,0.1)] text-rs-t-orange hover:bg-[rgba(241,114,35,0.18)] sm:min-h-8"
            >
              <span aria-hidden="true">▶</span>
              {RESUMO.presentWeek}
            </Link>
          </li>
        );
        const items = week.items.map((item) => (
          <li key={item.id}>
            <SentLink item={item} currentId={currentId} />
          </li>
        ));
        return (
          <div key={week.start} data-week-group={week.start} className="flex flex-col gap-1.5 border-t border-rs-line-soft py-3.5 first-of-type:border-t-0">
            <h3 className="rs-eyebrow px-3">{week.label}</h3>
            <ul className="flex flex-col">{[...items.slice(0, middle), present, ...items.slice(middle)]}</ul>
          </div>
        );
      })}
    </section>
  );
}

// The page of the Resumo tab, shared by /resumo (the current report) and /resumo/[id] (one report).
// The viewer was already checked by the page: this only draws. An admin gets the review screen; a scrum
// master gets the e-mail of a report that was already sent, to read and nothing else.
export function ResumoScreen({
  viewer,
  load,
  sent,
  isCurrentView,
  showControls = false,
}: {
  viewer: Viewer;
  load: ReportLoad;
  sent: { list: SentSummary[]; failed: boolean };
  /** True on /resumo: when the report on show was already sent, say that no newer draft exists. */
  isCurrentView: boolean;
  showControls?: boolean;
}) {
  const { failed } = load;
  const reviewer = canReview(viewer.role);
  // The queries already leave drafts out for a scrum master; this keeps the screen right even if that ever slipped.
  const row = reviewer || load.row?.status === "sent" ? load.row : null;

  return (
    <div className="min-h-screen">
      <NavBar active="resumo" role={viewer.role} avatar={viewer.avatar} showConfig={viewer.role === "admin"} showControls={showControls} />

      <div className="mx-auto flex w-full max-w-[1480px] flex-col gap-4 p-4 sm:gap-5 sm:p-6 lg:p-10">
        <div className="flex flex-col gap-1.5">
          <p className="rs-eyebrow">{RESUMO.eyebrow}</p>
          <h1 className="text-[30px] font-bold leading-tight tracking-[-0.03em] text-rs-text sm:text-[40px]">{RESUMO.heading}</h1>
          <p className="max-w-3xl text-sm text-rs-text-soft">{reviewer ? RESUMO.intro : RESUMO.introReadOnly}</p>
        </div>

        {failed ? (
          <p role="alert" className="rs-panel flex items-center gap-3 border-[rgba(255,122,122,0.4)] text-sm text-rs-text">
            <span className="rs-dot rs-dot-red" />
            {RESUMO.loadFailed}
          </p>
        ) : !row ? (
          <p data-report-empty className="rs-panel py-10 text-center text-sm text-rs-text-soft">
            {reviewer ? RESUMO.emptyDraft : RESUMO.emptySent}
          </p>
        ) : (
          <>
            {reviewer && isCurrentView && row.status === "sent" && (
              <p className="rs-tile flex items-center gap-3 border-[rgba(241,114,35,0.38)] bg-[rgba(241,114,35,0.08)] px-4 py-3 text-[13px] text-rs-text">
                <span className="rs-dot" />
                {RESUMO.latestSent}
              </p>
            )}
            {/* The key restarts the editor from fresh server data whenever the report moves on (a new push, or after sending). */}
            <ProgressReportPreview key={`${row.id}:${row.rev}`} row={row} canReview={reviewer} />
          </>
        )}

        <SentList sent={sent} currentId={row?.id ?? null} />
      </div>
    </div>
  );
}
