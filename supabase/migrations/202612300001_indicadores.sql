begin;

create schema if not exists inova_private;
revoke all on schema inova_private from public, anon, authenticated;

create table inova_private.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

create function inova_private.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from inova_private.admins where user_id = (select auth.uid())
  );
$$;
revoke all on function inova_private.is_admin() from public;
grant usage on schema inova_private to authenticated;
grant execute on function inova_private.is_admin() to authenticated;

create table public.inova_dictionary (
  indicator_id text primary key check (indicator_id ~ '^[a-zA-Z0-9][a-zA-Z0-9_:-]{0,99}$'),
  source text not null check (char_length(source) <= 150),
  formula text not null check (char_length(formula) <= 600),
  criteria text not null check (char_length(criteria) <= 800)
);
alter table public.inova_dictionary enable row level security;
revoke all on public.inova_dictionary from public, anon, authenticated;
grant select on public.inova_dictionary to anon, authenticated;
grant insert, update on public.inova_dictionary to authenticated;

create policy dictionary_read on public.inova_dictionary for select to anon, authenticated using (true);
create policy dictionary_insert on public.inova_dictionary for insert to authenticated
  with check ((select inova_private.is_admin()));
create policy dictionary_update on public.inova_dictionary for update to authenticated
  using ((select inova_private.is_admin())) with check ((select inova_private.is_admin()));

create table inova_private.monthly_targets (
  unit_id text not null,
  indicator_id text not null,
  competence date not null check (extract(day from competence) = 1),
  goal numeric,
  applicable boolean not null,
  primary key (unit_id, indicator_id, competence)
);

create table inova_private.monthly_results (
  unit_id text not null,
  indicator_id text not null,
  competence date not null,
  measured_value numeric,
  evidence text,
  primary key (unit_id, indicator_id, competence),
  foreign key (unit_id, indicator_id, competence)
    references inova_private.monthly_targets (unit_id, indicator_id, competence)
);
alter table inova_private.admins enable row level security;
alter table inova_private.monthly_targets enable row level security;
alter table inova_private.monthly_results enable row level security;

commit;
