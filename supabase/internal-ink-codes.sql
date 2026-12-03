begin;
alter table public.prisma_products add column if not exists internal_code text;
create unique index if not exists prisma_products_internal_code_idx on public.prisma_products(internal_code) where internal_code is not null;

create or replace function public.prisma_assign_internal_ink_code() returns trigger
language plpgsql set search_path=public,pg_temp as $$
declare
 supplier text;
 color_name text;
 supplier_code text;
 color_code text;
 base_code text;
begin
 if tg_op='UPDATE' and old.internal_code is not null then
  new.internal_code:=old.internal_code;
  return new;
 end if;
 new.internal_code:=null;
 if new.category is distinct from 'tinta' then return new;end if;

 supplier:=trim(regexp_replace(translate(upper(new.provider),'ÁÉÍÓÚÜÑ','AEIOUUN'),'[^A-Z]+',' ','g'));
 color_name:=trim(regexp_replace(translate(upper(new.name),'ÁÉÍÓÚÜÑ','AEIOUUN'),'[^A-Z0-9]+',' ','g'));
 supplier_code:=case supplier
  when 'GRAPHIC' then 'GRP'
  when 'INKOLOR' then 'INK'
  when 'NATURAL INK' then 'NI'
  when 'NATURAL INKS' then 'NI'
  when 'PREPARACION INTERNA' then 'PI'
  else case when supplier like '% %' then
   (select string_agg(left(token,1),'' order by position) from unnest(string_to_array(supplier,' ')) with ordinality as words(token,position))
   else left(supplier,3) end
 end;
 color_code:=case when color_name ~ '^PANTONE [0-9]+' then 'P'||substring(color_name from '^PANTONE ([0-9]+)')
  else left(coalesce(substring(color_name from '\m(AMARILLO|AZUL|BLANCO|NEGRO|ROJO|VERDE|NARANJA|MAGENTA|CIAN|CYAN|VIOLETA|MORADO|ROSA|GRIS|CAFE|DORADO|PLATA|TRANSPARENTE)\M'),
   nullif(split_part(color_name,' ',1),''),'TIN'),3) end;
 base_code:='ID'||coalesce(nullif(supplier_code,''),'SP')||color_code;
 perform pg_advisory_xact_lock(120220261);
 new.internal_code:=case when exists(select 1 from public.prisma_products where internal_code=base_code)
  then base_code||'-'||new.id else base_code end;
 return new;
end $$;
revoke all on function public.prisma_assign_internal_ink_code() from public,anon,authenticated;
create or replace trigger prisma_assign_internal_ink_code
before insert or update of internal_code,category on public.prisma_products
for each row execute function public.prisma_assign_internal_ink_code();

do $$
declare ink_id bigint;
begin
 for ink_id in select id from public.prisma_products where category='tinta' and internal_code is null order by id loop
  update public.prisma_products set internal_code=null where id=ink_id;
 end loop;
end $$;
notify pgrst,'reload schema';
commit;
