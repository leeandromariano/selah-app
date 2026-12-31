begin;

-- Plano de férias: Provérbios em 31 dias. Um capítulo abre por dia, às 7h de Brasília, de 1º a 31 de janeiro de 2027.
alter table public.reading_plan_enrollments drop constraint reading_plan_enrollments_plan_id_check;
alter table public.reading_plan_enrollments add constraint reading_plan_enrollments_plan_id_check
  check (plan_id in ('biblia-1-ano', 'novo-testamento-90-dias', 'antigo-testamento-150-dias', 'natal-lucas-2026', 'proverbios-31-dias'));

create or replace function private.reading_plan_days(p_plan text) returns integer
language sql immutable set search_path = '' as $$
  select case p_plan when 'biblia-1-ano' then 365 when 'novo-testamento-90-dias' then 90 when 'antigo-testamento-150-dias' then 150
    when 'natal-lucas-2026' then 24 when 'proverbios-31-dias' then 31 end
$$;

create or replace function private.reading_plan_released(p_plan text, p_now timestamptz) returns integer
language sql stable set search_path = '' as $$
  select case
    when p_plan = 'natal-lucas-2026' then case
      when (p_now at time zone 'America/Sao_Paulo') < timestamp '2026-12-01 08:00' then 0
      else least(24, floor(extract(epoch from (p_now at time zone 'America/Sao_Paulo') - timestamp '2026-12-01 08:00') / 86400)::integer + 1) end
    when p_plan = 'proverbios-31-dias' then case
      when (p_now at time zone 'America/Sao_Paulo') < timestamp '2027-01-01 07:00' then 0
      else least(31, floor(extract(epoch from (p_now at time zone 'America/Sao_Paulo') - timestamp '2027-01-01 07:00') / 86400)::integer + 1) end
    else private.reading_plan_days(p_plan)
  end
$$;

-- Nos planos com calendário igual para todos, o início é fixo.
create or replace function public.reading_plan_join(p_plan text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v_row public.reading_plan_enrollments;
begin
  if v_user is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if p_plan is null or private.reading_plan_days(p_plan) is null then raise exception 'Plano desconhecido.' using errcode = '22023'; end if;
  insert into public.reading_plan_enrollments (user_id, plan_id, started_on)
    values (v_user, p_plan, case p_plan when 'natal-lucas-2026' then date '2026-12-01' when 'proverbios-31-dias' then date '2027-01-01'
      else (now() at time zone 'America/Sao_Paulo')::date end)
    on conflict (user_id, plan_id) do update set updated_at = now()
    returning * into v_row;
  return private.reading_plan_item(v_row);
end $$;

commit;

notify pgrst, 'reload schema';
