-- Somente local. Tudo é desfeito no final.
\set ON_ERROR_STOP on
begin;
create temp table christmas_checks(label text);
create function pg_temp.ok(value boolean, label text) returns void language plpgsql as $$
begin if value is distinct from true then raise exception 'FAIL: %', label; end if; insert into pg_temp.christmas_checks values(label); end $$;
create function pg_temp.released(at text) returns integer language sql as $$
  select private.reading_plan_released('natal-lucas-2026', (at || '-03')::timestamptz) $$;

select pg_temp.ok(pg_temp.released('2026-11-30 23:59:59') = 0, 'nothing before december');
select pg_temp.ok(pg_temp.released('2026-12-01 08:59:59') = 0, 'nothing before 9am on day one');
select pg_temp.ok(pg_temp.released('2026-12-01 09:00:00') = 1, 'chapter one at 9am');
select pg_temp.ok(pg_temp.released('2026-12-02 08:59:59') = 1, 'chapter two waits for 9am');
select pg_temp.ok(pg_temp.released('2026-12-02 09:00:00') = 2, 'chapter two at 9am');
select pg_temp.ok(pg_temp.released('2026-12-24 09:00:00') = 24, 'last chapter on christmas eve');
select pg_temp.ok(pg_temp.released('2027-03-01 12:00:00') = 24, 'never beyond 24');
select pg_temp.ok(private.reading_plan_released('biblia-1-ano', now()) = 365, 'other plans have no lock');
set local time zone 'Pacific/Auckland';
select pg_temp.ok(pg_temp.released('2026-12-01 09:00:00') = 1 and pg_temp.released('2026-12-01 08:59:59') = 0, 'session time zone is irrelevant');
set local time zone 'UTC';
select pg_temp.ok(not has_function_privilege('authenticated', 'private.reading_plan_released(text,timestamptz)', 'EXECUTE'), 'helper is not an API');

create temp table christmas_reader as select gen_random_uuid() as who;
grant select on christmas_reader to authenticated;
insert into auth.users(id, email, raw_user_meta_data) select who, 'natal-' || who::text || '@example.invalid',
  jsonb_build_object('username', 'natal_' || left(replace(who::text, '-', ''), 16), 'whatsapp', '+5511999990000') from christmas_reader;
select set_config('request.jwt.claims', json_build_object('sub', who, 'role', 'authenticated')::text, true) from christmas_reader;
set local role authenticated;
create temp table christmas_join as select public.reading_plan_join('natal-lucas-2026') as item;
reset role;
select pg_temp.ok((select item ->> 'started_on' = '2026-12-01' and item -> 'completed_days' = '[]'::jsonb from christmas_join), 'same calendar for every reader');

-- Marcar um dia ainda fechado é recusado, seja qual for a data em que o teste roda.
do $$
declare v_open integer := private.reading_plan_released('natal-lucas-2026', now()); v_blocked boolean := false;
begin
  perform set_config('role', 'authenticated', true);
  if v_open < 24 then
    begin perform public.reading_plan_set_day('natal-lucas-2026', v_open + 1, true);
    exception when sqlstate '22023' then v_blocked := true; end;
  else v_blocked := true; end if;
  if v_open >= 1 then perform public.reading_plan_set_day('natal-lucas-2026', 1, true); end if;
  -- desmarcar nunca é bloqueado
  perform public.reading_plan_set_day('natal-lucas-2026', 24, false);
  perform set_config('role', 'postgres', true);
  perform pg_temp.ok(v_blocked, 'locked chapter cannot be marked');
end $$;

select count(*) as christmas_sql_checks from christmas_checks \gset
rollback;
\echo :christmas_sql_checks christmas SQL checks passed; ROLLBACK complete.
