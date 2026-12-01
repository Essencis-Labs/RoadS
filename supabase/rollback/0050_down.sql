-- Rollback of 0050_controls_subscriptions_sort_order.sql: the list goes back to its name order.
alter table public.subscriptions drop column if exists sort_order;
