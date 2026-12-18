// ControlS screen texts, in English like the rest of the app (issue #23). Shared words live in common.ts.

export const CONTROLS_NAME = "ControlS";

export const CONTROLS = {
  pageTitle: "RoadS — ControlS",
  heading: "ControlS",
  subtitle: "Subscriptions vault — Essencis Labs",
  loading: "Loading subscriptions...",
  loadFailed: "Couldn't load the subscriptions.",
  signInToSee: "Sign in to see this page.",
  membersOnly: "ControlS is limited to its two members.",

  // KPI cards
  monthlyTotal: "Monthly total",
  monthlyTotalHint: "Recurring, normalized (annual ÷ 12)",
  annualTotal: "Annual total",
  annualTotalHint: "Monthly × 12",
  activeCount: "Active subscriptions",
  oneOffTotal: "One-off charges",
  biggestSpend: "Biggest monthly spend",
  noPricedSub: "No priced subscription yet",

  // charts
  byCategory: "Monthly spend by category",
  byService: "Monthly spend by service",
  noChartData: "Add a price to see the breakdown.",

  // renewals
  upcomingRenewals: "Renewing in the next 10 days",
  noRenewals: "Nothing renews in the next 10 days.",
  dueToday: "Today",
  dueInDays: (n: number) => `in ${n} day${n === 1 ? "" : "s"}`,
  renewsOn: (date: string) => `renews ${date}`,

  // forecast spend (fixed subscriptions in force, month by month)
  inForce: "Fixed subscriptions in force",
  inForceHint: "Active or to register. Inactive ones and one-off charges are left out.",
  forecast: "Forecast spend by month",
  forecastHint: (from: string, to: string) => `From ${from} to ${to}. Scroll sideways to see every month.`,
  validity: "Validity",
  chargeDay: "Charge day / next charge",
  toConfirm: "to be confirmed",
  totalsExcludeToConfirm: (n: number) =>
    `Totals exclude the ${n} item${n === 1 ? "" : "s"} marked "to be confirmed" (price or date still unknown).`,
  monthTotal: "Total",
  windowTotal: "Window total",
  noneInForce: "No subscription in force.",
  validityAiCredits: "Paid AI credits stopped on 18/12/2026: kept at R$ 0",
  validityToRegister: (date: string | null) => (date ? `To register, first charge on ${date}` : "To register, date to be confirmed"),
  validityMonthlyNext: (date: string) => `Active, next charge on ${date}`,
  validityMonthly: "Active, charged every month",
  validityAnnualRenews: (date: string) => `Annual, renews on ${date}`,
  validityAnnualNoDate: "Annual, renewal date to be confirmed",
  dayOfMonth: (n: number) => `Day ${n}`,
  monthShort: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],

  // list + form
  subscriptions: "Subscriptions",
  add: "Add subscription",
  newSubscription: "New subscription",
  editSubscription: "Edit subscription",
  open: "Open",
  noAccessUrl: "No link",
  none: "—",
  empty: "No subscriptions yet. Add the first one.",
  confirmDeleteBefore: "Delete ",
  confirmDeleteAfter: "? This can't be undone.",

  // fields
  name: "Name",
  category: "Category",
  accessUrl: "Access URL",
  loginIdentifier: "Login",
  loginEmail: "Login email",
  amount: "Amount",
  currency: "Currency",
  billingCycle: "Billing cycle",
  billingDay: "Billing day",
  nextChargeDate: "Next charge date",
  status: "Status",
  notes: "Notes",
  password: "Password",

  // column sort
  sortBy: (column: string) => `Sort by ${column}`,
  sortAscending: "Ascending",
  sortDescending: "Descending",
  sortAscendingHint: { text: "A → Z", value: "Low → High", date: "Soonest first" },
  sortDescendingHint: { text: "Z → A", value: "High → Low", date: "Latest first" },
  sortClear: "Clear sort",

  // payment cards
  byCard: "Spend by card",
  noCard: "No card set",
  card: "Card",
  cards: "Payment cards",
  addCard: "Add card",
  newCard: "New card",
  editCard: "Edit card",
  cardLabel: "Label",
  cardLast4: "Last 4 digits",
  cardHolder: "Holder",
  noCards: "No card yet. Add the first one.",
  cardInUse: "This card is still used by a subscription.",
  invalidLast4: "Use exactly 4 digits.",
  labelRequired: "A label is required.",
  looksLikeCardNumber: "That looks like a full card number. Keep only the last 4 digits here.",
  filterByCard: (name: string) => `Showing ${name}`,
  clearFilter: "Show all",
  perMonth: "/ month",
  perYear: "/ year",
  oneOff: "one-off",
  servicesCount: (n: number) => `${n} service${n === 1 ? "" : "s"}`,

  // cycle + status labels
  cycleMonthly: "Monthly",
  cycleAnnual: "Annual",
  cycleOneOff: "One-off",
  statusActive: "Active",
  statusInactive: "Inactive",
  statusToRegister: "To register",

  // vault
  vaultHidden: "••••••••",
  reveal: "Reveal",
  hide: "Hide",
  copy: "Copy",
  copied: "Copied",
  noPassword: "Not set",
  setPassword: "Set a password",
  keepPassword: "Keep current password",
  clearPassword: "Clear password",
  vaultLocked: "The vault key isn't configured on the server (CONTROLS_VAULT_KEY). Passwords can't be stored or revealed.",
  revealFailed: "Couldn't reveal this password.",
  saveFailed: "Couldn't save. Try again.",
  nameRequired: "A name is required.",
} as const;

export const CYCLE_LABEL = {
  monthly: CONTROLS.cycleMonthly,
  annual: CONTROLS.cycleAnnual,
  one_off: CONTROLS.cycleOneOff,
} as const;

export const STATUS_LABEL = {
  active: CONTROLS.statusActive,
  inactive: CONTROLS.statusInactive,
  to_register: CONTROLS.statusToRegister,
} as const;
