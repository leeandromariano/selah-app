-- Somente local. Tudo é desfeito no final.
\set ON_ERROR_STOP on
begin;
create temp table plan_streak_checks(label text);
grant insert on plan_streak_checks to authenticated;
create function pg_temp.ok(value boolean, label text) returns void language plpgsql as $$
begin if value is distinct from true then raise exception 'FAIL: %', label; end if; insert into pg_temp.plan_streak_checks values(label); end $$;
create function pg_temp.today() returns date language sql as $$ select (clock_timestamp() at time zone 'America/Sao_Paulo')::date $$;
create function pg_temp.reader(tag text) returns uuid language plpgsql as $$
declare who uuid := gen_random_uuid();
begin
  insert into auth.users(id, email, email_confirmed_at, raw_user_meta_data) values(who, tag || '-' || who::text || '@example.invalid', now(),
    jsonb_build_object('username', left(tag || '_' || replace(who::text, '-', ''), 20), 'whatsapp', '+5511999990000'));
  return who;
end $$;
create function pg_temp.act(who uuid) returns void language plpgsql as $$
begin perform set_config('request.jwt.claims', json_build_object('sub', who, 'role', 'authenticated')::text, true); end $$;
create function pg_temp.mine() returns jsonb language plpgsql as $$
declare r jsonb; begin set local role authenticated; r := public.get_my_consistency(); reset role; return r; end $$;

select pg_temp.reader('plano') as a \gset
select pg_temp.reader('outro') as b \gset
select pg_temp.act(:'a');
set local role authenticated;
select public.reading_plan_join('biblia-1-ano');
select public.reading_plan_set_day('biblia-1-ano', 1, true);
reset role;

select pg_temp.ok((select read_on = pg_temp.today() from public.reading_plan_day_reads where user_id = :'a' and day = 1), 'marking a day records the date');
create temp table one as select pg_temp.mine() as v;
select pg_temp.ok((select v->>'current_streak' = '1' and v->>'status' = 'completed_today' and v->>'total_days' = '1' and v->>'total_plan_reads' = '1' and v->>'total_devotionals' = '0' from one), 'plan reading alone starts the streak');
select pg_temp.ok((select exists(select 1 from jsonb_array_elements(v->'days') d where d->>'date' = pg_temp.today()::text and d->>'plan_reads' = '1' and d->>'completions' = '0') from one), 'calendar shows the plan reading apart from devotionals');

-- outro leitor não enxerga as datas deste
select pg_temp.act(:'b');
set local role authenticated;
select pg_temp.ok((select count(*) = 0 from public.reading_plan_day_reads), 'rows are private to their reader');
select pg_temp.ok(not has_table_privilege('authenticated', 'public.reading_plan_day_reads', 'INSERT') and not has_table_privilege('authenticated', 'public.reading_plan_day_reads', 'UPDATE') and not has_table_privilege('authenticated', 'public.reading_plan_day_reads', 'DELETE'), 'no direct writes');
reset role;

-- mesmo dia com devocional e plano: um dia só na ofensiva
select pg_temp.act(:'a');
insert into public.devotional_completions(user_id, source_devotional_id, revision, completed_at, completed_day)
  values(:'a', gen_random_uuid(), 1, clock_timestamp(), pg_temp.today());
create temp table both_kinds as select pg_temp.mine() as v;
select pg_temp.ok((select v->>'current_streak' = '1' and v->>'total_days' = '1' and v->>'total_devotionals' = '1' and v->>'total_plan_reads' = '1' from both_kinds), 'devotional and plan reading on one day count once');

-- ontem só plano + hoje só devocional = 2 dias seguidos (a data de ontem entra direto, como se tivesse sido marcada ontem)
update public.reading_plan_day_reads set read_on = pg_temp.today() - 1 where user_id = :'a' and day = 1;
create temp table yesterday as select pg_temp.mine() as v;
select pg_temp.ok((select v->>'current_streak' = '2' and v->>'total_days' = '2' from yesterday), 'plan yesterday plus devotional today make two days');

-- desmarcar tira o crédito; marcar de novo mantém a data original
select pg_temp.act(:'a');
set local role authenticated;
select public.reading_plan_set_day('biblia-1-ano', 1, false);
reset role;
select pg_temp.ok(not exists(select 1 from public.reading_plan_day_reads where user_id = :'a' and day = 1), 'unmarking removes the date');
set local role authenticated;
select public.reading_plan_set_day('biblia-1-ano', 2, true);
select public.reading_plan_set_day('biblia-1-ano', 2, true);
reset role;
update public.reading_plan_day_reads set read_on = pg_temp.today() - 3 where user_id = :'a' and day = 2;
set local role authenticated;
select public.reading_plan_set_day('biblia-1-ano', 2, true);
reset role;
select pg_temp.ok((select read_on = pg_temp.today() - 3 from public.reading_plan_day_reads where user_id = :'a' and day = 2), 'marking again keeps the original date');

-- sair do plano apaga as datas
set local role authenticated;
select public.reading_plan_leave('biblia-1-ano');
reset role;
select pg_temp.ok(not exists(select 1 from public.reading_plan_day_reads where user_id = :'a'), 'leaving the plan erases the dates');

-- dia ainda fechado no especial de Natal continua recusado e não deixa data
select pg_temp.act(:'b');
set local role authenticated;
select public.reading_plan_join('natal-lucas-2026');
do $$ begin
  begin perform public.reading_plan_set_day('natal-lucas-2026', 24, true); raise exception 'FAIL: day 24 should be locked';
  exception when sqlstate '22023' then null; end;
end $$;
reset role;
select pg_temp.ok(not exists(select 1 from public.reading_plan_day_reads where user_id = :'b' and day = 24), 'locked day leaves no date');

-- quem já estava no plano: só a data da última atividade entra, uma vez
select pg_temp.reader('antigo') as c \gset
insert into public.reading_plan_enrollments(user_id, plan_id, started_on, completed_days, updated_at)
  values(:'c', 'novo-testamento-90-dias', pg_temp.today() - 10, '{1,2,3,5}', (pg_temp.today() - 1)::timestamp at time zone 'America/Sao_Paulo' + interval '12 hours');
insert into public.reading_plan_day_reads (user_id, plan_id, day, read_on)
select e.user_id, e.plan_id, d.day,
  case when d.day = (select max(x) from unnest(e.completed_days) x) then (e.updated_at at time zone 'America/Sao_Paulo')::date end
from public.reading_plan_enrollments e cross join lateral unnest(e.completed_days) as d(day) where e.user_id = :'c';
select pg_temp.ok((select count(*) = 4 and count(read_on) = 1 and max(read_on) = pg_temp.today() - 1 from public.reading_plan_day_reads where user_id = :'c'), 'existing readers keep one dated day and four undated ones');
select pg_temp.act(:'c');
create temp table legacy as select pg_temp.mine() as v;
select pg_temp.ok((select v->>'current_streak' = '1' and v->>'status' = 'pending_today' and v->>'total_plan_reads' = '1' from legacy), 'existing reader gets credit only for the known day');

-- painel do proprietário vê a mesma ofensiva
delete from private.app_owner;
select pg_temp.reader('dono') as o \gset
insert into private.app_owner(user_id) values (:'o');
select pg_temp.act(:'o');
set local role authenticated;
select pg_temp.ok((public.get_owner_community('antigo_')->'readers'->0) @> '{"current_streak":1,"status":"pending_today"}', 'owner panel counts plan reading');
reset role;

select count(*) as plan_streak_sql_checks from plan_streak_checks \gset
rollback;
\echo :plan_streak_sql_checks plan streak SQL checks passed; ROLLBACK complete.
