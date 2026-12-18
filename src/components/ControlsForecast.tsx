"use client";

import { useMemo } from "react";
import { forecast, formatDateBr, type ForecastCell, type ForecastRow, type Validity } from "@/lib/controls/forecast";
import { formatMoney, type Subscription } from "@/lib/controls/subscription";
import { statusChip } from "@/lib/controls/palette";
import { CONTROLS, CYCLE_LABEL, STATUS_LABEL } from "@/lib/text/controls";

// The forecast spend: the fixed subscriptions in force (one row each, with what they cost and until when) and,
// below, what is charged month by month up to December 2027 with a total per month. The numbers come from
// src/lib/controls/forecast.ts; this file only lays them out. Both tables scroll sideways inside their own
// frame, so the page itself never widens on a phone.

const panel = "rs-panel flex flex-col gap-4";
const th = "whitespace-nowrap px-4 py-3";
const headRow = "border-b border-rs-border font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-rs-text-faint";

function validityText(v: Validity): string {
  switch (v.kind) {
    case "ai_credits_stopped":
      return CONTROLS.validityAiCredits;
    case "to_register":
      return CONTROLS.validityToRegister(v.date ? formatDateBr(v.date) : null);
    case "monthly_next":
      return CONTROLS.validityMonthlyNext(formatDateBr(v.date));
    case "monthly":
      return CONTROLS.validityMonthly;
    case "annual_renews":
      return CONTROLS.validityAnnualRenews(formatDateBr(v.date));
    case "annual_no_date":
      return CONTROLS.validityAnnualNoDate;
  }
}

function ToConfirm() {
  return <span className="whitespace-nowrap text-xs font-semibold italic text-rs-t-amber">{CONTROLS.toConfirm}</span>;
}

function amountCell(row: ForecastRow) {
  if (row.aiCredits) return formatMoney(0, row.currency);
  if (row.amount == null || row.status === "to_register") return <ToConfirm />;
  return formatMoney(row.amount, row.currency);
}

function chargeWhen(row: ForecastRow): string {
  if (row.nextChargeDate) return formatDateBr(row.nextChargeDate);
  if (row.billingDay != null) return CONTROLS.dayOfMonth(row.billingDay);
  return CONTROLS.none;
}

function GridCell({ cell, currency }: { cell: ForecastCell; currency: string }) {
  if (cell === "to_confirm") return <ToConfirm />;
  if (cell == null) return <span className="text-rs-text-faint">{CONTROLS.none}</span>;
  return <span className={cell === 0 ? "text-rs-text-faint" : "text-rs-text"}>{formatMoney(cell, currency)}</span>;
}

export function ControlsForecast({ subs, today }: { subs: Subscription[]; today: Date }) {
  const f = useMemo(() => forecast(subs, today), [subs, today]);
  const monthLabel = (i: number) => `${CONTROLS.monthShort[f.months[i].month - 1]} ${f.months[i].year}`;
  const note = f.toConfirmCount > 0 && (
    <p className="rounded-xl border border-rs-amber/30 bg-rs-amber/5 px-3.5 py-2.5 text-xs font-semibold text-rs-t-amber">
      {CONTROLS.totalsExcludeToConfirm(f.toConfirmCount)}
    </p>
  );

  return (
    <>
      {/* The subscriptions in force */}
      <section className={panel} data-controls-in-force>
        <div className="flex flex-col gap-1">
          <h2 className="rs-eyebrow">
            <span className="rs-dot rs-dot-green" />
            {CONTROLS.inForce}
          </h2>
          <p className="text-xs text-rs-text-faint">{CONTROLS.inForceHint}</p>
        </div>
        {f.rows.length === 0 ? (
          <p className="text-sm text-rs-text-soft">{CONTROLS.noneInForce}</p>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-rs-line-soft bg-rs-inset">
            <table className="w-full min-w-[920px] border-collapse text-left text-[13px]">
              <thead>
                <tr className={headRow}>
                  <th className={th}>{CONTROLS.name}</th>
                  <th className={th}>{CONTROLS.category}</th>
                  <th className={th}>{CONTROLS.amount}</th>
                  <th className={th}>{CONTROLS.currency}</th>
                  <th className={th}>{CONTROLS.billingCycle}</th>
                  <th className={th}>{CONTROLS.chargeDay}</th>
                  <th className={th}>{CONTROLS.validity}</th>
                </tr>
              </thead>
              <tbody>
                {f.rows.map((r) => (
                  <tr key={r.id} className="border-b border-rs-line-soft last:border-0">
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-rs-text">{r.name}</span>
                        {r.status === "to_register" && <span className={statusChip(r.status)}>{STATUS_LABEL[r.status]}</span>}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-rs-text-soft">{r.category ?? CONTROLS.none}</td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono font-semibold tabular-nums text-rs-text">{amountCell(r)}</td>
                    <td className="px-4 py-3 font-mono text-xs text-rs-text-soft">{r.currency}</td>
                    <td className="px-4 py-3 text-rs-text-soft">{CYCLE_LABEL[r.billingCycle]}</td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-rs-text-soft">{chargeWhen(r)}</td>
                    <td className={`px-4 py-3 text-xs ${r.toConfirm ? "text-rs-t-amber" : r.aiCredits ? "text-rs-text-faint" : "text-rs-text-soft"}`}>
                      {validityText(r.validity)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {note}
      </section>

      {/* Month by month */}
      <section className={panel} data-controls-forecast>
        <div className="flex flex-col gap-1">
          <h2 className="rs-eyebrow">
            <span className="rs-dot" />
            {CONTROLS.forecast}
          </h2>
          <p className="text-xs text-rs-text-faint">{CONTROLS.forecastHint(monthLabel(0), monthLabel(f.months.length - 1))}</p>
        </div>
        <div className="overflow-x-auto rounded-2xl border border-rs-line-soft bg-rs-inset">
          <table className="w-max min-w-full border-collapse text-left text-[13px]">
            <thead>
              <tr className={headRow}>
                <th className={`${th} sticky left-0 z-10 bg-rs-inset`}>{CONTROLS.name}</th>
                {f.months.map((m, i) => (
                  <th key={m.key} className={`${th} text-right`} data-month={m.key}>
                    {monthLabel(i)}
                  </th>
                ))}
                <th className={`${th} text-right`}>{CONTROLS.windowTotal}</th>
              </tr>
            </thead>
            <tbody>
              {f.rows.map((r) => (
                <tr key={r.id} className="border-b border-rs-line-soft">
                  <td className="sticky left-0 z-10 max-w-[180px] truncate bg-rs-inset px-4 py-2.5 font-bold text-rs-text" title={r.name}>
                    {r.name}
                  </td>
                  {r.cells.map((c, i) => (
                    <td key={f.months[i].key} className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums">
                      <GridCell cell={c} currency={r.currency} />
                    </td>
                  ))}
                  <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono font-semibold tabular-nums text-rs-text-soft">
                    {formatMoney(r.windowTotal, r.currency)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              {f.totals.map((t) => (
                <tr key={t.currency} className="border-t border-rs-border" data-forecast-total={t.currency}>
                  <th scope="row" className="sticky left-0 z-10 bg-rs-inset px-4 py-3 font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-rs-text-faint">
                    {f.totals.length > 1 ? `${CONTROLS.monthTotal} ${t.currency}` : CONTROLS.monthTotal}
                  </th>
                  {t.months.map((v, i) => (
                    <td key={f.months[i].key} className="whitespace-nowrap px-4 py-3 text-right font-mono font-bold tabular-nums text-rs-amber">
                      {formatMoney(v, t.currency)}
                    </td>
                  ))}
                  <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-bold tabular-nums text-rs-amber">
                    {formatMoney(t.windowTotal, t.currency)}
                  </td>
                </tr>
              ))}
            </tfoot>
          </table>
        </div>
        {note}
      </section>
    </>
  );
}
