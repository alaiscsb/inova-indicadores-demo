begin;

create table inova_private.admin_emails (
  email text primary key check (email = lower(email))
);
alter table inova_private.admin_emails enable row level security;

create or replace function inova_private.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from inova_private.admins where user_id = (select auth.uid())
  ) or exists (
    select 1 from auth.users u
    join inova_private.admin_emails a on a.email = lower(u.email)
    where u.id = (select auth.uid()) and u.email_confirmed_at is not null
  );
$$;

commit;
