begin;

create table inova_private.operational_access (
  email text primary key check(email=lower(email)),
  role text not null check(role in ('qualidade','gestores')),
  unit_id text check(unit_id in ('HABF','HEC','HDDS','HESA','CREFES')),
  check(role='gestores' or unit_id is null)
);
create table inova_private.operational_units (
  unit_id text primary key check(unit_id in ('HABF','HEC','HDDS','HESA','CREFES')),
  revision integer not null default 0,
  payload jsonb not null default '{}'
);
create table inova_private.operational_audit (
  id bigint generated always as identity primary key,
  unit_id text not null references inova_private.operational_units(unit_id),
  at timestamptz not null default now(),
  actor uuid not null,
  event jsonb not null
);
alter table inova_private.operational_access enable row level security;
alter table inova_private.operational_units enable row level security;
alter table inova_private.operational_audit enable row level security;

create function inova_private.operational_profile()
returns table(role text, unit_id text)
language sql stable security definer set search_path=''
as $$
  select 'admin'::text,null::text where inova_private.is_admin()
  union all
  select a.role,a.unit_id from inova_private.operational_access a
    join auth.users u on lower(u.email)=a.email
    where u.id=(select auth.uid()) and u.email_confirmed_at is not null
      and not inova_private.is_admin()
$$;
revoke all on function inova_private.operational_profile() from public;

create function public.inova_load_operations()
returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare p record;
begin
  select * into p from inova_private.operational_profile();
  if not found then raise exception 'Acesso aos lançamentos não cadastrado' using errcode='42501'; end if;
  return jsonb_build_object(
    'role',p.role,'unit',p.unit_id,
    'units',coalesce((select jsonb_agg(to_jsonb(s)) from inova_private.operational_units s where p.unit_id is null or s.unit_id=p.unit_id),'[]'),
    'audit',coalesce((select jsonb_agg(a.event || jsonb_build_object('at',a.at,'unit',a.unit_id) order by a.id desc)
      from inova_private.operational_audit a where p.unit_id is null or a.unit_id=p.unit_id),'[]')
  );
end;
$$;

create function public.inova_save_operations(p_unit text,p_revision integer,p_payload jsonb,p_reason text)
returns integer language plpgsql security definer set search_path=''
as $$
declare
  p record;
  old_state record;
  part text;
  item_key text;
  before_value jsonb;
  after_value jsonb;
  competence text;
  item_id text;
  note text := btrim(coalesce(p_reason,''));
begin
  select * into p from inova_private.operational_profile();
  if not found or p.role not in ('admin','qualidade') then
    raise exception 'Perfil sem permissão para gravar' using errcode='42501';
  end if;
  if jsonb_typeof(p_payload) is distinct from 'object' or octet_length(p_payload::text)>1000000
     or char_length(note)>240 then raise exception 'Dados inválidos' using errcode='22023'; end if;
  foreach part in array array['targets','applicability','componentVersions','entries','compliance','closures'] loop
    if jsonb_typeof(p_payload->part) is distinct from 'object' or exists (
      select 1 from jsonb_object_keys(p_payload->part) as k
      where split_part(k,'|',1) is distinct from p_unit or split_part(k,'|',2) !~ '^2027-(0[1-9]|1[0-2])$'
    ) then raise exception 'Configuração da unidade inválida' using errcode='22023'; end if;
  end loop;
  if jsonb_typeof(p_payload->'components') is distinct from 'array' then
    raise exception 'Componentes inválidos' using errcode='22023';
  end if;
  insert into inova_private.operational_units(unit_id) values(p_unit) on conflict do nothing;
  select * into old_state from inova_private.operational_units where unit_id=p_unit for update;
  if old_state.revision is distinct from p_revision then
    raise exception 'Outra pessoa alterou esta unidade. Recarregue os dados antes de salvar.' using errcode='40001';
  end if;
  foreach part in array array['entries','compliance','closures'] loop
    for item_key,before_value,after_value in
      select coalesce(b.key,a.key),b.value,a.value
      from jsonb_each(coalesce(old_state.payload->part,'{}')) b
      full join jsonb_each(coalesce(p_payload->part,'{}')) a using(key)
      where b.value is distinct from a.value
    loop
      competence:=split_part(item_key,'|',2);
      item_id:=case when part='closures' then 'Competência' else split_part(item_key,'|',3) end;
      if split_part(item_key,'|',1) is distinct from p_unit or competence !~ '^2027-(0[1-9]|1[0-2])$' or item_id='' then
        raise exception 'Unidade ou competência inválida' using errcode='22023';
      end if;
      if part='entries' then
        before_value:=before_value->'value';
        after_value:=after_value->'value';
      elsif part='compliance' then
        before_value:=before_value->'status';
        after_value:=after_value->'status';
      end if;
      if coalesce(before_value,'null')=coalesce(after_value,'null') then continue; end if;
      if part<>'closures' and note='' and (
        (before_value is not null and before_value not in ('null'::jsonb,'"Pendente"'::jsonb)) or
        coalesce(old_state.payload->'closures'->>(p_unit||'|'||competence),'')='Enviada'
      ) then raise exception 'Informe o motivo da alteração' using errcode='22023'; end if;
      insert into inova_private.operational_audit(unit_id,actor,event) values(
        p_unit,auth.uid(),jsonb_build_object('month',competence,'item',item_id,
        'action',case part when 'closures' then 'Envio dos lançamentos' when 'compliance' then 'Conformidade'
          else case when before_value is null or before_value='null'::jsonb then 'Lançamento' else 'Correção de resultado' end end,
        'before',case when part='entries' then jsonb_build_object('value',before_value) else before_value end,
        'after',case when part='entries' then jsonb_build_object('value',after_value) else after_value end,'reason',note)
      );
    end loop;
  end loop;
  update inova_private.operational_units set revision=revision+1,payload=p_payload where unit_id=p_unit;
  return old_state.revision+1;
end;
$$;

revoke all on function public.inova_load_operations() from public,anon;
revoke all on function public.inova_save_operations(text,integer,jsonb,text) from public,anon;
grant execute on function public.inova_load_operations() to authenticated;
grant execute on function public.inova_save_operations(text,integer,jsonb,text) to authenticated;
commit;
