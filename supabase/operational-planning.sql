begin;
alter table public.prisma_recipe_supplies drop constraint if exists prisma_recipe_supplies_kind_check;
alter table public.prisma_recipe_supplies add constraint prisma_recipe_supplies_kind_check
 check(kind in ('sticky','dr','blade','tray','other'));

do $$
declare original text; updated text;
begin
 original:=pg_get_functiondef('public.prisma_recipe_supplies_access(jsonb)'::regprocedure);
 updated:=replace(original,$old$('sticky','blade','tray')$old$,$new$('sticky','dr','blade','tray','other')$new$);
 execute updated;

 original:=pg_get_functiondef('public.prisma_queue_plant_alerts()'::regprocedure);
 updated:=replace(original,'u.daily*(coalesce(s.lead_days,7)+coalesce(s.safety_days,3)+1)',
  'ceil(u.daily*(coalesce(s.lead_days,7)+coalesce(s.safety_days,3))/1000)*1000');
 if updated=original and position('ceil(u.daily' in original)=0 then raise exception 'No se encontró el cálculo actual de alertas.';end if;
 execute updated;

 original:=pg_get_functiondef('public.prisma_owner_quick_capture(jsonb)'::regprocedure);
 if position('scheduled_day' in original)=0 then
  updated:=replace(original,'due date:=public.prisma_today();','due date:=public.prisma_today(); scheduled_day date;');
  updated:=replace(updated,$old$meters:=(payload->>'meters')::numeric;$old$,$new$
   scheduled_day:=coalesce(nullif(payload->>'scheduled_date','')::date,due);
   if scheduled_day<due or scheduled_day>due+366 then raise exception 'Selecciona una fecha programada dentro del próximo año.';end if;
   meters:=(payload->>'meters')::numeric;$new$);
  updated:=replace(updated,'coalesce(o.scheduled_date,o.date)=due','coalesce(o.scheduled_date,o.date)=scheduled_day');
  updated:=replace(updated,'para hoy.','para esa fecha.');
  updated:=replace(updated,'now(),due,hour_value','now(),scheduled_day,hour_value');
  execute updated;
 end if;
end $$;

create or replace function public.prisma_operator_recipe_catalog(access_key text,payload jsonb) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare actor jsonb; recipe public.prisma_plant_catalog%rowtype; ax jsonb;
begin
 actor:=public.prisma_operator_identity(access_key,payload->>'session_key');
 if not coalesce((actor->>'authenticated')::boolean,false) or actor->>'stage' is distinct from 'production'
  or left(coalesce(access_key,''),3)<>'pq_' then raise exception 'Inicia sesión en el enlace de prensistas.';end if;
 if payload->>'operation'='recipe_catalog' then
  return jsonb_build_object('workflow_version',4,'templates',coalesce((select jsonb_agg(jsonb_build_object(
   'key',c.code,'np',split_part(c.code,'/',1),'product',coalesce(nullif(c.details->>'product',''),nullif(split_part(c.code,'/',2),'')))
   order by c.code) from public.prisma_plant_catalog c where c.kind='recipe'),'[]'));
 end if;
 if payload->>'operation' is distinct from 'recipe_template' then raise exception 'Acción no válida.';end if;
 select c.* into recipe from public.prisma_plant_catalog c where c.kind='recipe' and c.code=payload->>'recipe_key';
 if not found then raise exception 'Receta no encontrada.';end if;
 select coalesce(jsonb_object_agg(c.code,jsonb_build_object('lpi',c.details->'lpi','bcm',c.details->'bcm')),'{}') into ax
 from public.prisma_plant_catalog c where c.kind='anilox' and exists(
  select 1 from jsonb_array_elements(coalesce(recipe.details->'stations','[]')) j where j->>'anilox'=c.code);
 return jsonb_build_object('workflow_version',4,'recipe',recipe.details,
  'order',jsonb_build_object('np',split_part(recipe.code,'/',1)),'anilox',ax);
end $$;
revoke all on function public.prisma_operator_recipe_catalog(text,jsonb) from public,anon,authenticated;
grant execute on function public.prisma_operator_recipe_catalog(text,jsonb) to anon,authenticated;

do $$
declare original text; updated text;
begin
 original:=pg_get_functiondef('public.prisma_operator_queue(text,jsonb)'::regprocedure);
 if position('prisma_operator_recipe_catalog' in original)=0 then
  updated:=replace(original,' result:=public.prisma_operator_queue_before_recipes(access_key,payload);',
   ' if payload->>''operation'' in (''recipe_catalog'',''recipe_template'') then
    return public.prisma_operator_recipe_catalog(access_key,payload);
   end if;
   result:=public.prisma_operator_queue_before_recipes(access_key,payload);');
  if updated=original then raise exception 'No se encontró el flujo privado de recetas.';end if;
  execute updated;
 end if;
end $$;
notify pgrst,'reload schema';
commit;
