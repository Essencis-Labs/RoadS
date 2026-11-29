-- A sprint (week) has no item limit. 0008 created the 4-items trigger, 0011 replaced it (insert only) and 0012
-- already dropped it; this drop makes sure no database still holds it. The app has no limit either: no counter
-- against 4, no over-the-limit warning.

drop trigger if exists roadmap_items_sprint_capacity on public.roadmap_items;
drop function if exists public.enforce_sprint_capacity();
