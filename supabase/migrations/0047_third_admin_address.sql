-- A third reserved admin address: the CEO's account, who receives the weekly report and may open
-- RoadS with full control. Same function as 0016; only the address list grows. Every other rule stays:
-- only an admin changes roles, an admin's role can't be taken away from inside the app, and the admin
-- role can only sit on one of the addresses below. The address is already public in the ControlS
-- allowlist (src/lib/controls/access.ts, migration 0046).

create or replace function public.guard_profile_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role then
    -- Signed-in callers need to be admin to change anyone's role (their own included).
    if auth.uid() is not null and not public.is_admin() then
      raise exception 'only admin changes roles';
    end if;
    -- An admin's role can't be taken away from inside the app.
    if old.role = 'admin' and auth.uid() is not null then
      raise exception 'admin role is fixed';
    end if;
    -- Nobody, not even an admin or service_role, hands out the admin role to another address.
    if new.role = 'admin' and not exists (
      select 1 from auth.users u
      where u.id = new.id
        and lower(u.email) in (
          'sergio.mendes@essencislabs.com',
          'sergio.mendes+roads-test@essencislabs.com',
          'joao.fiori@essencistech.com.br'
        )
    ) then
      raise exception 'admin role is reserved';
    end if;
  end if;
  return new;
end;
$$;
