begin;
create table if not exists public.prisma_recipe_source_photos(
 recipe_key text not null,
 source_name text not null,
 photo text not null,
 primary key(recipe_key,source_name)
);
alter table public.prisma_recipe_source_photos enable row level security;
revoke all on public.prisma_recipe_source_photos from public,anon,authenticated;

create or replace function public.prisma_recipe_source_photos(recipe_key text) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
begin
 perform public.prisma_require_permission('production');
 return coalesce((select jsonb_agg(p.photo order by p.source_name) from public.prisma_recipe_source_photos p where p.recipe_key=$1),'[]');
end $$;
revoke all on function public.prisma_recipe_source_photos(text) from public,anon,authenticated;
grant execute on function public.prisma_recipe_source_photos(text) to authenticated;

do $$
declare original text; updated text;
begin
 original:=pg_get_functiondef('public.prisma_operator_recipe_catalog(text,jsonb)'::regprocedure);
 if position('has_source' in original)=0 then
  updated:=replace(original,$old$'key',c.code,'np'$old$,$new$'key',c.code,'has_source',exists(select 1 from public.prisma_recipe_source_photos p where p.recipe_key=c.code),'np'$new$);
  updated:=replace(updated,$old$ if payload->>'operation' is distinct from 'recipe_template'$old$,
   $new$ if payload->>'operation'='recipe_source' then
   return jsonb_build_object('workflow_version',4,'photos',coalesce((select jsonb_agg(p.photo order by p.source_name)
    from public.prisma_recipe_source_photos p where p.recipe_key=payload->>'recipe_key'),'[]'));
  end if;
  if payload->>'operation' is distinct from 'recipe_template'$new$);
  if updated=original then raise exception 'No se encontró el catálogo privado de recetas.';end if;
  execute updated;
 end if;
 original:=pg_get_functiondef('public.prisma_operator_queue(text,jsonb)'::regprocedure);
 updated:=replace(original,$old$('recipe_catalog','recipe_template')$old$,$new$('recipe_catalog','recipe_template','recipe_source')$new$);
 if updated=original and position('recipe_source' in original)=0 then raise exception 'No se encontró el enlace de recetas.';end if;
 execute updated;
end $$;
notify pgrst,'reload schema';
commit;
