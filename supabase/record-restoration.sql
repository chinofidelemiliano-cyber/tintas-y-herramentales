begin;
create table if not exists public.prisma_order_restorations(
 id bigint generated always as identity primary key,
 order_id bigint not null references public.prisma_orders(id),
 reason text not null,actor uuid not null references auth.users(id),restored_at timestamptz not null default now()
);
alter table public.prisma_order_restorations enable row level security;
revoke all on public.prisma_order_restorations from public,anon,authenticated;

create or replace function public.prisma_restore_unstarted_order(payload jsonb) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare entry public.prisma_orders%rowtype; reason_value text:=trim(coalesce(payload->>'reason',''));
begin
 perform public.prisma_require_admin();
 if length(reason_value) not between 1 and 250 then raise exception 'Indica el motivo de la reactivación.';end if;
 perform pg_advisory_xact_lock(104202611);
 select * into entry from public.prisma_orders where id=(payload->>'id')::bigint for update;
 if not found or entry.status<>'cancelled' then raise exception 'Selecciona una orden cancelada.';end if;
 perform public.prisma_date(entry.date::text);
 if entry.started_at is not null or entry.ended_at is not null
  or exists(select 1 from public.prisma_movements where order_id=entry.id)
  or exists(select 1 from public.prisma_press_sheets where order_id=entry.id) then
  raise exception 'Esta orden ya tiene actividad de preparación, producción o inventario y requiere revisión antes de reabrirse.';
 end if;
 update public.prisma_orders set status='draft' where id=entry.id;
 insert into public.prisma_order_restorations(order_id,reason,actor) values(entry.id,reason_value,auth.uid());
 return jsonb_build_object('id',entry.id,'status','draft');
end $$;
revoke all on function public.prisma_restore_unstarted_order(jsonb) from public,anon,authenticated;
grant execute on function public.prisma_restore_unstarted_order(jsonb) to authenticated;

do $$
declare original text; updated text;
begin
 original:=pg_get_functiondef('public.prisma_maintain_lot(jsonb)'::regprocedure);
 if position('Reactivación de lote' in original)=0 then
  updated:=replace(original,'update public.prisma_lots set archived_at=null where id=old_lot.id returning * into updated;',
   $new$desired:=old_lot.grams;
  if nullif(payload->>'grams','') is not null then
   if payload->>'grams' !~ '^[0-9]{1,12}([.][0-9]{1,3})?$' then raise exception 'Captura un saldo válido.';end if;
   desired:=(payload->>'grams')::numeric;
  end if;
  delta:=desired-old_lot.grams;
  if delta<>0 then
   movement_day:=public.prisma_date(public.prisma_today()::text);
   insert into public.prisma_movements(lot_id,type,grams,cost_kg,date,reason)
   values(old_lot.id,case when delta>0 then 'in' else 'out' end,abs(delta),old_lot.cost_kg,movement_day,'Reactivación de lote · '||reason);
  end if;
  update public.prisma_lots set archived_at=null,grams=desired where id=old_lot.id returning * into updated;$new$);
  if updated=original then raise exception 'La reactivación de lotes no coincide con la versión esperada.';end if;
  execute updated;
 end if;
end $$;
notify pgrst,'reload schema';
commit;
