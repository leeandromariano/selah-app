begin;

-- Especial de Natal: cada capítulo de Lucas passa a abrir às 8h de Brasília (antes, 9h).
-- Só muda o horário de corte; a função mantém o mesmo contrato e as mesmas permissões.
create or replace function private.reading_plan_released(p_plan text, p_now timestamptz) returns integer
language sql stable set search_path = '' as $$
  select case
    when p_plan <> 'natal-lucas-2026' then private.reading_plan_days(p_plan)
    when (p_now at time zone 'America/Sao_Paulo') < timestamp '2026-12-01 08:00' then 0
    else least(24, floor(extract(epoch from (p_now at time zone 'America/Sao_Paulo') - timestamp '2026-12-01 08:00') / 86400)::integer + 1)
  end
$$;

commit;
