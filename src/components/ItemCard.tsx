"use client";

import { useEffect, useRef, useState } from "react";
import type { Effort, Prioridade, Produto, RoadmapItem } from "@/lib/types";
import { isStack, isTipo, PRIORIDADES, STACKS, TIPO_LABELS, TIPOS, type Stack, type Tipo } from "@/lib/issue-fields";
import { effortTone, prioridadeTone, produtoTone } from "@/lib/tones";
import { chipClass } from "@/lib/chips";
import { assigneeNames } from "@/lib/assignee-sync";
import { extractResumo, type SelectorStatus } from "@/lib/bilateral-sync";
import { ACTION, FIELD } from "@/lib/text/common";
import { deleteItemConfirm, ROADMAP } from "@/lib/text/roadmap";

const EFFORTS: Effort[] = ["High", "Medium", "Low"];

/** content is only present when the viewer may edit title/description/product (admin, or RoadS-created items). */
export type EditDraft = {
  prioridade: Prioridade;
  effort: Effort;
  note: string;
  content?: { title: string; description: string; produto: Produto; tipo: Tipo; stack: Stack };
  /** The Assignees being picked, as GitHub logins (issue #23). */
  assignees?: string[];
  /** The Status selector (issue #22): Development and Open plan the item into or out of the current sprint. */
  status: SelectorStatus;
};

const STATUSES: SelectorStatus[] = ["Open", "Development", "Blocker", "Done"];

// The fields of the edit form, styled like the inputs of the new look (sunken, rounded); 16px on a phone, so iOS
// doesn't zoom in on focus.
const FIELD_LABEL = "text-[11px] font-semibold text-rs-text-soft";
const INPUT =
  "min-h-10 rounded-[10px] border border-rs-border bg-rs-inset px-3 text-base text-rs-text placeholder:text-rs-text-faint sm:min-h-9 sm:text-[13px]";
const SELECT = `${INPUT} px-2.5 font-semibold`;

/** The profiles to pick from, plus any login already assigned that no profile has (shown as the login). */
function assigneeChoices(people: { login: string; name: string }[], current: string[]) {
  const known = new Set(people.map((p) => p.login));
  return [...people, ...current.filter((l) => !known.has(l)).map((l) => ({ login: l, name: l }))];
}

function peopleNames(people: { login: string; name: string }[]): Map<string, string> {
  return new Map(people.map((p) => [p.login.toLowerCase(), p.name]));
}

/** The card's text, at most three lines; a longer one has "Show more" to read it all, and "Show less" to fold it back. */
function ClampedText({ text }: { text: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [open, setOpen] = useState(false);
  const [overflows, setOverflows] = useState(false);
  // Whether the folded text is cut, looked at again whenever the card's width changes it.
  useEffect(() => {
    const el = ref.current;
    if (!el || open) return;
    const observer = new ResizeObserver(() => setOverflows(el.scrollHeight > el.clientHeight + 1));
    observer.observe(el);
    return () => observer.disconnect();
  }, [open]);
  // A fragment, so the text stays the card's own <p> (the e2e reads a card's description as [data-item-id] > p).
  return (
    <>
      <p ref={ref} data-desc={open ? "open" : "folded"} className={`m-0 text-[12.5px] leading-normal text-rs-text-soft ${open ? "" : "line-clamp-3"}`}>
        {text}
      </p>
      {(overflows || open) && (
        <button type="button" data-desc-toggle onClick={() => setOpen(!open)} className="-mt-1 self-start text-xs font-bold text-rs-t-orange hover:underline">
          {open ? ROADMAP.showLess : ROADMAP.showMore}
        </button>
      )}
    </>
  );
}

export function ItemCard({
  item,
  canDrag,
  isEditing,
  editDraft,
  weekLabel = null,
  canDelete = false,
  canEditContent = false,
  laneId,
  moveTargets = [],
  onMoveTo,
  onDragStart,
  onDragEnd,
  onTouchDragStart,
  lifted = false,
  onDragOverCard,
  onDropOnCard,
  dropLine = false,
  onStartEdit,
  onDraftChange,
  onSaveEdit,
  onCancelEdit,
  onDelete,
  people = [],
}: {
  /** Who can be an Assignee: the profiles tied to a GitHub login, with their names. */
  people?: { login: string; name: string }[];
  item: RoadmapItem;
  canDrag: boolean;
  isEditing: boolean;
  editDraft: EditDraft | null;
  /** A card of the Kanban's Open whose item is planned in a week: it says which ("▸ Sprint 19/10") and fades to 70%. */
  weekLabel?: string | null;
  canDelete?: boolean;
  canEditContent?: boolean;
  /** The lane the card is in and every lane it can go to — drive the "Move to" select. A card in a week also lists
   *  "Kanban (no week)" (KANBAN), which unplans it like a drop on the Kanban's Open. */
  laneId?: string;
  moveTargets?: { id: string; label: string }[];
  onMoveTo?: (laneId: string) => void;
  onDragStart: (e: React.DragEvent<HTMLDivElement>) => void;
  onDragEnd: () => void;
  /** A finger on the card: held, it lifts and follows the finger (src/lib/use-touch-drag.ts). */
  onTouchDragStart?: (e: React.TouchEvent<HTMLDivElement>) => void;
  /** The card is being dragged by a finger: its copy follows the finger, this one stays faded in place. */
  lifted?: boolean;
  /** A card of a week: another card dragged over it, and dropped, goes right before it. */
  onDragOverCard?: (e: React.DragEvent<HTMLDivElement>) => void;
  onDropOnCard?: (e: React.DragEvent<HTMLDivElement>) => void;
  /** The orange line above the card: where the card being dragged goes if dropped now. */
  dropLine?: boolean;
  onStartEdit: () => void;
  onDraftChange: (draft: EditDraft) => void;
  onSaveEdit: () => void;
  onCancelEdit: () => void;
  onDelete: () => void;
}) {
  const content = editDraft?.content;
  const setContent = (patch: Partial<NonNullable<EditDraft["content"]>>) => {
    if (editDraft && content) onDraftChange({ ...editDraft, content: { ...content, ...patch } });
  };
  // A draft (no issue yet) still holds its whole Problema › Solução text: the card shows only the Solução's summary,
  // never the "## " headings (issue #28). An item with an issue already holds just that summary.
  const shownDesc = item.url ? item.desc : (extractResumo(item.desc) ?? item.desc);

  return (
    <div
      data-item-id={item.id}
      draggable={canDrag && !isEditing}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragOver={onDragOverCard}
      onDrop={onDropOnCard}
      onTouchStart={canDrag && !isEditing ? onTouchDragStart : undefined}
      // On a touch screen a long press drags the card: no text selection, no link menu getting in the way.
      // `relative` keeps the screen-reader-only select inside the card (it is absolute): loose, it widened the page.
      style={canDrag && !isEditing ? { WebkitTouchCallout: "none" } : undefined}
      data-planned={weekLabel ? "" : undefined}
      className={`flex ${canDrag ? "cursor-move pointer-coarse:select-none pointer-coarse:[-webkit-user-drag:none]" : ""} ${
        lifted ? "opacity-40" : weekLabel ? "opacity-70" : ""
      } relative min-w-0 flex-col gap-2.5 rounded-2xl border border-rs-border bg-rs-panel-2 bg-[linear-gradient(180deg,var(--rs-hi),transparent)] p-3.5 text-rs-text [overflow-wrap:anywhere] sm:p-4`}
    >
      {dropLine && <div data-drop-line aria-hidden="true" className="pointer-events-none absolute -top-[7px] left-0 right-0 h-[3px] -translate-y-1/2 rounded-full bg-rs-brand shadow-[0_0_12px_#f17223]" />}
      {item.url ? (
        <a href={item.url} target="_blank" rel="noreferrer" className="text-sm font-bold leading-[1.35] text-rs-text hover:text-rs-t-orange">
          {item.title}{" "}
          <span className="font-mono text-xs font-semibold text-rs-text-faint">{item.number ? `#${item.number} ` : ""}↗</span>
        </a>
      ) : (
        <span className="text-sm font-bold leading-[1.35] text-rs-text">{item.title}</span>
      )}

      <div className="flex flex-wrap items-center gap-1.5">
        {weekLabel && (
          <span data-week-label className={chipClass("brand")}>
            {weekLabel}
          </span>
        )}
        <span className={chipClass(produtoTone(item.produto))}>{item.produto}</span>
        <span className={chipClass(prioridadeTone(item.prioridade))}>{item.prioridade}</span>
        <span className={chipClass(effortTone(item.effort))}>{item.effort}</span>
        {(item.status === "done" || item.state === "Done") && <span className={chipClass("green")}>{ROADMAP.done}</span>}
        {item.state === "Blocker" && <span className={chipClass("red")}>Blocker</span>}
      </div>

      {shownDesc && <ClampedText key={shownDesc} text={shownDesc} />}

      {item.assignees && item.assignees.length > 0 && (
        <p data-assignees-shown className="m-0 text-xs text-rs-text-soft">
          <span className="font-semibold text-rs-text-faint">{FIELD.assignees}:</span> {assigneeNames(item.assignees, peopleNames(people)).join(", ")}
        </p>
      )}

      {/* The card shows no Comments (issue #34): they go up to the issue, and are read there. "+ Comment" below still writes one. */}

      {isEditing && editDraft && (
        <div className="flex flex-col gap-3 rounded-[14px] border border-rs-line-soft bg-rs-card p-3">
          {content && (
            <>
              <label className="flex flex-col gap-1">
                <span className={FIELD_LABEL}>{FIELD.title}</span>
                <input
                  value={content.title}
                  onChange={(e) => setContent({ title: e.target.value })}
                  className={`${INPUT} font-semibold`}
                />
              </label>
              {/* An item with an issue shows the issue's summary, which only GitHub changes (issue #28). */}
              {!item.url && (
                <label className="flex flex-col gap-1">
                  <span className={FIELD_LABEL}>{FIELD.description}</span>
                  <textarea
                    value={content.description}
                    onChange={(e) => setContent({ description: e.target.value })}
                    rows={3}
                    className={`${INPUT} resize-y py-2.5 leading-normal`}
                  />
                </label>
              )}
              <div className="flex gap-2">
                <label className="flex flex-1 flex-col gap-1">
                  <span className={FIELD_LABEL}>{FIELD.type}</span>
                  <select
                    value={content.tipo}
                    onChange={(e) => isTipo(e.target.value) && setContent({ tipo: e.target.value })}
                    className={SELECT}
                  >
                    {TIPOS.map((t) => (
                      <option key={t} value={t}>
                        {TIPO_LABELS[t]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-1 flex-col gap-1">
                  <span className={FIELD_LABEL}>{FIELD.stack}</span>
                  <select
                    value={content.stack}
                    onChange={(e) => isStack(e.target.value) && setContent({ stack: e.target.value })}
                    className={SELECT}
                  >
                    {STACKS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </>
          )}
          <div className="flex gap-2">
            <label className="flex flex-1 flex-col gap-1">
              <span className={FIELD_LABEL}>{FIELD.priority}</span>
              <select
                value={editDraft.prioridade}
                onChange={(e) => onDraftChange({ ...editDraft, prioridade: e.target.value as Prioridade })}
                className={SELECT}
              >
                {PRIORIDADES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-1 flex-col gap-1">
              <span className={FIELD_LABEL}>{FIELD.effort}</span>
              <select
                value={editDraft.effort}
                onChange={(e) => onDraftChange({ ...editDraft, effort: e.target.value as Effort })}
                className={SELECT}
              >
                {EFFORTS.map((ef) => (
                  <option key={ef} value={ef}>
                    {ef}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="flex flex-col gap-1">
            <span className={FIELD_LABEL}>{FIELD.status}</span>
            <select
              value={editDraft.status}
              onChange={(e) => onDraftChange({ ...editDraft, status: e.target.value as SelectorStatus })}
              className={SELECT}
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          {editDraft.assignees && (people.length > 0 || editDraft.assignees.length > 0) && (
            <fieldset data-assignees className="flex flex-col gap-1">
              <legend className={`${FIELD_LABEL} mb-1`}>{FIELD.assignees}</legend>
              <div className="flex flex-wrap gap-x-3 gap-y-1">
                {assigneeChoices(people, editDraft.assignees).map((p) => (
                  <label key={p.login} className="flex min-h-8 items-center gap-2 text-[13px] text-rs-text">
                    <input
                      type="checkbox"
                      className="size-4 accent-[#f17223]"
                      checked={editDraft.assignees!.includes(p.login)}
                      onChange={(e) =>
                        onDraftChange({
                          ...editDraft,
                          assignees: e.target.checked
                            ? [...editDraft.assignees!, p.login]
                            : editDraft.assignees!.filter((l) => l !== p.login),
                        })
                      }
                    />
                    {p.name}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          <div className="flex flex-wrap gap-2 sm:flex-nowrap">
            <input
              value={editDraft.note}
              onChange={(e) => onDraftChange({ ...editDraft, note: e.target.value })}
              aria-label={ROADMAP.newComment}
              placeholder={ROADMAP.commentPlaceholder}
              className={`${INPUT} w-full min-w-0 flex-grow sm:w-auto`}
            />
            <button
              onClick={onSaveEdit}
              disabled={!!content && !content.title.trim()}
              className="rs-btn rs-btn-primary rs-btn-sm shrink-0 whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-50"
            >
              {ACTION.save}
            </button>
            <button onClick={onCancelEdit} className="rs-btn rs-btn-sm shrink-0 whitespace-nowrap">
              {ACTION.cancel}
            </button>
          </div>
        </div>
      )}

      {canDrag && !isEditing && (
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={onStartEdit} className="rs-btn rs-btn-sm">
            {canEditContent ? ACTION.edit : ROADMAP.addComment}
          </button>
          {canDelete && (
            <button
              onClick={() => {
                if (window.confirm(deleteItemConfirm(item.title))) onDelete();
              }}
              className="rs-btn rs-btn-sm border-[rgba(255,122,122,0.35)] bg-[rgba(255,122,122,0.06)] text-rs-t-red hover:bg-[rgba(255,122,122,0.14)]"
            >
              {ACTION.delete}
            </button>
          )}
          {/* Below lg a select moves the card too, with a mouse; a touch screen holds and drags the card instead,
              and keeps the select only for screen readers (a way to move a card without dragging). */}
          {onMoveTo && moveTargets.length > 0 && (
            <select
              value=""
              onChange={(e) => e.target.value && onMoveTo(e.target.value)}
              aria-label={ROADMAP.moveTo}
              className="ml-auto min-h-8 min-w-0 max-w-[65%] rounded-[10px] border border-rs-border bg-rs-inset px-2.5 text-base font-semibold text-rs-text-soft sm:text-xs lg:hidden pointer-coarse:sr-only pointer-coarse:min-h-0 pointer-coarse:focus:not-sr-only pointer-coarse:focus:min-h-8"
            >
              <option value="">{ROADMAP.moveToPlaceholder}</option>
              {moveTargets
                .filter((t) => t.id !== laneId)
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
            </select>
          )}
        </div>
      )}
    </div>
  );
}
