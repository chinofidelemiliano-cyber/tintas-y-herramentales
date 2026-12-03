begin;
create table if not exists public.prisma_receipt_photos(
 movement_id bigint primary key references public.prisma_movements(id) on delete cascade,
 photo text not null
);
alter table public.prisma_receipt_photos enable row level security;
revoke all on public.prisma_receipt_photos from public,anon,authenticated;

create or replace function public.prisma_receipt_photo(lot_id bigint, movement_id bigint default null) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
begin
 perform public.prisma_authorize();
 if not(public.prisma_has_permission(auth.uid(),'inventory') or public.prisma_has_permission(auth.uid(),'movements')) then
  raise exception 'No tienes permiso para ver fotos de inventario.';
 end if;
 return coalesce((select jsonb_build_object('photo',p.photo,'date',m.date)
  from public.prisma_movements m join public.prisma_receipt_photos p on p.movement_id=m.id
  where m.lot_id=$1 and ($2 is null or m.id=$2)
  order by m.date desc,m.id desc limit 1),'{}'::jsonb);
end $$;
revoke all on function public.prisma_receipt_photo(bigint,bigint) from public,anon,authenticated;
grant execute on function public.prisma_receipt_photo(bigint,bigint) to authenticated;

do $$
declare original text; updated text;
begin
 original:=pg_get_functiondef('public.prisma_action_internal(text,jsonb)'::regprocedure);
 if position('prisma_receipt_photos' in original)=0 then
  updated:=replace(original,$old$(b->>'purchase_price_kg')::numeric);$old$,$new$(b->>'purchase_price_kg')::numeric) returning id into oid;$new$);
  if updated=original then raise exception 'Falta instalar el cambio de compras por garrafón.';end if;
  original:=updated;
  updated:=replace(original,$old$values(lid,b->>'type',amount,l.cost_kg,d,reason);
  end if;$old$,$new$values(lid,b->>'type',amount,l.cost_kg,d,reason) returning id into oid;
  end if;
  if nullif(b->>'receipt_photo','') is not null then
   if b->>'type'<>'in' then raise exception 'Solo los ingresos admiten fotos.';end if;
   perform public.prisma_check_incident_photo(b->>'receipt_photo');
   insert into public.prisma_receipt_photos(movement_id,photo) values(oid,b->>'receipt_photo');
  end if;$new$);
  if updated=original then raise exception 'La función de ingresos no coincide con la versión esperada.';end if;
  execute updated;
 end if;
end $$;
notify pgrst,'reload schema';
commit;
