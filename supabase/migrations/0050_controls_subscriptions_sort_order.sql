-- ControlS: each subscription's place in the list, so the screen opens in the same order as the team's ControlS
-- spreadsheet. Null means "not placed yet": those rows come after the placed ones, by name (src/lib/controls/
-- subscription.ts, listOrder). The places themselves are data, set by a member, not seeded here.
alter table public.subscriptions add column sort_order integer;

comment on column public.subscriptions.sort_order is
  'Place in the ControlS list (the spreadsheet''s order); null = not placed yet, listed after, by name.';
