begin;
create table if not exists public.prisma_recipe_supplies(
 kind text not null check(kind in ('sticky','blade','tray')),
 code text not null check(length(code) between 1 and 40),
 name text not null check(length(name) between 1 and 150),
 units text not null check(length(units) between 1 and 20),
 balance numeric(15,3) not null check(balance>=0),
 updated_at timestamptz not null default now(),
 primary key(kind,code)
);
create table if not exists public.prisma_recipe_supply_history(
 id bigint generated always as identity primary key,
 kind text not null,code text not null,
 before_value jsonb,after_value jsonb not null,
 reason text not null, actor uuid not null references auth.users(id),
 recorded_at timestamptz not null default now(),
 foreign key(kind,code) references public.prisma_recipe_supplies(kind,code)
);
alter table public.prisma_recipe_supplies enable row level security;
alter table public.prisma_recipe_supply_history enable row level security;
revoke all on public.prisma_recipe_supplies,public.prisma_recipe_supply_history from public,anon,authenticated;
create or replace function public.prisma_recipe_supplies_access(payload jsonb) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare op text:=payload->>'operation'; kind_value text:=payload->>'kind'; code_value text:=upper(trim(coalesce(payload->>'code','')));
 old_value public.prisma_recipe_supplies%rowtype; new_value public.prisma_recipe_supplies%rowtype;
 reason_value text:=trim(coalesce(payload->>'reason',''));
begin
 perform public.prisma_authorize();
 if not(public.prisma_has_permission(auth.uid(),'inventory') or public.prisma_has_permission(auth.uid(),'production')) then
  raise exception 'No tienes permiso para consultar insumos.';
 end if;
 if op='list' then
  return jsonb_build_object('items',coalesce((select jsonb_agg(to_jsonb(s) order by s.kind,s.code) from public.prisma_recipe_supplies s),'[]'));
 end if;
 if op is distinct from 'save' then raise exception 'Acción no válida.';end if;
 perform public.prisma_require_permission('catalog');
 if coalesce(kind_value,'') not in ('sticky','blade','tray') or length(code_value) not between 1 and 40
  or length(trim(coalesce(payload->>'name',''))) not between 1 and 150
  or length(trim(coalesce(payload->>'units',''))) not between 1 and 20
  or coalesce(payload->>'balance','') !~ '^[0-9]{1,12}([.][0-9]{1,3})?$'
  or length(reason_value) not between 1 and 250 then raise exception 'Revisa el código, nombre, unidad, existencia y motivo.';end if;
 perform pg_advisory_xact_lock(104202611);
 select * into old_value from public.prisma_recipe_supplies where kind=kind_value and code=code_value for update;
 if old_value.updated_at is distinct from (payload->>'expected_updated_at')::timestamptz then raise exception 'El insumo ya existe o cambió. Actualiza la lista.';end if;
 insert into public.prisma_recipe_supplies(kind,code,name,units,balance)
 values(kind_value,code_value,trim(payload->>'name'),trim(payload->>'units'),(payload->>'balance')::numeric)
 on conflict(kind,code) do update set name=excluded.name,units=excluded.units,balance=excluded.balance,updated_at=clock_timestamp()
 returning * into new_value;
 insert into public.prisma_recipe_supply_history(kind,code,before_value,after_value,reason,actor)
 values(kind_value,code_value,case when old_value.code is not null then to_jsonb(old_value) end,to_jsonb(new_value),reason_value,auth.uid());
 return to_jsonb(new_value);
end $$;
revoke all on function public.prisma_recipe_supplies_access(jsonb) from public,anon,authenticated;
grant execute on function public.prisma_recipe_supplies_access(jsonb) to authenticated;

do $$begin
 if to_regprocedure('public.prisma_operator_queue_before_recipes(text,jsonb)') is null then
  alter function public.prisma_operator_queue(text,jsonb) rename to prisma_operator_queue_before_recipes;
 end if;
end $$;
revoke all on function public.prisma_operator_queue_before_recipes(text,jsonb) from public,anon,authenticated;

create or replace function public.prisma_operator_queue(access_key text,payload jsonb) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare result jsonb; target bigint; o public.prisma_orders%rowtype; plan jsonb; saved jsonb; key_value text; colors jsonb; anilox jsonb; form_data jsonb;
begin
 result:=public.prisma_operator_queue_before_recipes(access_key,payload);
 if payload->>'operation' is distinct from 'recipe' then return result;end if;
 if result->>'stage' is distinct from 'production' or left(coalesce(access_key,''),3)<>'pq_' then
  raise exception 'Esta receta está disponible en el enlace de prensistas.';
 end if;
 target:=(payload->>'sheet_id')::bigint;
 if not exists(select 1 from jsonb_array_elements(result->'sheets') item where (item->>'id')::bigint=target) then
  raise exception 'La orden no está asignada a tu perfil o ya salió de la cola.';
 end if;
 select ord.* into o from public.prisma_press_sheets s join public.prisma_orders ord on ord.id=s.order_id
  where s.id=target and ord.ended_at is not null and ord.status<>'cancelled';
 if not found then raise exception 'La orden aún no está preparada.';end if;
 key_value:=public.prisma_plant_recipe_key(o.np,o.product);
 select coalesce((select r.template from public.prisma_order_plant_recipes r where r.order_id=o.id and r.recipe_key=key_value),
  (select c.details from public.prisma_plant_catalog c where c.kind='recipe' and c.code=key_value)) into saved;
 plan:=o.specifications->'production_plan';
 select coalesce(jsonb_agg(jsonb_build_object('slot',(j->>'slot')::int,
  'family',coalesce(j->>'ink_family',pt.family,p.kind),'color',coalesce(pt.label,p.name,nullif(j->>'pantone',''))) order by (j->>'slot')::int),'[]')
 into colors from jsonb_array_elements(o.ink_selections) j
 left join public.prisma_products p on p.id=nullif(j->>'product_id','')::bigint
 left join lateral public.prisma_capture_pantone(p.id) pt on true;
 select coalesce(jsonb_object_agg(c.code,jsonb_build_object('lpi',c.details->'lpi','bcm',c.details->'bcm')),'{}') into anilox
 from public.prisma_plant_catalog c where c.kind='anilox' and exists(select 1 from jsonb_array_elements(coalesce(saved->'stations','[]')) j where j->>'anilox'=c.code);
 form_data:=jsonb_strip_nulls(jsonb_build_object('folio',o.folio,'np',o.np,'product',nullif(o.product,''),'machine',nullif(o.machine,''),
  'pressman',nullif(o.pressman,''),'die',nullif(o.specifications->>'suaje',''),'crease',nullif(o.specifications->>'pleca',''),
  'material',coalesce(nullif(plan->>'material_code',''),nullif(plan->>'material_surface','')),
  'priority',plan->>'priority','date',o.date,'plates',o.specifications->>'placas','measure',
  case when plan->>'width_mm' is not null and plan->>'height_mm' is not null then (plan->>'width_mm')||' × '||(plan->>'height_mm')||' mm' end,
  'without_ink',coalesce(plan->>'production_type'='cut' or plan->>'white_process'='material',false),
  'colors',colors,'colors_text',case when colors='[]' then nullif(o.specifications->>'colores','') end));
 return jsonb_build_object('workflow_version',4,'recipe',saved,'order',form_data,'anilox',anilox);
end $$;
revoke all on function public.prisma_operator_queue(text,jsonb) from public,anon,authenticated;
grant execute on function public.prisma_operator_queue(text,jsonb) to anon,authenticated;
notify pgrst,'reload schema';
commit;
