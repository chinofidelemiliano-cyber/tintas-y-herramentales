begin;
create table if not exists public.prisma_engineering_workspaces (
 user_id uuid not null references auth.users(id) on delete cascade,
 area text not null check(area in ('calculations','operations')),
 document jsonb not null check(jsonb_typeof(document)='object' and octet_length(document::text)<=500000),
 revision integer not null default 1,
 primary key(user_id,area)
);
alter table public.prisma_engineering_workspaces enable row level security;
revoke all on public.prisma_engineering_workspaces from public,anon,authenticated;

create or replace function public.prisma_engineering_workspace(payload jsonb) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare
 owner_id uuid:=auth.uid();
 area_name text:=payload->>'area';
 expected integer;
 patched jsonb;
 item public.prisma_engineering_workspaces%rowtype;
begin
 perform public.prisma_authorize();
 if owner_id is null or area_name is null or area_name not in ('calculations','operations') then
  raise exception 'Área de ingeniería no válida.';
 end if;
 if area_name='operations' and not public.prisma_has_permission(owner_id,'production') then
  raise exception 'No tienes permiso para planeación industrial.';
 end if;
 if area_name='calculations' and not(
  public.prisma_has_permission(owner_id,'inventory') or public.prisma_has_permission(owner_id,'production')
  or public.prisma_has_permission(owner_id,'preparation') or public.prisma_has_permission(owner_id,'catalog')
 ) then raise exception 'No tienes permiso para las calculadoras.';end if;
 if payload->>'operation'='read' then
  select * into item from public.prisma_engineering_workspaces where user_id=owner_id and area=area_name;
  return jsonb_build_object('revision',coalesce(item.revision,0),'document',coalesce(item.document,'{}'));
 end if;
 if payload->>'operation' is distinct from 'save' or jsonb_typeof(payload->'document') is distinct from 'object' then
  raise exception 'No se pudo validar el registro de ingeniería.';
 end if;
 expected:=(payload->>'revision')::integer;
 patched:=payload->'document';
 if expected=0 then
  insert into public.prisma_engineering_workspaces(user_id,area,document)
  values(owner_id,area_name,patched) on conflict do nothing returning * into item;
 else
  update public.prisma_engineering_workspaces set document=patched,revision=revision+1
  where user_id=owner_id and area=area_name and revision=expected returning * into item;
 end if;
 if not found then raise exception 'Otro equipo guardó cambios. Recarga el módulo antes de volver a guardar.';end if;
 return jsonb_build_object('revision',item.revision,'document',item.document);
end $$;
revoke all on function public.prisma_engineering_workspace(jsonb) from public,anon,authenticated;
grant execute on function public.prisma_engineering_workspace(jsonb) to authenticated;
notify pgrst,'reload schema';
commit;
