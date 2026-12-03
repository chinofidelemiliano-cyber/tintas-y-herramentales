begin;
alter table public.prisma_ink_parameters add column if not exists stabilizer text,
 add column if not exists stabilizer_amount numeric, add column if not exists stabilizer_unit text,
 add column if not exists folio text;
alter table public.prisma_products add column if not exists price_usd_kg numeric check(price_usd_kg>0 and price_usd_kg<1000000000);

create or replace function public.prisma_set_ink_price(payload jsonb) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare amount numeric;
begin
 perform public.prisma_require_permission('catalog');
 if coalesce(payload->>'currency','') not in ('MXN','USD') or coalesce(payload->>'price','') !~ '^[0-9]{1,8}([.][0-9]{1,6})?$' then
  raise exception 'Captura un precio y una moneda válidos.';
 end if;
 amount:=(payload->>'price')::numeric;
 if amount<=0 then raise exception 'El precio debe ser mayor que cero.';end if;
 update public.prisma_products set price_usd_kg=case when payload->>'currency'='USD' then amount end,
  cost_kg=case when payload->>'currency'='MXN' then amount else cost_kg end
  where id=(payload->>'id')::bigint and category='tinta';
 if not found then raise exception 'Tinta no encontrada.';end if;
 return jsonb_build_object('ok',true);
end $$;
revoke all on function public.prisma_set_ink_price(jsonb) from public,anon,authenticated;
grant execute on function public.prisma_set_ink_price(jsonb) to authenticated;

do $$
declare original text; updated text;
begin
 original:=pg_get_functiondef('public.prisma_plant_controls(jsonb)'::regprocedure);
 if position('stabilizer_amount' in original)=0 then
  updated:=replace(original,$old$nullif(trim(payload->>'drying'),'')) is null then raise exception 'Registra al menos un parámetro.';end if;$old$,
   $new$nullif(trim(payload->>'drying'),''),nullif(payload->>'stabilizer_amount','')) is null then raise exception 'Registra un parámetro o una estabilización.';end if;
   if nullif(payload->>'stabilizer_amount','') is not null or coalesce(payload->>'stabilizer','')<>'' then
    if id_value is null or coalesce(payload->>'stabilizer_amount','') !~ '^[0-9]{1,8}([.][0-9]{1,6})?$'
      or coalesce(payload->>'stabilizer_unit','') not in ('g','ml') or coalesce(trim(payload->>'stabilizer'),'')='' then
     raise exception 'Indica el lote, el producto agregado, la cantidad y su unidad.';
    end if;
    if (payload->>'stabilizer_amount')::numeric<=0 then raise exception 'La cantidad agregada debe ser mayor que cero.';end if;
   end if;
   if length(coalesce(payload->>'stabilizer',''))>120 or length(coalesce(payload->>'folio',''))>80 then raise exception 'Revisa el producto agregado o la orden.';end if;$new$);
  if updated=original then raise exception 'La captura de parámetros no coincide con la versión esperada.';end if;
  original:=updated;
  updated:=replace(original,'viscosity_unit,ph,drying,note,actor)','viscosity_unit,ph,drying,note,actor,stabilizer,stabilizer_amount,stabilizer_unit,folio)');
  updated:=replace(updated,$old$nullif(trim(payload->>'note'),''),auth.uid());$old$,$new$nullif(trim(payload->>'note'),''),auth.uid(),
    nullif(trim(payload->>'stabilizer'),''),nullif(payload->>'stabilizer_amount','')::numeric,
    case when nullif(payload->>'stabilizer_amount','') is not null then payload->>'stabilizer_unit' end,nullif(trim(payload->>'folio'),''));$new$);
  if updated=original then raise exception 'El guardado de parámetros no coincide con la versión esperada.';end if;
  original:=updated;
  updated:=replace(original,'round(quantity*sum(c.grams)/sum(c.meters),2) estimated_grams',
   'round(quantity*sum(c.grams)/sum(c.meters),2) estimated_grams,
    coalesce((select sum(greatest(0,l.grams-coalesce((select sum(r.grams) from public.prisma_ink_reservations r where r.lot_id=l.id),0)))
     from public.prisma_lots l where l.product_id=p.id and l.archived_at is null and l.entry_date+l.shelf_days>=today),0) available_grams');
  updated:=replace(updated,'c.meters>0 group by p.code,p.name','c.meters>0 group by p.id,p.code,p.name');
  if updated=original then raise exception 'El estimador instalado no coincide con la versión esperada.';end if;
  execute updated;
 end if;
end $$;
do $$
declare original text; updated text;
begin
 original:=pg_get_functiondef('public.prisma_production_semester(jsonb)'::regprocedure);
 if position('week_anchor' in original)=0 then
  updated:=replace(original,$old$ if coalesce(payload->>'year','')$old$,$new$ if payload ? 'week_anchor' then
  if coalesce(payload->>'week_anchor','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then raise exception 'Selecciona la fecha de la semana.';end if;
  first_day:=date_trunc('week',(payload->>'week_anchor')::date::timestamp)::date;
  end_day:=first_day+7;
  months:=0;
 else
 if coalesce(payload->>'year','')$new$);
  updated:=replace(updated,$old$end_day:=(first_day+make_interval(months=>months))::date;$old$,$new$end_day:=(first_day+make_interval(months=>months))::date;
 end if;$new$);
  if updated=original then raise exception 'El reporte de producción instalado no coincide con la versión esperada.';end if;
  execute updated;
 end if;
end $$;
do $$
declare signature text; original text; updated text;
begin
 foreach signature in array array['public.prisma_production_audit_profiles_internal(jsonb)','public.prisma_production_audit(jsonb)'] loop
  original:=pg_get_functiondef(signature::regprocedure);
  if position('ends_before' in original)>0 then continue;end if;
  updated:=replace(original,'(day+1)::timestamp at time zone zone',
   '(coalesce(nullif(payload->>''ends_before'','''')::date,day+1))::timestamp at time zone zone');
  if updated=original then raise exception 'La bitácora instalada no coincide con la versión esperada.';end if;
  if signature='public.prisma_production_audit(jsonb)' then
   updated:=replace(updated,'begin result:=','begin
    if payload ? ''ends_before'' and ((payload->>''ends_before'')::date-(payload->>''date'')::date is null
      or (payload->>''ends_before'')::date-(payload->>''date'')::date not between 1 and 366) then
     raise exception ''Selecciona un intervalo válido de hasta un año.'';
    end if;
    result:=');
  end if;
  execute updated;
 end loop;
end $$;
notify pgrst,'reload schema';
commit;
