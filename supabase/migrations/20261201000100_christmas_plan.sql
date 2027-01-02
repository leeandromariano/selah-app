begin;

-- Especial de Natal 2026: Lucas em 24 dias. Um capítulo abre por dia, às 9h de Brasília, de 1º a 24 de dezembro.
alter table public.reading_plan_enrollments drop constraint reading_plan_enrollments_plan_id_check;
alter table public.reading_plan_enrollments add constraint reading_plan_enrollments_plan_id_check
  check (plan_id in ('biblia-1-ano', 'novo-testamento-90-dias', 'antigo-testamento-150-dias', 'natal-lucas-2026'));

create or replace function private.reading_plan_days(p_plan text) returns integer
language sql immutable set search_path = '' as $$
  select case p_plan when 'biblia-1-ano' then 365 when 'novo-testamento-90-dias' then 90 when 'antigo-testamento-150-dias' then 150
    when 'natal-lucas-2026' then 24 end
$$;

-- Quantos dias do plano já estão abertos neste instante. Nos outros planos, todos.
create function private.reading_plan_released(p_plan text, p_now timestamptz) returns integer
language sql stable set search_path = '' as $$
  select case
    when p_plan <> 'natal-lucas-2026' then private.reading_plan_days(p_plan)
    when (p_now at time zone 'America/Sao_Paulo') < timestamp '2026-12-01 09:00' then 0
    else least(24, floor(extract(epoch from (p_now at time zone 'America/Sao_Paulo') - timestamp '2026-12-01 09:00') / 86400)::integer + 1)
  end
$$;
alter function private.reading_plan_released(text, timestamptz) owner to postgres;
revoke all on function private.reading_plan_released(text, timestamptz) from public, anon, authenticated, service_role;

-- No especial de Natal o calendário é o mesmo para todos: o início é sempre 1º de dezembro.
create or replace function public.reading_plan_join(p_plan text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v_row public.reading_plan_enrollments;
begin
  if v_user is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if p_plan is null or private.reading_plan_days(p_plan) is null then raise exception 'Plano desconhecido.' using errcode = '22023'; end if;
  insert into public.reading_plan_enrollments (user_id, plan_id, started_on)
    values (v_user, p_plan, case when p_plan = 'natal-lucas-2026' then date '2026-12-01' else (now() at time zone 'America/Sao_Paulo')::date end)
    on conflict (user_id, plan_id) do update set updated_at = now()
    returning * into v_row;
  return private.reading_plan_item(v_row);
end $$;

create or replace function public.reading_plan_set_day(p_plan text, p_day integer, p_done boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v_row public.reading_plan_enrollments; v_days integer := private.reading_plan_days(p_plan);
begin
  if v_user is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if v_days is null or p_day is null or p_day < 1 or p_day > v_days or p_done is null then raise exception 'Dia inválido.' using errcode = '22023'; end if;
  if p_done and p_day > private.reading_plan_released(p_plan, now()) then raise exception 'Este capítulo ainda não foi liberado.' using errcode = '22023'; end if;
  update public.reading_plan_enrollments set updated_at = now(),
    completed_days = case when p_done
      then (select coalesce(array_agg(d order by d), '{}') from (select distinct unnest(completed_days || p_day::smallint) as d) s)
      else array_remove(completed_days, p_day::smallint) end
    where user_id = v_user and plan_id = p_plan returning * into v_row;
  if not found then raise exception 'Entre no plano antes de marcar os dias.' using errcode = '22023'; end if;
  return private.reading_plan_item(v_row);
end $$;

commit;
