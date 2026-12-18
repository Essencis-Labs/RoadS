// The forecast spend, month by month: which fixed subscription charges in which month, and how much the
// company pays each month from now to the end of the window. Pure, no database, no environment, like
// subscription.ts. Only subscriptions in force count (active or to register); inactive ones and one-off
// charges (single past purchases) are left out. A price not known yet, or a subscription still to register,
// shows as "to be confirmed" and counts as zero in the totals. On 18/12/2026 the company stopped every paid
// AI usage credit: a row named "Créditos de IA..." stays on the screen at zero every month, to record it.

import { nextCharge, type BillingCycle, type SubStatus, type Subscription } from "./subscription.ts";

/** The month the window ends at least on, whatever today is: the whole of 2027 always shows. */
export const FORECAST_MIN_END = { year: 2027, month: 12 } as const;

export type ForecastMonth = { year: number; /** 1–12 */ month: number; /** YYYY-MM */ key: string };

/** What a row charges in one month: an amount, "to_confirm" (it charges, the price isn't known yet), or null
 *  (nothing charged that month). */
export type ForecastCell = number | "to_confirm" | null;

/** How a row reads in the "validity" column. Dates are YYYY-MM-DD. */
export type Validity =
  | { kind: "ai_credits_stopped" }
  | { kind: "to_register"; date: string | null }
  | { kind: "monthly_next"; date: string }
  | { kind: "monthly" }
  | { kind: "annual_renews"; date: string }
  | { kind: "annual_no_date" };

export type ForecastRow = {
  id: string;
  name: string;
  category: string | null;
  /** The price as stored; null when unknown. */
  amount: number | null;
  currency: string;
  billingCycle: BillingCycle;
  billingDay: number | null;
  nextChargeDate: string | null;
  status: SubStatus;
  /** True when the row adds nothing to the totals because its price or its date is still to be confirmed. */
  toConfirm: boolean;
  /** A "Créditos de IA" row, kept at zero since the 18/12/2026 decision. */
  aiCredits: boolean;
  validity: Validity;
  /** One cell per month of the window, in order. */
  cells: ForecastCell[];
  /** What the row adds over the whole window (to-confirm cells count as zero). */
  windowTotal: number;
};

export type ForecastTotal = { currency: string; months: number[]; windowTotal: number };

export type Forecast = {
  months: ForecastMonth[];
  rows: ForecastRow[];
  /** One total line per currency in use, BRL first. */
  totals: ForecastTotal[];
  /** How many rows are left out of the totals, wholly or in part, because something is to be confirmed. */
  toConfirmCount: number;
};

/** True for the AI usage credits row: its name starts with "Créditos de IA" (case and the accent ignored). */
export function isAiCredits(name: string): boolean {
  const plain = name.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  return plain.startsWith("creditos de ia");
}

function parseDate(iso: string | null): { y: number; m: number; d: number } | null {
  const match = iso ? /^(\d{4})-(\d{2})-(\d{2})/.exec(iso) : null;
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  return { y, m, d };
}

function iso(y: number, m: number, d: number): string {
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function lastDay(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** A date as dd/mm/yyyy, the way the owner reads it. Anything that isn't YYYY-MM-DD comes back as it is. */
export function formatDateBr(value: string): string {
  const p = parseDate(value);
  return p ? `${String(p.d).padStart(2, "0")}/${String(p.m).padStart(2, "0")}/${p.y}` : value;
}

/** The months from `start`'s month to December 2027, or to eleven months after the start if that is later. */
export function forecastMonths(start: Date): ForecastMonth[] {
  let y = start.getUTCFullYear();
  let m = start.getUTCMonth() + 1;
  const ahead = y * 12 + (m - 1) + 11;
  const minEnd = FORECAST_MIN_END.year * 12 + (FORECAST_MIN_END.month - 1);
  const end = Math.max(ahead, minEnd);
  const out: ForecastMonth[] = [];
  while (y * 12 + (m - 1) <= end) {
    out.push({ year: y, month: m, key: `${y}-${String(m).padStart(2, "0")}` });
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
  return out;
}

/** The first anniversary of an annual charge on or after `start` (the stored date when it is still ahead). */
function annualRenewal(date: { y: number; m: number; d: number }, start: Date): string {
  const today = iso(start.getUTCFullYear(), start.getUTCMonth() + 1, start.getUTCDate());
  let y = date.y;
  for (;;) {
    const candidate = iso(y, date.m, Math.min(date.d, lastDay(y, date.m)));
    if (candidate >= today) return candidate;
    y += 1;
  }
}

/** The next monthly charge on or after `start`: the stored date when still ahead, else the same day of the
 *  month rolled forward; a billing day alone rolls the same way. Null when neither is known. */
function monthlyNext(sub: Subscription, start: Date): string | null {
  const stored = parseDate(sub.nextChargeDate);
  const day = stored ? stored.d : sub.billingDay;
  if (stored && iso(stored.y, stored.m, stored.d) >= iso(start.getUTCFullYear(), start.getUTCMonth() + 1, start.getUTCDate())) {
    return iso(stored.y, stored.m, stored.d);
  }
  if (day == null) return null;
  const date = nextCharge({ billingCycle: "monthly", billingDay: day, nextChargeDate: null, status: "active" }, start);
  return date ? date.toISOString().slice(0, 10) : null;
}

function validityOf(sub: Subscription, start: Date, aiCredits: boolean): Validity {
  if (aiCredits) return { kind: "ai_credits_stopped" };
  const stored = parseDate(sub.nextChargeDate);
  if (sub.billingCycle === "annual") {
    const date = stored ? annualRenewal(stored, start) : null;
    if (sub.status === "to_register") return { kind: "to_register", date };
    return date ? { kind: "annual_renews", date } : { kind: "annual_no_date" };
  }
  const date = monthlyNext(sub, start);
  if (sub.status === "to_register") return { kind: "to_register", date };
  return date ? { kind: "monthly_next", date } : { kind: "monthly" };
}

/** Whether the subscription charges in a month of the window. Monthly: every month, from the month of the
 *  stored next charge date when there is one. Annual: the month of the stored date, and that month in every
 *  later year; with no date it can't be placed. */
function chargesIn(sub: Subscription, month: ForecastMonth): boolean {
  const stored = parseDate(sub.nextChargeDate);
  if (sub.billingCycle === "monthly") {
    return !stored || month.year * 12 + month.month >= stored.y * 12 + stored.m;
  }
  if (sub.billingCycle === "annual") {
    return stored != null && month.month === stored.m && month.year >= stored.y;
  }
  return false;
}

/** The forecast from `start` (midnight UTC of the viewer's day): the rows in the order given, one cell per
 *  month, and the totals per currency. */
export function forecast(subs: Subscription[], start: Date): Forecast {
  const months = forecastMonths(start);
  const rows: ForecastRow[] = [];
  for (const sub of subs) {
    if (sub.status === "inactive" || sub.billingCycle === "one_off") continue;
    const aiCredits = isAiCredits(sub.name);
    const priced = sub.amount != null && Number.isFinite(sub.amount);
    const amount = priced ? Math.max(0, sub.amount as number) : 0;
    const priceToConfirm = !aiCredits && (!priced || sub.status === "to_register");
    const dateToConfirm = !aiCredits && sub.billingCycle === "annual" && parseDate(sub.nextChargeDate) == null;
    const cells: ForecastCell[] = months.map((month) => {
      if (aiCredits) return 0;
      if (!chargesIn(sub, month)) return null;
      return priceToConfirm ? "to_confirm" : amount;
    });
    rows.push({
      id: sub.id,
      name: sub.name,
      category: sub.category,
      amount: sub.amount,
      currency: sub.currency,
      billingCycle: sub.billingCycle,
      billingDay: sub.billingDay,
      nextChargeDate: sub.nextChargeDate,
      status: sub.status,
      toConfirm: priceToConfirm || dateToConfirm,
      aiCredits,
      validity: validityOf(sub, start, aiCredits),
      cells,
      windowTotal: cells.reduce<number>((sum, c) => sum + (typeof c === "number" ? c : 0), 0),
    });
  }

  const byCurrency = new Map<string, ForecastTotal>();
  for (const row of rows) {
    const total = byCurrency.get(row.currency) ?? { currency: row.currency, months: months.map(() => 0), windowTotal: 0 };
    row.cells.forEach((c, i) => {
      if (typeof c === "number") total.months[i] += c;
    });
    total.windowTotal += row.windowTotal;
    byCurrency.set(row.currency, total);
  }
  if (byCurrency.size === 0) byCurrency.set("BRL", { currency: "BRL", months: months.map(() => 0), windowTotal: 0 });
  const totals = [...byCurrency.values()].sort((a, b) =>
    a.currency === b.currency ? 0 : a.currency === "BRL" ? -1 : b.currency === "BRL" ? 1 : a.currency.localeCompare(b.currency)
  );

  return { months, rows, totals, toConfirmCount: rows.filter((r) => r.toConfirm).length };
}
