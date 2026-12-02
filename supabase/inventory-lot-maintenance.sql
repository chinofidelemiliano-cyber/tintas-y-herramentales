begin;
alter table public.prisma_lots add column if not exists archived_at timestamptz;

create table if not exists public.prisma_lot_maintenance_history(
 id bigint generated always as identity primary key,
 lot_id bigint not null references public.prisma_lots(id),
 action text not null check(action in ('adjust','archive','restore')),
 reason text not null,
 before_value jsonb not null,
 after_value jsonb not null,
 actor uuid not null references auth.users(id),
 recorded_at timestamptz not null default now()
);
alter table public.prisma_lot_maintenance_history enable row level security;
revoke all on public.prisma_lot_maintenance_history from public,anon,authenticated;

-- Real inventory returns reopen their original lot to keep stock and movements consistent.
create or replace function public.prisma_reactivate_lot_on_return() returns trigger
language plpgsql set search_path=public,pg_temp as $$
begin
 if old.archived_at is not null and new.grams>old.grams then new.archived_at:=null;end if;
 return new;
end $$;
revoke all on function public.prisma_reactivate_lot_on_return() from public,anon,authenticated;
do $$begin
 if not exists(select 1 from pg_trigger where tgname='prisma_reactivate_lot_on_return' and tgrelid='public.prisma_lots'::regclass) then
  create trigger prisma_reactivate_lot_on_return before update of grams on public.prisma_lots
   for each row execute function public.prisma_reactivate_lot_on_return();
 end if;
end $$;

create or replace function public.prisma_maintain_lot(payload jsonb) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare old_lot public.prisma_lots%rowtype; updated public.prisma_lots%rowtype; op text:=payload->>'operation';
 reason text:=trim(coalesce(payload->>'reason','')); desired numeric; delta numeric; movement_day date;
begin
 perform public.prisma_require_permission('inventory');
 perform public.prisma_require_permission('movements');
 if op not in ('adjust','archive','restore') or op is null then raise exception 'Operación no válida.';end if;
 if length(reason) not between 1 and 250 then raise exception 'Indica el motivo del cambio.';end if;
 perform pg_advisory_xact_lock(104202611);
 select * into old_lot from public.prisma_lots where id=(payload->>'id')::bigint for update;
 if not found then raise exception 'Lote no encontrado.';end if;
 if (payload->>'expected_grams')::numeric is distinct from old_lot.grams
  or (payload->>'expected_archived_at')::timestamptz is distinct from old_lot.archived_at then raise exception 'El lote cambió. Actualiza y vuelve a abrirlo.';end if;
 if op='restore' then
  if old_lot.archived_at is null then raise exception 'El lote ya está activo.';end if;
  update public.prisma_lots set archived_at=null where id=old_lot.id returning * into updated;
 else
  if old_lot.archived_at is not null then raise exception 'Reactiva el lote antes de modificarlo.';end if;
  if op='archive' then
   if old_lot.grams<0 then raise exception 'Corrige el saldo negativo antes de archivar.';end if;
   if exists(select 1 from public.prisma_ink_reservations where lot_id=old_lot.id) then raise exception 'El lote tiene reservas. Libéralas antes de archivar.';end if;
   desired:=0;
  else
   if coalesce(payload->>'grams','') !~ '^[0-9]{1,12}([.][0-9]{1,3})?$' then raise exception 'Captura un saldo válido.';end if;
   desired:=(payload->>'grams')::numeric;
  end if;
  delta:=desired-old_lot.grams;
  if delta<>0 then
   movement_day:=public.prisma_date(public.prisma_today()::text);
   insert into public.prisma_movements(lot_id,type,grams,cost_kg,date,reason)
    values(old_lot.id,case when delta>0 then 'in' else 'out' end,abs(delta),old_lot.cost_kg,movement_day,
     case when op='archive' then 'Baja de lote · ' else 'Corrección de inventario · ' end||reason);
  end if;
  update public.prisma_lots set grams=desired,archived_at=case when op='archive' then clock_timestamp() end
   where id=old_lot.id returning * into updated;
 end if;
 insert into public.prisma_lot_maintenance_history(lot_id,action,reason,before_value,after_value,actor)
 values(old_lot.id,op,reason,to_jsonb(old_lot),to_jsonb(updated),auth.uid());
 return jsonb_build_object('id',updated.id,'grams',updated.grams,'archived_at',updated.archived_at);
end $$;
revoke all on function public.prisma_maintain_lot(jsonb) from public,anon,authenticated;
grant execute on function public.prisma_maintain_lot(jsonb) to authenticated;

do $$
declare original text; updated text; target regprocedure;
begin
 original:=pg_get_functiondef('public.prisma_state_internal()'::regprocedure);
 if position('pl.archived_at' in original)=0 and position('select l.*,p.name' in original)=0 then
  updated:=replace(original,'l.cost_kg,l.grams,p.name','l.cost_kg,l.grams,l.archived_at,p.name');
  updated:=replace(updated,'pl.cost_kg,pl.grams,p.name','pl.cost_kg,pl.grams,pl.archived_at,p.name');
  if updated=original then raise exception 'La proyección de lotes requiere revisión.';end if;
  execute updated;
 end if;
 for target in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname='public' and p.proname like 'prisma_order_clock%' and p.prosrc like '%Completa las solicitudes de Pantone antes de finalizar la preparación.%'
 loop
  original:=pg_get_functiondef(target);
  updated:=regexp_replace(original,$pattern$if exists\(select 1 from public\.prisma_pantone_requests where order_id=r\.id and status='pending'\) then raise exception 'Completa las solicitudes de Pantone antes de finalizar la preparación\.';[[:space:]]*end if;$pattern$,'');
  if updated=original then raise exception 'No se pudo quitar la validación anterior de Pantone.';end if;
  execute updated;
 end loop;
end $$;

notify pgrst,'reload schema';
commit;
