"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import {
  createSubscription,
  deleteSubscription,
  listSubscriptions,
  revealSubscriptionSecret,
  updateSubscription,
} from "@/lib/actions/subscriptions";
import { createPaymentCard, deletePaymentCard, listPaymentCards, updatePaymentCard } from "@/lib/actions/payment-cards";
import {
  BILLING_CYCLES,
  SUB_STATUSES,
  biggestSpend,
  byCard,
  byCategory,
  cardDisplay,
  isLast4,
  byService,
  formatMoney,
  sortSubscriptions,
  sortsByValue,
  totals,
  upcomingRenewals,
  type PaymentCard,
  type SortDir,
  type SortKey,
  type Subscription,
  type SubscriptionInput,
} from "@/lib/controls/subscription";
import { CategoryDonut, ServiceBars } from "@/components/ControlsCharts";
import { ControlsForecast } from "@/components/ControlsForecast";
import { cardSwatch, statusChip } from "@/lib/controls/palette";
import { ACTION } from "@/lib/text/common";
import { CONTROLS, CYCLE_LABEL, STATUS_LABEL } from "@/lib/text/controls";

const SAVE_ERROR: Record<string, string> = {
  name_required: CONTROLS.nameRequired,
  vault_locked: CONTROLS.vaultLocked,
};

const CARD_ERROR: Record<string, string> = {
  label_required: CONTROLS.labelRequired,
  invalid_last4: CONTROLS.invalidLast4,
  card_in_use: CONTROLS.cardInUse,
  looks_like_card_number: CONTROLS.looksLikeCardNumber,
};

// Midnight today in the viewer's own day, as a UTC instant, so renewal maths lines up with stored dates.
function useToday() {
  return useMemo(() => {
    const now = new Date();
    return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  }, []);
}

// A KPI panel: the eyebrow, the big number, a hint. The one that matters most (Monthly total) glows orange.
function Card({ label, value, hint, accent, small }: { label: string; value: string; hint?: string; accent?: boolean; small?: boolean }) {
  return (
    <div className={`rs-panel flex h-full flex-col ${accent ? "rs-panel-glow" : ""}`}>
      <span className="rs-eyebrow">
        {accent && <span className="rs-dot" />}
        {label}
      </span>
      <span
        className={`mt-3.5 break-words font-bold leading-none tracking-[-0.04em] tabular-nums ${small ? "text-[24px] sm:text-[28px]" : "text-[30px] sm:text-[34px]"} ${accent ? "text-rs-amber" : "text-rs-text"}`}
      >
        {value}
      </span>
      {hint && <span className="mt-2.5 text-xs text-rs-text-faint">{hint}</span>}
    </div>
  );
}

function StatusPill({ status }: { status: Subscription["status"] }) {
  return <span className={statusChip(status)}>{STATUS_LABEL[status]}</span>;
}

type Sort = { key: SortKey; dir: SortDir } | null;

// A column title with a small arrow on its right, in the title's own color. The arrow opens a tiny menu to
// sort the list by that column, ascending or descending (alphabetical, or by amount/date for those columns).
function SortHeader({ column, label, sort, onSort }: { column: SortKey; label: string; sort: Sort; onSort: (s: Sort) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onPointer = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  const active = sort?.key === column ? sort.dir : null;
  const kind = column === "nextChargeDate" ? "date" : sortsByValue(column) ? "value" : "text";
  const pick = (dir: SortDir | null) => {
    onSort(dir ? { key: column, dir } : null);
    setOpen(false);
  };
  const option = (dir: SortDir, text: string, hint: string) => (
    <button
      type="button"
      role="menuitemradio"
      aria-checked={active === dir}
      onClick={() => pick(dir)}
      className={`flex min-h-9 w-full items-center justify-between gap-3 rounded-lg px-2.5 py-1.5 text-left font-sans text-xs normal-case tracking-normal hover:bg-rs-hover ${active === dir ? "font-bold text-rs-brand-text" : "font-semibold text-rs-text"}`}
    >
      <span>{text}</span>
      <span className="whitespace-nowrap font-normal text-rs-text-faint">{hint}</span>
    </button>
  );
  return (
    <div ref={ref} className="relative inline-flex items-center gap-1">
      <span>{label}</span>
      <button
        type="button"
        aria-label={CONTROLS.sortBy(label)}
        aria-haspopup="menu"
        aria-expanded={open}
        data-sort-column={column}
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex h-6 w-6 items-center justify-center rounded-md hover:bg-rs-hover ${active ? "text-rs-brand-text" : "text-current"}`}
      >
        <svg viewBox="0 0 10 10" className="h-2.5 w-2.5" fill="currentColor" aria-hidden="true">
          {active === "asc" ? <path d="M5 2 L9 7 H1 Z" /> : <path d="M1 3 H9 L5 8 Z" />}
        </svg>
      </button>
      {open && (
        <div role="menu" className="absolute left-0 top-full z-20 mt-1.5 flex w-56 flex-col gap-0.5 rounded-xl border border-rs-border bg-rs-panel-2 p-1.5 shadow-rs">
          {option("asc", CONTROLS.sortAscending, CONTROLS.sortAscendingHint[kind])}
          {option("desc", CONTROLS.sortDescending, CONTROLS.sortDescendingHint[kind])}
          {active && (
            <button
              type="button"
              onClick={() => pick(null)}
              className="min-h-9 w-full rounded-lg px-2.5 py-1.5 text-left font-sans text-xs font-semibold normal-case tracking-normal text-rs-text-soft hover:bg-rs-hover"
            >
              {CONTROLS.sortClear}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

const panel = "rs-panel flex flex-col gap-4";
const panelTitle = "rs-eyebrow";
const field =
  "min-h-11 w-full rounded-xl border border-rs-border bg-rs-inset px-3.5 py-2 text-sm text-rs-text placeholder:text-rs-text-faint focus-visible:border-rs-brand disabled:opacity-60";
const label = "flex min-w-0 flex-col gap-[7px] text-xs font-semibold text-rs-text-soft";
const btn = "rs-btn rs-btn-sm whitespace-nowrap disabled:opacity-60";
const btnDanger = `${btn} border-rs-red/40 bg-rs-red/5 text-rs-t-red hover:bg-rs-red/10`;

// The vault cell: a password stays masked until the member reveals it, fetched on demand by its own action.
function VaultCell({ sub, vaultReady }: { sub: Subscription; vaultReady: boolean }) {
  const [revealed, setRevealed] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [loading, startLoading] = useTransition();

  if (!sub.hasSecret) return <span className="text-xs text-rs-text-faint">{CONTROLS.noPassword}</span>;

  const reveal = () => {
    setError(null);
    startLoading(async () => {
      const r = await revealSubscriptionSecret(sub.id);
      if (r.ok) setRevealed(r.secret ?? "");
      else setError(r.error === "vault_locked" ? CONTROLS.vaultLocked : CONTROLS.revealFailed);
    });
  };
  const copy = () => {
    if (revealed == null) return;
    navigator.clipboard?.writeText(revealed).then(
      () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      },
      () => {}
    );
  };

  return (
    <div className="flex items-center gap-2">
      <code className="rounded-md border border-rs-line-soft bg-rs-panel-2 px-2 py-1 font-mono text-xs text-rs-text">
        {revealed == null ? CONTROLS.vaultHidden : revealed || CONTROLS.none}
      </code>
      {revealed == null ? (
        <button onClick={reveal} disabled={loading || !vaultReady} className={`${btn} min-h-[28px]`}>
          {CONTROLS.reveal}
        </button>
      ) : (
        <>
          <button onClick={() => setRevealed(null)} className={`${btn} min-h-[28px]`}>
            {CONTROLS.hide}
          </button>
          <button onClick={copy} className={`${btn} min-h-[28px] text-rs-brand-text`}>
            {copied ? CONTROLS.copied : CONTROLS.copy}
          </button>
        </>
      )}
      {error && <span className="text-xs font-semibold text-rs-t-red">{error}</span>}
    </div>
  );
}

type FormState = SubscriptionInput & { secretInput: string; clearSecret: boolean };

function emptyForm(): FormState {
  return {
    name: "",
    category: "",
    accessUrl: "",
    loginIdentifier: "",
    loginEmail: "",
    amount: null,
    currency: "BRL",
    billingCycle: "monthly",
    billingDay: null,
    nextChargeDate: "",
    status: "active",
    notes: "",
    paymentCardId: null,
    secretInput: "",
    clearSecret: false,
  };
}

function formFrom(sub: Subscription): FormState {
  return {
    name: sub.name,
    category: sub.category ?? "",
    accessUrl: sub.accessUrl ?? "",
    loginIdentifier: sub.loginIdentifier ?? "",
    loginEmail: sub.loginEmail ?? "",
    amount: sub.amount,
    currency: sub.currency,
    billingCycle: sub.billingCycle,
    billingDay: sub.billingDay,
    nextChargeDate: sub.nextChargeDate ?? "",
    status: sub.status,
    notes: sub.notes ?? "",
    paymentCardId: sub.paymentCardId,
    secretInput: "",
    clearSecret: false,
  };
}

function SubscriptionForm({
  initial,
  editing,
  vaultReady,
  cards,
  onCancel,
  onSaved,
}: {
  initial: FormState;
  editing: Subscription | null;
  vaultReady: boolean;
  cards: PaymentCard[];
  onCancel: () => void;
  onSaved: (sub: Subscription) => void;
}) {
  const [form, setForm] = useState<FormState>(initial);
  const [error, setError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }));

  const save = () => {
    if (!form.name.trim()) {
      setError(CONTROLS.nameRequired);
      return;
    }
    setError(null);
    const input: SubscriptionInput = {
      name: form.name,
      category: form.category,
      accessUrl: form.accessUrl,
      loginIdentifier: form.loginIdentifier,
      loginEmail: form.loginEmail,
      amount: form.amount,
      currency: form.currency,
      billingCycle: form.billingCycle,
      billingDay: form.billingDay,
      nextChargeDate: form.nextChargeDate,
      status: form.status,
      notes: form.notes,
      paymentCardId: form.paymentCardId,
    };
    const typed = form.secretInput.trim() ? form.secretInput : null;

    startSaving(async () => {
      // Vault intent: a typed value sets it; on an edit, "clear" empties it, otherwise the stored one is kept.
      const r = editing
        ? await updateSubscription(editing.id, input, typed ?? (form.clearSecret ? null : undefined))
        : await createSubscription(input, typed);
      if (r.ok) onSaved(r.subscription);
      else setError(SAVE_ERROR[r.error] ?? CONTROLS.saveFailed);
    });
  };

  const numberOrNull = (value: string) => {
    const n = Number(value.replace(",", "."));
    return value.trim() === "" || Number.isNaN(n) ? null : n;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[rgba(5,6,10,0.55)] p-4 backdrop-blur-sm sm:p-6">
      <div role="dialog" aria-modal="true" aria-labelledby="controls-form-title" className="rs-panel flex w-full max-w-2xl flex-col gap-5">
        <h2 id="controls-form-title" className={panelTitle}>
          <span className="rs-dot rs-dot-violet" />
          {editing ? CONTROLS.editSubscription : CONTROLS.newSubscription}
        </h2>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className={`${label} sm:col-span-2`}>
            {CONTROLS.name}
            <input className={field} value={form.name} onChange={(e) => set("name", e.target.value)} autoFocus />
          </label>
          <label className={label}>
            {CONTROLS.category}
            <input className={field} value={form.category ?? ""} onChange={(e) => set("category", e.target.value)} />
          </label>
          <label className={label}>
            {CONTROLS.status}
            <select className={field} value={form.status} onChange={(e) => set("status", e.target.value as FormState["status"])}>
              {SUB_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]}
                </option>
              ))}
            </select>
          </label>
          <label className={`${label} sm:col-span-2`}>
            {CONTROLS.card}
            <select className={field} value={form.paymentCardId ?? ""} onChange={(e) => set("paymentCardId", e.target.value || null)}>
              <option value="">{CONTROLS.noCard}</option>
              {cards.map((c) => (
                <option key={c.id} value={c.id}>
                  {cardDisplay(c)}
                </option>
              ))}
            </select>
          </label>
          <label className={`${label} sm:col-span-2`}>
            {CONTROLS.accessUrl}
            <input className={field} value={form.accessUrl ?? ""} onChange={(e) => set("accessUrl", e.target.value)} placeholder="https://" />
          </label>
          <label className={label}>
            {CONTROLS.loginIdentifier}
            <input className={field} value={form.loginIdentifier ?? ""} onChange={(e) => set("loginIdentifier", e.target.value)} />
          </label>
          <label className={label}>
            {CONTROLS.loginEmail}
            <input className={field} value={form.loginEmail ?? ""} onChange={(e) => set("loginEmail", e.target.value)} />
          </label>
          <label className={label}>
            {CONTROLS.amount}
            <input
              className={field}
              inputMode="decimal"
              defaultValue={form.amount ?? ""}
              onChange={(e) => set("amount", numberOrNull(e.target.value))}
              placeholder={CONTROLS.none}
            />
          </label>
          <label className={label}>
            {CONTROLS.currency}
            <select className={field} value={form.currency} onChange={(e) => set("currency", e.target.value)}>
              {["BRL", "USD", "EUR"].map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label className={label}>
            {CONTROLS.billingCycle}
            <select className={field} value={form.billingCycle} onChange={(e) => set("billingCycle", e.target.value as FormState["billingCycle"])}>
              {BILLING_CYCLES.map((c) => (
                <option key={c} value={c}>
                  {CYCLE_LABEL[c]}
                </option>
              ))}
            </select>
          </label>
          <label className={label}>
            {CONTROLS.billingDay}
            <input
              className={field}
              inputMode="numeric"
              defaultValue={form.billingDay ?? ""}
              onChange={(e) => {
                const n = numberOrNull(e.target.value);
                set("billingDay", n == null ? null : Math.round(n));
              }}
              placeholder="1–31"
            />
          </label>
          <label className={label}>
            {CONTROLS.nextChargeDate}
            <input className={field} type="date" value={form.nextChargeDate ?? ""} onChange={(e) => set("nextChargeDate", e.target.value)} />
          </label>
          <label className={`${label} sm:col-span-2`}>
            {CONTROLS.notes}
            <textarea className={`${field} min-h-[64px]`} value={form.notes ?? ""} onChange={(e) => set("notes", e.target.value)} />
          </label>

          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <span className={label}>{CONTROLS.password}</span>
            <input
              className={field}
              type="password"
              autoComplete="new-password"
              value={form.secretInput}
              onChange={(e) => set("secretInput", e.target.value)}
              placeholder={editing ? (editing.hasSecret ? CONTROLS.keepPassword : CONTROLS.setPassword) : CONTROLS.setPassword}
              disabled={!vaultReady}
            />
            {!vaultReady && <span className="text-xs font-semibold text-rs-t-amber">{CONTROLS.vaultLocked}</span>}
            {editing && editing.hasSecret && vaultReady && (
              <label className="flex min-h-9 items-center gap-2 text-xs font-semibold text-rs-text-soft">
                <input type="checkbox" className="h-4 w-4 accent-rs-brand" checked={form.clearSecret} onChange={(e) => set("clearSecret", e.target.checked)} />
                {CONTROLS.clearPassword}
              </label>
            )}
          </div>
        </div>

        {error && (
          <p role="alert" className="text-sm font-semibold text-rs-t-red">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2.5">
          <button onClick={onCancel} className="rs-btn">
            {ACTION.cancel}
          </button>
          <button onClick={save} disabled={saving} className="rs-btn rs-btn-primary disabled:opacity-60">
            {saving ? ACTION.saving : ACTION.save}
          </button>
        </div>
      </div>
    </div>
  );
}

type CardDraft = { id: string | null; label: string; last4: string; holder: string };

// The small "Payment cards" section: list, add, edit and delete. Only a label, the last four digits and the
// holder are ever typed here. Deleting a card still used by a subscription is refused by the server.
function CardManager({ cards, onChanged }: { cards: PaymentCard[]; onChanged: () => void }) {
  const [draft, setDraft] = useState<CardDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, startBusy] = useTransition();

  const save = () => {
    if (!draft) return;
    if (!draft.label.trim()) return setError(CONTROLS.labelRequired);
    if (!isLast4(draft.last4)) return setError(CONTROLS.invalidLast4);
    setError(null);
    const input = { label: draft.label, last4: draft.last4, holder: draft.holder || null, notes: null };
    startBusy(async () => {
      const r = draft.id ? await updatePaymentCard(draft.id, input) : await createPaymentCard(input);
      if (r.ok) {
        setDraft(null);
        onChanged();
      } else setError(CARD_ERROR[r.error] ?? CONTROLS.saveFailed);
    });
  };

  const remove = (card: PaymentCard) => {
    setError(null);
    startBusy(async () => {
      const r = await deletePaymentCard(card.id);
      if (r.ok) onChanged();
      else setError(CARD_ERROR[r.error] ?? CONTROLS.saveFailed);
    });
  };

  return (
    <section className={panel} data-card-manager>
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <h2 className={panelTitle}>
          <span className="rs-dot rs-dot-blue" />
          {CONTROLS.cards}
        </h2>
        {!draft && (
          <button
            type="button"
            onClick={() => {
              setError(null);
              setDraft({ id: null, label: "", last4: "", holder: "" });
            }}
            className={btn}
          >
            {CONTROLS.addCard}
          </button>
        )}
      </div>

      {cards.length === 0 && !draft && <p className="text-sm text-rs-text-faint">{CONTROLS.noCards}</p>}
      {cards.length > 0 && (
        <ul className="flex flex-col divide-y divide-rs-line-soft">
          {cards.map((c, i) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-2.5 py-2.5">
              <span className="flex min-w-0 items-center gap-3 text-sm text-rs-text">
                <span aria-hidden="true" className="h-7 w-11 shrink-0 rounded-md shadow-[inset_0_1px_0_rgba(255,255,255,0.25)]" style={{ background: cardSwatch(i) }} />
                <span className="min-w-0">
                  <b>{c.label}</b> <span className="font-mono text-xs text-rs-text-soft">•••• {c.last4}</span>
                  {c.holder && <span className="ml-2 text-xs text-rs-text-faint">{c.holder}</span>}
                </span>
              </span>
              <span className="flex gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setError(null);
                    setDraft({ id: c.id, label: c.label, last4: c.last4, holder: c.holder ?? "" });
                  }}
                  className={btn}
                >
                  {ACTION.edit}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => remove(c)}
                  className={btnDanger}
                >
                  {ACTION.delete}
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}

      {draft && (
        <div className="rs-tile flex flex-col gap-3">
          <span className="text-sm font-bold text-rs-text">{draft.id ? CONTROLS.editCard : CONTROLS.newCard}</span>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className={label}>
              {CONTROLS.cardLabel}
              <input className={field} value={draft.label} onChange={(e) => setDraft({ ...draft, label: e.target.value })} autoFocus />
            </label>
            <label className={label}>
              {CONTROLS.cardLast4}
              <input
                className={field}
                inputMode="numeric"
                maxLength={4}
                autoComplete="off"
                value={draft.last4}
                onChange={(e) => setDraft({ ...draft, last4: e.target.value })}
              />
            </label>
            <label className={label}>
              {CONTROLS.cardHolder}
              <input className={field} value={draft.holder} onChange={(e) => setDraft({ ...draft, holder: e.target.value })} />
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setDraft(null)} className="rs-btn">
              {ACTION.cancel}
            </button>
            <button type="button" onClick={save} disabled={busy} className="rs-btn rs-btn-primary disabled:opacity-60">
              {busy ? ACTION.saving : ACTION.save}
            </button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm font-semibold text-rs-t-red">
          {error}
        </p>
      )}
    </section>
  );
}

export function ControlS({ initialVaultReady }: { initialVaultReady: boolean }) {
  const today = useToday();
  const [subs, setSubs] = useState<Subscription[] | null>(null);
  const [vaultReady, setVaultReady] = useState(initialVaultReady);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState<{ editing: Subscription | null } | null>(null);
  const [deleting, setDeleting] = useState<Subscription | null>(null);
  const [isPending, startTransition] = useTransition();
  const [sort, setSort] = useState<Sort>(null);
  const [cards, setCards] = useState<PaymentCard[]>([]);
  // Which card's subscriptions the table shows: a card id, "none" (no card or an unknown one), or all.
  const [cardFilter, setCardFilter] = useState<string | null>(null);
  const cardLabel = useMemo(() => new Map(cards.map((c) => [c.id, cardDisplay(c)])), [cards]);
  const rows = useMemo(() => {
    const all = subs ?? [];
    const filtered =
      cardFilter == null
        ? all
        : cardFilter === "none"
          ? all.filter((s) => !s.paymentCardId || !cardLabel.has(s.paymentCardId))
          : all.filter((s) => s.paymentCardId === cardFilter);
    return sort
      ? sortSubscriptions(filtered, sort.key, sort.dir, { today, cycleLabel: CYCLE_LABEL, statusLabel: STATUS_LABEL, cardLabel })
      : filtered;
  }, [subs, sort, today, cardFilter, cardLabel]);

  function reload() {
    Promise.all([listSubscriptions(), listPaymentCards()])
      .then(([r, c]) => {
        setSubs(r.subscriptions);
        setVaultReady(r.vaultReady);
        setCards(c);
        // A filter on a card that no longer exists would hide everything: drop it.
        setCardFilter((f) => (f == null || f === "none" || c.some((x) => x.id === f) ? f : null));
      })
      .catch((e) => setLoadError(e instanceof Error ? e.message : CONTROLS.loadFailed));
  }

  useEffect(reload, []);

  const model = useMemo(() => {
    if (!subs) return null;
    const renewals = upcomingRenewals(subs, today);
    return {
      t: totals(subs),
      categories: byCategory(subs),
      cardSlices: byCard(subs, cards, CONTROLS.noCard),
      services: byService(subs),
      biggest: biggestSpend(subs),
      renewals,
      renewalDays: new Map(renewals.map((r) => [r.id, r.daysUntil])),
    };
  }, [subs, today, cards]);

  const header = (
    <div className="flex flex-wrap items-end justify-between gap-3.5">
      <div className="flex min-w-0 flex-col">
        <p className="rs-eyebrow">{CONTROLS.subtitle}</p>
        <h1 className="mt-1.5 text-[32px] font-bold leading-tight tracking-[-0.03em] text-rs-text sm:text-[40px]">{CONTROLS.heading}</h1>
      </div>
      {subs && model && (
        <button onClick={() => setFormOpen({ editing: null })} className="rs-btn rs-btn-primary">
          {CONTROLS.add}
        </button>
      )}
    </div>
  );

  if (loadError || !subs || !model) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        {loadError ? (
          <p className="text-sm font-semibold text-rs-t-red">{CONTROLS.loadFailed}</p>
        ) : (
          <p className="text-sm text-rs-text-soft">{CONTROLS.loading}</p>
        )}
      </div>
    );
  }

  const currency = subs.find((s) => s.amount != null)?.currency ?? "BRL";

  return (
    <div className="flex flex-col gap-4">
      <div className="mb-2">{header}</div>

      {/* KPI cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card label={CONTROLS.monthlyTotal} value={formatMoney(model.t.monthly, currency)} hint={CONTROLS.monthlyTotalHint} accent />
        <Card label={CONTROLS.annualTotal} value={formatMoney(model.t.annual, currency)} hint={CONTROLS.annualTotalHint} />
        <Card label={CONTROLS.activeCount} value={String(model.t.activeCount)} hint={CONTROLS.oneOffTotal + ": " + formatMoney(model.t.oneOffTotal, currency)} />
        {model.biggest ? (
          <button
            onClick={() => {
              const sub = subs.find((s) => s.id === model.biggest!.id);
              if (sub?.accessUrl) window.open(sub.accessUrl, "_blank", "noopener,noreferrer");
            }}
            className="h-full rounded-[20px] text-left"
          >
            <Card label={CONTROLS.biggestSpend} value={model.biggest.name} hint={formatMoney(model.biggest.monthly, currency)} small />
          </button>
        ) : (
          <Card label={CONTROLS.biggestSpend} value={CONTROLS.none} hint={CONTROLS.noPricedSub} />
        )}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className={panel}>
          <h2 className={panelTitle}>
            <span className="rs-dot rs-dot-violet" />
            {CONTROLS.byCategory}
          </h2>
          <CategoryDonut slices={model.categories} currency={currency} />
        </section>
        <section className={panel}>
          <h2 className={panelTitle}>
            <span className="rs-dot" />
            {CONTROLS.byService}
          </h2>
          <ServiceBars bars={model.services} currency={currency} />
        </section>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[3fr_2fr]">
      {/* Spend by card */}
      <section className={panel}>
        <h2 className={panelTitle}>
          <span className="rs-dot rs-dot-blue" />
          {CONTROLS.byCard}
        </h2>
        {model.cardSlices.length === 0 ? (
          <p className="text-sm text-rs-text-faint">{CONTROLS.noPricedSub}</p>
        ) : (
          <ul className="flex flex-col gap-2.5">
            {model.cardSlices.map((c, i) => {
              const key = c.cardId ?? "none";
              const on = cardFilter === key;
              return (
                <li key={key}>
                  <button
                    type="button"
                    data-card-slice={key}
                    aria-pressed={on}
                    onClick={() => setCardFilter(on ? null : key)}
                    className={`flex w-full flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border bg-rs-inset px-4 py-3 text-left ${on ? "border-rs-brand/50 shadow-[0_0_0_1px_rgba(241,114,35,0.12),0_0_24px_rgba(241,114,35,0.12)]" : "border-rs-line-soft hover:bg-rs-hover"}`}
                  >
                    <span
                      aria-hidden="true"
                      className="h-7 w-11 shrink-0 rounded-md shadow-[inset_0_1px_0_rgba(255,255,255,0.25)]"
                      style={{ background: c.cardId ? cardSwatch(i) : "var(--rs-track)" }}
                    />
                    <span className="flex min-w-0 flex-[1_1_160px] flex-col">
                      <span className="font-bold text-rs-text">
                        {c.label}
                        {c.last4 && <span className="ml-2 font-mono text-xs font-semibold text-rs-text-soft">•••• {c.last4}</span>}
                      </span>
                      {c.holder && <span className="text-xs text-rs-text-faint">{c.holder}</span>}
                    </span>
                    <span className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[13px] tabular-nums">
                      <span className="font-bold text-rs-text">
                        {formatMoney(c.monthly, currency)} <span className="text-xs font-semibold text-rs-text-faint">{CONTROLS.perMonth}</span>
                      </span>
                      <span className="text-rs-text-soft">
                        {formatMoney(c.annual, currency)} <span className="text-xs text-rs-text-faint">{CONTROLS.perYear}</span>
                      </span>
                      {c.oneOffTotal > 0 && (
                        <span className="text-rs-text-soft">
                          {formatMoney(c.oneOffTotal, currency)} <span className="text-xs text-rs-text-faint">{CONTROLS.oneOff}</span>
                        </span>
                      )}
                      <span className="rs-chip">{CONTROLS.servicesCount(c.count)}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Upcoming renewals */}
      <section className={panel}>
        <h2 className={panelTitle}>
          <span className="rs-dot" />
          {CONTROLS.upcomingRenewals}
        </h2>
        {model.renewals.length === 0 ? (
          <p className="text-sm text-rs-text-faint">{CONTROLS.noRenewals}</p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {model.renewals.map((r) => {
              const sub = subs.find((s) => s.id === r.id);
              const inner = (
                <span className="rs-chip rs-chip-orange whitespace-normal py-1.5 leading-snug">
                  {r.name} · {r.daysUntil === 0 ? CONTROLS.dueToday : CONTROLS.dueInDays(r.daysUntil)} · {r.date}
                </span>
              );
              return sub?.accessUrl ? (
                <li key={r.id}>
                  <a href={sub.accessUrl} target="_blank" rel="noopener noreferrer" className="inline-flex rounded-full hover:brightness-110">
                    {inner}
                  </a>
                </li>
              ) : (
                <li key={r.id} className="inline-flex">{inner}</li>
              );
            })}
          </ul>
        )}
      </section>
      </div>

      {/* Forecast spend: the subscriptions in force and the month-by-month projection */}
      <ControlsForecast subs={subs} today={today} />

      {/* List */}
      <section className={panel}>
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <h2 className={panelTitle}>
            <span className="rs-dot" />
            {CONTROLS.subscriptions}
          </h2>
          {cardFilter != null && (
            <span className="flex flex-wrap items-center gap-2">
              <span className="rs-chip rs-chip-orange">
                {CONTROLS.filterByCard(cardFilter === "none" ? CONTROLS.noCard : (cardLabel.get(cardFilter) ?? CONTROLS.noCard))}
              </span>
              <button type="button" onClick={() => setCardFilter(null)} className={btn}>
                {CONTROLS.clearFilter}
              </button>
            </span>
          )}
        </div>

        {subs.length === 0 ? (
          <p className="text-sm text-rs-text-soft">{CONTROLS.empty}</p>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-rs-line-soft bg-rs-inset">
            <table className="w-full min-w-[1080px] border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-rs-border font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-rs-text-faint">
                  <th className="whitespace-nowrap px-4 py-3">
                    <SortHeader column="name" label={CONTROLS.name} sort={sort} onSort={setSort} />
                  </th>
                  <th className="whitespace-nowrap px-4 py-3">
                    <SortHeader column="category" label={CONTROLS.category} sort={sort} onSort={setSort} />
                  </th>
                  <th className="whitespace-nowrap px-4 py-3">
                    <SortHeader column="amount" label={CONTROLS.amount} sort={sort} onSort={setSort} />
                  </th>
                  <th className="whitespace-nowrap px-4 py-3">
                    <SortHeader column="billingCycle" label={CONTROLS.billingCycle} sort={sort} onSort={setSort} />
                  </th>
                  <th className="whitespace-nowrap px-4 py-3">
                    <SortHeader column="nextChargeDate" label={CONTROLS.nextChargeDate} sort={sort} onSort={setSort} />
                  </th>
                  <th className="whitespace-nowrap px-4 py-3">
                    <SortHeader column="status" label={CONTROLS.status} sort={sort} onSort={setSort} />
                  </th>
                  <th className="whitespace-nowrap px-4 py-3">
                    <SortHeader column="card" label={CONTROLS.card} sort={sort} onSort={setSort} />
                  </th>
                  <th className="whitespace-nowrap px-4 py-3">
                    <SortHeader column="login" label={CONTROLS.loginIdentifier} sort={sort} onSort={setSort} />
                  </th>
                  <th className="whitespace-nowrap px-4 py-3">{CONTROLS.password}</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {rows.map((s) => {
                  const days = model.renewalDays.get(s.id);
                  return (
                    <tr key={s.id} className={`border-b border-rs-line-soft last:border-0 ${days != null ? "bg-rs-brand/5" : ""}`}>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2">
                          {s.accessUrl ? (
                            <a href={s.accessUrl} target="_blank" rel="noopener noreferrer" className="font-bold text-rs-text underline-offset-2 hover:text-rs-brand-text hover:underline">
                              {s.name}
                            </a>
                          ) : (
                            <span className="font-bold text-rs-text">{s.name}</span>
                          )}
                          {days != null && (
                            <span className="rs-chip rs-chip-orange">
                              {days === 0 ? CONTROLS.dueToday : CONTROLS.dueInDays(days)}
                            </span>
                          )}
                        </div>
                        {s.notes && <div className="mt-0.5 max-w-xs truncate text-xs text-rs-text-faint">{s.notes}</div>}
                      </td>
                      <td className="px-4 py-3.5 text-rs-text-soft">{s.category ?? CONTROLS.none}</td>
                      <td className="whitespace-nowrap px-4 py-3.5 font-mono font-semibold tabular-nums text-rs-text">{s.amount == null ? CONTROLS.none : formatMoney(s.amount, s.currency)}</td>
                      <td className="px-4 py-3.5 text-rs-text-soft">{CYCLE_LABEL[s.billingCycle]}</td>
                      <td className="whitespace-nowrap px-4 py-3.5 font-mono text-rs-text-soft">{s.nextChargeDate ?? (s.billingDay != null ? `Day ${s.billingDay}` : CONTROLS.none)}</td>
                      <td className="px-4 py-3.5">
                        <StatusPill status={s.status} />
                      </td>
                      <td className="px-4 py-3.5 text-xs text-rs-text-soft">
                        {s.paymentCardId && cardLabel.has(s.paymentCardId) ? (
                          <span title={cardLabel.get(s.paymentCardId)} className="whitespace-nowrap font-mono">
                            •••• {cards.find((c) => c.id === s.paymentCardId)?.last4}
                          </span>
                        ) : (
                          CONTROLS.none
                        )}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-rs-text-soft">
                        <div className="max-w-[160px] truncate">{s.loginIdentifier ?? s.loginEmail ?? CONTROLS.none}</div>
                      </td>
                      <td className="px-4 py-3.5">
                        <VaultCell sub={s} vaultReady={vaultReady} />
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex justify-end gap-2">
                          <button onClick={() => setFormOpen({ editing: s })} className={btn}>
                            {ACTION.edit}
                          </button>
                          <button onClick={() => setDeleting(s)} className={btnDanger}>
                            {ACTION.delete}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <CardManager cards={cards} onChanged={reload} />

      {formOpen && (
        <SubscriptionForm
          initial={formOpen.editing ? formFrom(formOpen.editing) : emptyForm()}
          editing={formOpen.editing}
          vaultReady={vaultReady}
          cards={cards}
          onCancel={() => setFormOpen(null)}
          onSaved={() => {
            setFormOpen(null);
            reload();
          }}
        />
      )}

      {deleting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(5,6,10,0.55)] p-4 backdrop-blur-sm">
          <div role="dialog" aria-modal="true" aria-label={`${ACTION.delete} ${deleting.name}`} className="rs-panel flex w-full max-w-md flex-col gap-4 border-rs-red/40">
            <p className="text-[15px] leading-relaxed text-rs-text">
              {CONTROLS.confirmDeleteBefore}
              <b>{deleting.name}</b>
              {CONTROLS.confirmDeleteAfter}
            </p>
            <div className="flex justify-end gap-2.5">
              <button onClick={() => setDeleting(null)} className="rs-btn">
                {ACTION.cancel}
              </button>
              <button
                disabled={isPending}
                onClick={() =>
                  startTransition(async () => {
                    await deleteSubscription(deleting.id);
                    setDeleting(null);
                    reload();
                  })
                }
                className="rs-btn border-rs-red/40 bg-rs-red/10 text-rs-t-red hover:bg-rs-red/15 disabled:opacity-60"
              >
                {ACTION.delete}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
