begin;
create table if not exists public.prisma_ink_supplier_planning(
 supplier text primary key,
 lead_days integer not null check(lead_days between 1 and 365)
);
alter table public.prisma_ink_supplier_planning enable row level security;
revoke all on public.prisma_ink_supplier_planning from public,anon,authenticated;
alter table public.prisma_ink_planning add column if not exists lead_override integer check(lead_override between 1 and 365),
 add column if not exists safety_stock_grams numeric check(safety_stock_grams between 0 and 1000000000);

create or replace function public.prisma_ink_stock_targets(reference_day date)
returns table(product_id bigint,consumed numeric,peak_day numeric,lead_days integer,supplier_days integer,
 lead_override integer,review_days integer,safety_days integer,safety_stock_grams numeric,
 safety_grams numeric,minimum numeric,middle numeric,maximum numeric,available_grams numeric)
language sql stable set search_path=public,pg_temp as $$
 with window_days as (select public.prisma_plant_history_days(reference_day) days),
 daily_usage as (
  select u.product_id,u.day,sum(u.grams) grams from (
   select c.product_id,c.day,c.grams from window_days w
   cross join lateral public.prisma_plant_ink_consumption(reference_day-(w.days-1)) c
   union all
   select l.product_id,m.date,m.grams from window_days w join public.prisma_movements m
     on m.date>=reference_day-(w.days-1)
    join public.prisma_lots l on l.id=m.lot_id
    where m.type='out' and m.order_id is null and m.reason like 'Preparación Pantone %'
  ) u where u.day<=reference_day group by u.product_id,u.day
 ), demand as (
  select d.product_id,sum(d.grams) grams,max(d.grams) peak from daily_usage d group by d.product_id
 ), reservations as (
  select r.lot_id,sum(r.grams) grams from public.prisma_ink_reservations r group by r.lot_id
 ), usable as (
  select l.product_id,sum(greatest(l.grams-coalesce(r.grams,0),0)) grams from public.prisma_lots l
  left join reservations r on r.lot_id=l.id
  where l.archived_at is null and l.entry_date+l.shelf_days>=reference_day group by l.product_id
 ), inputs as (
  select p.id,coalesce(d.grams,0) consumed,coalesce(d.peak,0) peak,
   coalesce(s.lead_override,case when s.lead_days<>7 then s.lead_days end,v.lead_days,7) lead,
   v.lead_days supplier_days,coalesce(s.lead_override,case when s.lead_days<>7 then s.lead_days end) override_days,
   coalesce(s.review_days,14) review,coalesce(s.safety_days,3) safety_days,s.safety_stock_grams,
   coalesce(d.grams,0)/w.days average,coalesce(a.grams,0) available
  from public.prisma_products p cross join window_days w
  left join demand d on d.product_id=p.id left join usable a on a.product_id=p.id
  left join public.prisma_ink_planning s on s.product_id=p.id
  left join public.prisma_ink_supplier_planning v on v.supplier=lower(trim(p.provider))
  where p.category='tinta' and p.code not like 'MIX-PANTONE-%'
 ), level as (
  select i.*,coalesce(i.safety_stock_grams,i.average*i.safety_days) reserve_grams,
   greatest(i.average*i.lead,i.peak) replenishment_demand from inputs i
 )
 select id,consumed,peak,lead,supplier_days,override_days,review,safety_days,safety_stock_grams,ceil(reserve_grams/1000)*1000,
  ceil((replenishment_demand+reserve_grams)/1000)*1000,
  ceil((replenishment_demand+reserve_grams+average*review/2)/1000)*1000,
  ceil((replenishment_demand+reserve_grams+average*review)/1000)*1000,available
 from level;
$$;
revoke all on function public.prisma_ink_stock_targets(date) from public,anon,authenticated;

create or replace function public.prisma_ink_supplier_settings(payload jsonb) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare supplier_key text:=lower(trim(payload->>'provider'));
 lead text:=nullif(payload->>'lead_days','');
 safety text:=nullif(payload->>'safety_kg','');
begin
 perform public.prisma_require_permission('inventory');
 if payload->>'operation'='list' then
  return jsonb_build_object('levels',coalesce((select jsonb_agg(to_jsonb(t)) from public.prisma_ink_stock_targets(public.prisma_today()) t),'[]'));
 end if;
 perform public.prisma_require_permission('catalog');
 if lead is not null and lead !~ '^[1-9][0-9]{0,2}$' then raise exception 'Captura días de entrega válidos.';end if;
 if payload->>'operation'='provider' then
  if not exists(select 1 from public.prisma_products where category='tinta' and lower(trim(provider))=supplier_key) or lead is null then
   raise exception 'Selecciona un proveedor e indica sus días de entrega.';
  end if;
  insert into public.prisma_ink_supplier_planning(supplier,lead_days) values(supplier_key,lead::int)
   on conflict(supplier) do update set lead_days=excluded.lead_days;
 elsif payload->>'operation'='ink' then
  if safety is not null and safety !~ '^[0-9]{1,7}([.][0-9]{1,3})?$' then raise exception 'Captura una cantidad de seguridad válida.';end if;
  perform public.prisma_plant_controls((payload-'lead_days')||jsonb_build_object('operation','ink_settings','lead_days',7));
  update public.prisma_ink_planning set lead_override=lead::int,safety_stock_grams=safety::numeric*1000
   where product_id=(payload->>'id')::bigint;
 else raise exception 'Operación no válida.';end if;
 return jsonb_build_object('ok',true);
end $$;
revoke all on function public.prisma_ink_supplier_settings(jsonb) from public,anon,authenticated;
grant execute on function public.prisma_ink_supplier_settings(jsonb) to authenticated;

do $$
declare original text; updated text;
begin
 original:=pg_get_functiondef('public.prisma_queue_plant_alerts()'::regprocedure);
 if position('prisma_ink_stock_targets' in original)=0 then
  updated:=regexp_replace(original,'from usage u join public.prisma_products p on p.id=u.product_id.*?where u.daily>0 and s.ordered_at is null and coalesce\(l.balance,0\)<=ceil\(u.daily\*\(coalesce\(s.lead_days,7\)\+coalesce\(s.safety_days,3\)\)/1000\)\*1000',
   'from public.prisma_ink_stock_targets(day_value) u join public.prisma_products p on p.id=u.product_id
    left join public.prisma_ink_planning s on s.product_id=p.id
    where u.minimum>0 and s.ordered_at is null and u.available_grams<=u.minimum','s');
  if updated=original then raise exception 'La consulta de alertas no coincide con la versión esperada.';end if;
  execute updated;
 end if;
end $$;
notify pgrst,'reload schema';
commit;
