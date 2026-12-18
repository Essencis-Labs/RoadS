import { test } from "node:test";
import assert from "node:assert/strict";
import { forecast, forecastMonths, formatDateBr, isAiCredits } from "./forecast.ts";
import type { Subscription } from "./subscription.ts";

function sub(partial: Partial<Subscription>): Subscription {
  return {
    id: partial.id ?? crypto.randomUUID(),
    name: partial.name ?? "Service",
    category: partial.category ?? null,
    accessUrl: null,
    loginIdentifier: null,
    loginEmail: null,
    hasSecret: false,
    sortOrder: null,
    amount: partial.amount === undefined ? 100 : partial.amount,
    currency: partial.currency ?? "BRL",
    billingCycle: partial.billingCycle ?? "monthly",
    billingDay: partial.billingDay ?? null,
    nextChargeDate: partial.nextChargeDate ?? null,
    status: partial.status ?? "active",
    notes: null,
    paymentCardId: null,
  };
}

const start = new Date(Date.UTC(2026, 11, 18)); // 18/12/2026

test("the window runs from the start month through December 2027, at least twelve months", () => {
  const months = forecastMonths(start);
  assert.equal(months.length, 13);
  assert.equal(months[0].key, "2026-12");
  assert.equal(months[1].key, "2027-01");
  assert.equal(months.at(-1)!.key, "2027-12");

  const late = forecastMonths(new Date(Date.UTC(2027, 5, 1)));
  assert.equal(late[0].key, "2027-06");
  assert.equal(late.at(-1)!.key, "2028-05");
});

test("a monthly sub charges every month, or from the month of its next charge date", () => {
  const f = forecast(
    [
      sub({ id: "a", amount: 50, billingDay: 10 }),
      sub({ id: "b", amount: 20, nextChargeDate: "2027-03-05" }),
      sub({ id: "c", amount: 30, nextChargeDate: "2026-11-20" }), // past date: every month of the window
    ],
    start
  );
  const [a, b, c] = f.rows;
  assert.deepEqual(a.cells, Array(13).fill(50));
  assert.deepEqual(b.cells.slice(0, 4), [null, null, null, 20]);
  assert.equal(b.cells.at(-1), 20);
  assert.deepEqual(c.cells, Array(13).fill(30));
  assert.equal(a.windowTotal, 650);
  assert.deepEqual(a.validity, { kind: "monthly_next", date: "2027-01-10" });
  assert.deepEqual(b.validity, { kind: "monthly_next", date: "2027-03-05" });
  assert.deepEqual(c.validity, { kind: "monthly_next", date: "2026-12-20" });
});

test("an annual sub charges in its month and the same month of every later year", () => {
  const months = forecastMonths(new Date(Date.UTC(2026, 11, 1)));
  const long = forecast([sub({ amount: 1200, billingCycle: "annual", nextChargeDate: "2025-12-15" })], new Date(Date.UTC(2026, 11, 1)));
  const charged = long.rows[0].cells.map((c, i) => (c == null ? null : months[i].key)).filter(Boolean);
  assert.deepEqual(charged, ["2026-12", "2027-12"]); // a past stored date still recurs each year
  assert.deepEqual(long.rows[0].validity, { kind: "annual_renews", date: "2026-12-15" });

  const crossing = forecast([sub({ amount: 600, billingCycle: "annual", nextChargeDate: "2027-02-28" })], new Date(Date.UTC(2027, 5, 1)));
  const m = forecastMonths(new Date(Date.UTC(2027, 5, 1)));
  const keys = crossing.rows[0].cells.map((c, i) => (c == null ? null : m[i].key)).filter(Boolean);
  assert.deepEqual(keys, ["2028-02"]);
  assert.deepEqual(crossing.rows[0].validity, { kind: "annual_renews", date: "2028-02-28" });
  assert.equal(crossing.totals[0].windowTotal, 600);
});

test("an annual sub with no date is to be confirmed and stays out of the totals", () => {
  const f = forecast([sub({ amount: 900, billingCycle: "annual" })], start);
  assert.equal(f.rows[0].toConfirm, true);
  assert.deepEqual(f.rows[0].validity, { kind: "annual_no_date" });
  assert.ok(f.rows[0].cells.every((c) => c === null));
  assert.equal(f.totals[0].windowTotal, 0);
  assert.equal(f.toConfirmCount, 1);
});

test("a null amount or a sub to register is to be confirmed and counts as zero", () => {
  const f = forecast(
    [
      sub({ id: "priced", amount: 100 }),
      sub({ id: "unknown", amount: null }),
      sub({ id: "register", amount: 70, status: "to_register", nextChargeDate: "2027-01-10" }),
    ],
    start
  );
  const unknown = f.rows.find((r) => r.id === "unknown")!;
  const register = f.rows.find((r) => r.id === "register")!;
  assert.equal(unknown.toConfirm, true);
  assert.ok(unknown.cells.every((c) => c === "to_confirm"));
  assert.equal(register.toConfirm, true);
  assert.equal(register.cells[0], null);
  assert.equal(register.cells[1], "to_confirm");
  assert.deepEqual(register.validity, { kind: "to_register", date: "2027-01-10" });
  assert.deepEqual(f.totals[0].months, Array(13).fill(100));
  assert.equal(f.toConfirmCount, 2);
});

test("inactive subs and one-off charges are left out", () => {
  const f = forecast(
    [
      sub({ id: "off", status: "inactive" }),
      sub({ id: "once", billingCycle: "one_off", amount: 5000 }),
      sub({ id: "on", amount: 10 }),
    ],
    start
  );
  assert.deepEqual(
    f.rows.map((r) => r.id),
    ["on"]
  );
  assert.equal(f.totals[0].windowTotal, 130);
});

test("the AI credits row shows zero every month and adds nothing", () => {
  assert.equal(isAiCredits("Créditos de IA — Anthropic"), true);
  assert.equal(isAiCredits("creditos de IA OpenAI"), true);
  assert.equal(isAiCredits("Claude Max"), false);
  const f = forecast(
    [
      sub({ name: "Créditos de IA (API)", amount: 2000, nextChargeDate: "2027-05-01" }),
      sub({ name: "Créditos de IA anuais", amount: null, billingCycle: "annual" }),
      sub({ name: "GitHub", amount: 40 }),
    ],
    start
  );
  const [ai, aiAnnual] = f.rows;
  assert.deepEqual(ai.cells, Array(13).fill(0));
  assert.deepEqual(aiAnnual.cells, Array(13).fill(0));
  assert.equal(ai.toConfirm, false);
  assert.equal(aiAnnual.toConfirm, false);
  assert.deepEqual(ai.validity, { kind: "ai_credits_stopped" });
  assert.deepEqual(f.totals[0].months, Array(13).fill(40));
  assert.equal(f.toConfirmCount, 0);
});

test("totals add each month per currency, BRL first", () => {
  const f = forecast(
    [
      sub({ amount: 20, currency: "USD" }),
      sub({ amount: 100 }),
      sub({ amount: 1200, billingCycle: "annual", nextChargeDate: "2027-03-10" }),
    ],
    start
  );
  assert.deepEqual(
    f.totals.map((t) => t.currency),
    ["BRL", "USD"]
  );
  const brl = f.totals[0];
  assert.equal(brl.months[0], 100);
  assert.equal(brl.months[3], 1300); // March 2027
  assert.equal(brl.windowTotal, 100 * 13 + 1200);
  assert.equal(f.totals[1].windowTotal, 20 * 13);
});

test("no subscription still gives a zero BRL total line", () => {
  const f = forecast([], start);
  assert.equal(f.rows.length, 0);
  assert.deepEqual(f.totals, [{ currency: "BRL", months: Array(13).fill(0), windowTotal: 0 }]);
});

test("formatDateBr writes dd/mm/yyyy", () => {
  assert.equal(formatDateBr("2027-03-05"), "05/03/2027");
  assert.equal(formatDateBr("soon"), "soon");
});
