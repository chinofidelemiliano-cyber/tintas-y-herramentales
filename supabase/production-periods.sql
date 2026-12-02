begin;
create table if not exists public.prisma_production_periods(
 starts_on date not null,
 ends_before date not null check (ends_before>starts_on),
 records jsonb not null,
 saved_at timestamptz not null default now(),
 saved_by uuid not null references auth.users(id),
 primary key(starts_on,ends_before)
);
alter table public.prisma_production_periods enable row level security;
revoke all on public.prisma_production_periods from public,anon,authenticated;

create or replace function public.prisma_production_semester(payload jsonb) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare
 op text:=payload->>'operation';
 yr integer;
 start_month integer;
 months integer;
 first_day date;
 end_day date;
 history jsonb;
 saved_records jsonb;
 saved_time timestamptz;
begin
 perform public.prisma_require_permission('production_audit');
 if coalesce(payload->>'year','') !~ '^[0-9]{4}$' then raise exception 'Selecciona un año válido.';end if;
 yr:=(payload->>'year')::int;
 if yr not between 2000 and 2100 then raise exception 'Año fuera de rango.';end if;
 if payload ? 'months' then
  if coalesce(payload->>'months','') not in ('1','2','3','4','6','12')
   or coalesce(payload->>'start_month','') !~ '^([1-9]|1[0-2])$' then raise exception 'Selecciona un período válido.';end if;
  months:=(payload->>'months')::int;
  start_month:=(payload->>'start_month')::int;
  if (start_month-1)%months<>0 then raise exception 'El inicio debe coincidir con el calendario del período.';end if;
 else
  if coalesce(payload->>'semester','') not in ('1','2') then raise exception 'Selecciona un semestre.';end if;
  months:=6;
  start_month:=case when payload->>'semester'='1' then 1 else 7 end;
 end if;
 first_day:=make_date(yr,start_month,1);
 end_day:=(first_day+make_interval(months=>months))::date;
 if op='close' then
  perform public.prisma_require_admin();
  if end_day>public.prisma_today() then raise exception 'El período todavía está en curso.';end if;
 elsif op is distinct from 'get' then raise exception 'Acción no válida.';end if;
 if months=6 then
  select s.records,s.saved_at into saved_records,saved_time from public.prisma_production_semesters s where s.starts_on=first_day;
 else
  select s.records,s.saved_at into saved_records,saved_time from public.prisma_production_periods s
   where s.starts_on=first_day and s.ends_before=end_day;
 end if;
 if saved_time is null then
  select coalesce(jsonb_agg(j||jsonb_build_object('report_date',report_date) order by report_date,j->>'folio'),'[]') into history
  from jsonb_array_elements(public.prisma_work_history('{"operation":"list"}')->'records') j
  cross join lateral (select coalesce(((j->>'completed_at')::timestamptz at time zone 'America/Mexico_City')::date,
    (j->>'completed_date')::date) report_date) dates
  where j->>'stage'='production' and report_date>=first_day and report_date<end_day;
  if op='close' then
   if jsonb_array_length(history)=0 then raise exception 'No hay registros de producción en el período.';end if;
   if months=6 then
    insert into public.prisma_production_semesters(starts_on,ends_before,records,saved_by) values(first_day,end_day,history,auth.uid())
     on conflict(starts_on) do nothing;
    select s.records,s.saved_at into saved_records,saved_time from public.prisma_production_semesters s where s.starts_on=first_day;
   else
    insert into public.prisma_production_periods(starts_on,ends_before,records,saved_by) values(first_day,end_day,history,auth.uid())
     on conflict(starts_on,ends_before) do nothing;
    select s.records,s.saved_at into saved_records,saved_time from public.prisma_production_periods s
     where s.starts_on=first_day and s.ends_before=end_day;
   end if;
  end if;
 end if;
 return jsonb_build_object('months',months,'starts_on',first_day,'ends_on',end_day-1,'records',coalesce(saved_records,history,'[]'),
  'closed',saved_time is not null,'saved_at',saved_time,'can_close',end_day<=public.prisma_today());
end $$;
revoke all on function public.prisma_production_semester(jsonb) from public,anon,authenticated;
grant execute on function public.prisma_production_semester(jsonb) to authenticated;
notify pgrst,'reload schema';
commit;
