"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import type { EntryStatus, ProgressContent, ProgressEntry } from "@/lib/progress-report";
import type { Card, HoursTable } from "@/lib/progress/usage-week";
import { FrontCard, HoursPerDay } from "@/components/UsageWeek";
import { amountLabel, openTitles, partsLabel, sprintChips } from "@/lib/progress/report-view";
import { placeShots, visibleOf } from "@/lib/progress/shot-place";
import { barShare, stepNumber, STATUS_TONE, weekSections, type Tone } from "@/lib/progress/week-slides";
import { ACTION } from "@/lib/text/common";
import { STATUS, WEEK } from "@/lib/text/resumo";
import { Orb } from "./Orb";

// The week of the Resumo, to present at the Monday scrum: the e-mail's content in the e-mail's order, as large
// as the screen allows. Nothing to check, edit, copy or send here. A fixed index jumps between the sections,
// "Full screen" hides the browser around it, and a print opens on its own over everything (Esc, the close button
// or a click closes it, and the focus goes back to the print). A print that has its before (the same screen
// before the change) carries a closed "antes" toggle above it that shows the before over the print, which
// stays open. The usage picture's title and alt text come from the server, so the browser gets no drawing code.
// On a phone (under 760px) each section fills the screen and the page snaps to it, one per swipe; the index is
// left out there (the sections are a swipe apart).

type Zoom = { src: string; caption: string; from: HTMLElement | null } | null;

// Whether the page is in full screen, and whether it can be (an iPhone, for one, cannot: the button is then
// left out). Read from the browser; the server's answer is "no" to both.
const onFullScreenChange = (notify: () => void) => {
  document.addEventListener("fullscreenchange", notify);
  return () => document.removeEventListener("fullscreenchange", notify);
};
const never = () => () => {};

const PHONE_SLIDE = "max-[760px]:min-h-svh max-[760px]:snap-start max-[760px]:justify-center max-[760px]:pt-10 max-[760px]:pb-10";
const SECTION = `mx-auto flex w-full max-w-[1180px] scroll-mt-24 flex-col gap-6 px-4 pt-16 sm:px-8 sm:pt-[72px] ${PHONE_SLIDE}`;
const H2 = "rs-eyebrow text-sm tracking-[0.2em] sm:text-base";
const PANEL = "rs-panel rounded-3xl p-5 sm:p-7";
const DOT: Record<Tone, string> = { green: "rs-dot rs-dot-green", blue: "rs-dot rs-dot-blue", orange: "rs-dot", red: "rs-dot rs-dot-red", neutral: "rs-dot rs-dot-violet" };
// The colored stripe on the left of a delivery's panel: an inset shadow, so the panel keeps its border and its drop shadow.
const ACCENT: Record<Tone, string> = {
  green: "shadow-[inset_4px_0_0_var(--rs-green),var(--rs-shadow)]",
  blue: "shadow-[inset_4px_0_0_var(--rs-blue),var(--rs-shadow)]",
  orange: "shadow-[inset_4px_0_0_var(--rs-amber),var(--rs-shadow)]",
  red: "shadow-[inset_4px_0_0_var(--rs-red),var(--rs-shadow)]",
  neutral: "shadow-[inset_4px_0_0_var(--rs-border),var(--rs-shadow)]",
};
const CHIP: Record<Tone, string> = { green: "rs-chip-green", blue: "rs-chip-blue", orange: "rs-chip-orange", red: "rs-chip-red", neutral: "" };
const SECTION_TONE: Record<string, Tone> = { sprint: "orange", dificuldades: "red", proximos: "neutral", uso: "orange" };
const toneOf = (id: string): Tone => (id in STATUS_TONE ? STATUS_TONE[id as EntryStatus] : (SECTION_TONE[id] ?? "orange"));

function Heading({ id, children }: { id: string; children: string }) {
  return (
    <h2 className={H2}>
      <span className={DOT[toneOf(id)]} />
      {children}
    </h2>
  );
}

function Print({ src, before, caption, product, onOpen }: { src: string; before: string | null; caption: string; product: string; onOpen: (z: Zoom) => void }) {
  const [showBefore, setShowBefore] = useState(false);
  const beforeId = useId();
  // The print is [data-print]; its before, [data-print-before].
  const image = (url: string, label: string, alt: string, marker: object) => (
    <button
      type="button"
      {...marker}
      onClick={(e) => onOpen({ src: url, caption: label, from: e.currentTarget })}
      className="block w-full cursor-zoom-in overflow-hidden rounded-2xl border border-rs-border bg-white shadow-rs"
      aria-label={WEEK.enlarge(label)}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- the image route answers by token; nothing to optimise */}
      <img src={url} alt={alt} className="block h-auto w-full" />
    </button>
  );
  return (
    <figure className="flex min-w-0 flex-col gap-2.5">
      {before && (
        <>
          <button type="button" data-before-toggle aria-expanded={showBefore} aria-controls={beforeId} onClick={() => setShowBefore((v) => !v)} className="rs-btn rs-btn-sm self-start">
            <span aria-hidden="true">{showBefore ? "▾" : "▸"}</span> {WEEK.before}
          </button>
          <div id={beforeId} hidden={!showBefore}>
            {showBefore && image(before, WEEK.beforeOf(caption), WEEK.beforeOf(caption || WEEK.screenOf(product)), { "data-print-before": "" })}
          </div>
        </>
      )}
      {image(src, caption, caption || WEEK.screenOf(product), { "data-print": "" })}
      {caption && <figcaption className="text-base text-rs-text-soft sm:text-lg">{caption}</figcaption>}
    </figure>
  );
}

export function WeekPresentation({
  produto,
  content,
  shotUrls,
  beforeUrls,
  visual,
  periodLabel,
  fronts = null,
}: {
  produto: string;
  content: ProgressContent;
  shotUrls: string[];
  beforeUrls: (string | undefined)[];
  visual: { url: string; title: string; alt: string };
  periodLabel: string;
  /** Each front's card and the per-day table, as the Dashboard's Uso de IA tab draws them; null with no fronts. */
  fronts?: { cards: Card[]; hours: HoursTable | null } | null;
}) {
  const [zoom, setZoom] = useState<Zoom>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const canFullScreen = useSyncExternalStore(never, () => Boolean(document.fullscreenEnabled), () => false);
  const isFullScreen = useSyncExternalStore(onFullScreenChange, () => Boolean(document.fullscreenElement), () => false);

  const closeZoom = () => {
    const from = zoom?.from;
    setZoom(null);
    from?.focus();
  };

  useEffect(() => {
    if (!zoom) return;
    closeButton.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeZoom();
      if (e.key === "Tab") {
        e.preventDefault(); // the close button is the only thing to reach while the print is open
        closeButton.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // closeZoom only reads `zoom`, which is the dependency
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom]);

  const visible = visibleOf(content);
  const by = (s: EntryStatus) => visible.filter((e) => e.status === s);
  // The week brings the prints of every report it is made of: no cap of one e-mail here.
  const { shotsOf, general } = placeShots(content, shotUrls, (u) => (u ? u : null), Infinity, beforeUrls);
  const done = by("concluido").length;
  const upcoming = by("proximo");
  // A week with a sprint block says its chips in words (and has no "In validation" one); an older one keeps its own.
  const chips = sprintChips(content);
  const covers = (content.sprint?.epics ?? []).filter((c) => c.parts.remaining > 0);
  const headerChips: { id: EntryStatus; label: string }[] = chips
    ? [
        { id: "concluido", label: `${STATUS.concluido}: ${amountLabel(chips.delivered.parts, chips.delivered.issues, "en")}` },
        { id: "em_andamento", label: `${STATUS.em_andamento}: ${amountLabel(chips.going.parts, chips.going.issues, "en")}` },
        ...(chips.blocked > 0 ? [{ id: "bloqueado" as const, label: `${STATUS.bloqueado}: ${chips.blocked}` }] : []),
      ]
    : (["concluido", "em_validacao", "em_andamento", "bloqueado"] as const)
        .filter((s) => s !== "bloqueado" || by("bloqueado").length > 0)
        .map((s) => ({ id: s, label: `${STATUS[s]}: ${by(s).length}` }));

  const sections = weekSections(content);

  const entryBlock = (e: ProgressEntry) => {
    const prints = shotsOf(e.issue).filter(({ src }) => src);
    const parts = partsLabel(e.subIssues, "en");
    return (
      <article key={e.id} data-entry={e.issue} className={`${PANEL} ${ACCENT[STATUS_TONE[e.status]]}`}>
        <div className={prints.length > 0 ? "grid items-center gap-7 [grid-template-columns:repeat(auto-fit,minmax(min(100%,380px),1fr))]" : "flex flex-col"}>
          <div className="flex min-w-0 flex-col gap-3">
            <h3 className="text-2xl font-bold leading-tight tracking-[-0.03em] text-rs-text sm:text-[32px]">{e.title}</h3>
            {e.summary && <p className="text-[15px] leading-relaxed text-rs-text-soft sm:text-lg">{e.summary}</p>}
            {parts && (
              <p data-parts className="font-mono text-[13px] font-semibold text-rs-text-faint sm:text-sm">
                {parts}
              </p>
            )}
          </div>
          {prints.length > 0 && (
            <div className="flex min-w-0 flex-col gap-5">
              {prints.map(({ shot, src, before }) => (
                <Print key={shot.id} src={src as string} before={before} caption={shot.caption} product={produto} onOpen={setZoom} />
              ))}
            </div>
          )}
        </div>
      </article>
    );
  };

  const fullScreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.().catch(() => {});
  };

  return (
    <div data-week className="min-h-screen text-rs-text max-[760px]:h-svh max-[760px]:snap-y max-[760px]:snap-mandatory max-[760px]:overflow-y-auto">
      {/* The top bar and the cover: one screen on a phone; on a wider screen the box steps aside so the bar stays on top. */}
      <div className="contents max-[760px]:flex max-[760px]:min-h-svh max-[760px]:snap-start max-[760px]:flex-col">
        <nav
          aria-label={WEEK.sections}
          className="sticky top-0 z-10 flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-rs-line-soft bg-[var(--rs-side-bg)] px-4 py-3 backdrop-blur-md sm:px-8 max-[760px]:static"
        >
          <Link href="/resumo" className="rs-btn rs-btn-sm">
            {WEEK.back}
          </Link>
          <div className="flex flex-1 flex-wrap justify-center gap-1 max-[760px]:hidden">
            {sections.map((s) => (
              <a key={s.id} href={`#${s.id}`} className="rounded-[10px] px-3 py-2 text-[13px] font-semibold text-rs-text-soft hover:bg-rs-hover hover:text-rs-text">
                {s.label}
              </a>
            ))}
          </div>
          {canFullScreen && (
            <button type="button" onClick={fullScreen} aria-pressed={isFullScreen} className="rs-btn rs-btn-sm ml-auto">
              {isFullScreen ? WEEK.exitFullScreen : WEEK.fullScreen}
            </button>
          )}
        </nav>

        <header className="mx-auto flex w-full max-w-[1180px] flex-col items-center px-4 pb-6 pt-20 text-center sm:px-8 sm:pt-24 max-[760px]:flex-1 max-[760px]:justify-center max-[760px]:py-10">
          <p className="rs-eyebrow justify-center">
            <span className="rs-dot" />
            {WEEK.period(periodLabel)}
          </p>
          <h1 className="mt-5 text-[clamp(40px,6vw,76px)] font-bold leading-[1.02] tracking-[-0.04em] text-rs-text">{WEEK.heading(produto)}</h1>
          <div aria-hidden="true" className="mt-6 flex justify-center gap-1.5">
            {[{ id: "cover" }, ...sections].map((s, i) => (
              <span key={s.id} className={`block h-[7px] rounded-full ${i === 0 ? "w-[26px] bg-[linear-gradient(90deg,#c58cff,#f17223)]" : "w-[7px] bg-rs-track"}`} />
            ))}
          </div>
          <p data-week-headline className="mt-7 max-w-[760px] text-lg leading-relaxed text-rs-text-soft sm:text-xl">
            {content.headline}
          </p>
          <ul className="mt-9 flex flex-wrap justify-center gap-3.5">
            {headerChips.map((c) => (
              <li key={c.id} data-chip={c.id} className={`rs-chip ${CHIP[STATUS_TONE[c.id]]} whitespace-normal px-5 py-3.5 text-lg sm:text-xl`}>
                {c.label}
              </li>
            ))}
          </ul>
          <p className="mt-8 hidden font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-rs-text-faint max-[760px]:block">{WEEK.swipeHint}</p>
        </header>
      </div>

      <main className="flex flex-col pb-24">
        {(["concluido", "em_validacao", "em_andamento"] as const).map((s) =>
          by(s).length > 0 ? (
            <section key={s} id={s} className={SECTION}>
              <Heading id={s}>{STATUS[s]}</Heading>
              <div className="flex flex-col gap-5">{by(s).map(entryBlock)}</div>
            </section>
          ) : null
        )}

        {covers.length > 0 && (
          <section id="sprint" className={SECTION}>
            <Heading id="sprint">{WEEK.sprint}</Heading>
            <div className="grid gap-5 md:grid-cols-2">
              {covers.map((c) => (
                <article key={c.issue} data-cover={c.issue} className={`${PANEL} flex flex-col gap-3.5 ${ACCENT.orange}`}>
                  <h3 className="text-xl font-bold leading-tight tracking-[-0.02em] text-rs-text sm:text-[26px]">{c.title}</h3>
                  {c.summary && <p className="text-[15px] leading-relaxed text-rs-text-soft sm:text-lg">{c.summary}</p>}
                  <p className="text-sm font-semibold text-rs-text-soft">{WEEK.coverParts(c.parts.done, c.parts.total)}</p>
                  <div className="rs-bar" aria-hidden="true">
                    <i style={{ width: `${barShare(c.parts.done, c.parts.total)}%` }} />
                  </div>
                  {openTitles(c.open, 8, "en") && (
                    <p className="text-[15px] text-rs-text-soft">
                      {WEEK.left} {openTitles(c.open, 8, "en")}
                    </p>
                  )}
                </article>
              ))}
            </div>
          </section>
        )}

        <section id="dificuldades" className={SECTION}>
          <Heading id="dificuldades">{WEEK.difficultiesHeading}</Heading>
          {by("bloqueado").length === 0 && content.difficulties.length === 0 && (
            <div className={`${PANEL} py-10 text-center`}>
              <p className="text-xl font-bold text-rs-text sm:text-[22px]">{WEEK.noBlockers}</p>
            </div>
          )}
          {by("bloqueado").length > 0 && <div className="flex flex-col gap-5">{by("bloqueado").map(entryBlock)}</div>}
          {content.difficulties.map((d, i) => (
            <div key={d.id ?? i} className={`${PANEL} ${ACCENT.red} flex flex-col gap-2 text-lg text-rs-text sm:text-xl`}>
              <p>{d.text}</p>
              {d.needs && (
                <p className="text-base text-rs-text-soft sm:text-lg">
                  <b className="text-rs-text">{WEEK.needs}</b> {d.needs}
                </p>
              )}
            </div>
          ))}
        </section>

        {(upcoming.length > 0 || content.nextSteps.length > 0) && (
          <section id="proximos" className={SECTION}>
            <Heading id="proximos">{WEEK.nextSteps}</Heading>
            <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {[
                ...upcoming.map((e) => ({ key: e.id, title: e.title, rest: e.summary })),
                ...content.nextSteps.map((n, i) => ({ key: n.id ?? `n${i}`, title: n.text, rest: "" })),
              ].map((step, i) => (
                <li key={step.key} className={`${PANEL} flex flex-col gap-2.5`}>
                  <span aria-hidden="true" className="font-mono text-xs font-semibold text-rs-text-faint">
                    {stepNumber(i)}
                  </span>
                  <p className="text-lg font-bold leading-snug text-rs-text sm:text-xl">{step.title}</p>
                  {step.rest && <p className="text-[15px] text-rs-text-soft">{step.rest}</p>}
                </li>
              ))}
            </ol>
          </section>
        )}

        {content.internal.count > 0 && content.internal.text && (
          <p className="mx-auto w-full max-w-[1180px] px-4 pt-10 text-base text-rs-text-soft sm:px-8 sm:text-lg">{content.internal.text}</p>
        )}

        {general.some((g) => g.src) && (
          <section className={SECTION} aria-label={WEEK.otherShots}>
            <div className="grid gap-6 md:grid-cols-2">
              {general.map(({ shot, src, before }) => (src ? <Print key={shot.id} src={src} before={before} caption={shot.caption} product={produto} onOpen={setZoom} /> : null))}
            </div>
          </section>
        )}

        <section id="uso" className={SECTION}>
          <Heading id="uso">{visual.title}</Heading>
          <div className={`${PANEL} p-3 sm:p-4`}>
            {/* eslint-disable-next-line @next/next/no-img-element -- drawn on demand by the week's own route */}
            <img src={visual.url} alt={visual.alt} className="block h-auto w-full rounded-2xl" />
          </div>
          {fronts && fronts.cards.length > 0 && (
            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,300px),1fr))] gap-4">
              {fronts.cards.map((c, i) => (
                <FrontCard key={c.title} card={c} index={i} />
              ))}
            </div>
          )}
          {fronts?.hours && <HoursPerDay table={fronts.hours} />}
          <dl className="grid grid-cols-3 gap-3 sm:gap-5">
            {[
              // With fronts, the numbers are the computers' sums, the same the picture above shows.
              { value: content.usage.fronts ? content.usage.fronts.machines.reduce((t, m) => t + m.sessions, 0) : content.usage.totals.sessions, label: WEEK.sessions, tone: "orange" as const },
              { value: content.usage.fronts ? content.usage.fronts.machines.reduce((t, m) => t + m.messages, 0) : content.usage.totals.messages, label: WEEK.messages, tone: "violet" as const },
              { value: done, label: WEEK.delivered, tone: "green" as const },
            ].map((n) => (
              <div key={n.label} className={`${PANEL} flex min-w-0 flex-col items-center px-2 py-6 text-center sm:p-9`}>
                <Orb level={62} tone={n.tone} size="xs" className="mb-4 sm:h-[76px] sm:w-[76px]" />
                <dt className="order-2 mt-2 text-sm text-rs-text-soft sm:text-base">{n.label}</dt>
                <dd className="text-[28px] font-bold leading-none tracking-[-0.05em] text-rs-text sm:text-6xl">{n.value.toLocaleString("en-US")}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>

      {zoom && (
        <div role="dialog" aria-modal="true" aria-label={zoom.caption || WEEK.enlarged} data-zoom onClick={closeZoom} className="fixed inset-0 z-50 flex cursor-zoom-out flex-col items-center justify-center gap-3 bg-[rgba(5,6,10,0.92)] p-4 backdrop-blur-sm">
          <button ref={closeButton} type="button" onClick={(e) => (e.stopPropagation(), closeZoom())} className="rs-btn absolute right-4 top-4">
            {ACTION.close}
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element -- same image, larger */}
          <img src={zoom.src} alt={zoom.caption || WEEK.screenOf(produto)} className="max-h-[90vh] max-w-full rounded-xl object-contain" />
          {zoom.caption && <p className="text-xl text-white">{zoom.caption}</p>}
        </div>
      )}
    </div>
  );
}
