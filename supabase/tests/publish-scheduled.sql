-- Somente local. Tudo é desfeito no final.
\set ON_ERROR_STOP on
begin;
create temp table pub_checks(label text);
create function pg_temp.ok(value boolean, label text) returns void language plpgsql as $$
begin if value is distinct from true then raise exception 'FAIL: %', label; end if; insert into pg_temp.pub_checks values(label); end $$;
create function pg_temp.dev(st text, at timestamptz) returns uuid language plpgsql as $$
declare v_id uuid := gen_random_uuid(); v_author uuid := gen_random_uuid();
begin
  insert into auth.users(id, email, email_confirmed_at, raw_user_meta_data) values(v_author, 'pub-' || v_author::text || '@example.invalid', now(),
    jsonb_build_object('username', left('pub_' || replace(v_author::text, '-', ''), 20), 'whatsapp', '+5511999990000'));
  insert into public.devotionals(id, title, bible_reference, bible_text, content, reflection_question, status, publish_at, author_id)
    values(v_id, 'Teste ' || st, 'Jo 1:1', 'No princípio era o Verbo.', 'Texto.', 'Pergunta?', st, at, v_author);
  return v_id;
end $$;

select pg_temp.dev('scheduled', now() - interval '1 minute') as due \gset
select pg_temp.dev('scheduled', now() + interval '1 hour') as future \gset
select pg_temp.dev('draft', null) as draft \gset

select pg_temp.ok(private.publish_due_devotionals() >= 1, 'due devotional is published');
select pg_temp.ok((select status = 'published' from public.devotionals where id = :'due'), 'due scheduled becomes published');
select pg_temp.ok((select status = 'scheduled' from public.devotionals where id = :'future'), 'future scheduled stays scheduled');
select pg_temp.ok((select status = 'draft' from public.devotionals where id = :'draft'), 'draft is untouched');
select pg_temp.ok((select publish_at < now() from public.devotionals where id = :'due'), 'publish date is kept');
select pg_temp.ok(private.publish_due_devotionals() = 0, 'running again changes nothing');
select private.publish_due_devotionals(now() + interval '2 hours') as later \gset
select pg_temp.ok(:later >= 1, 'a run after its time publishes it');
select pg_temp.ok((select status = 'published' from public.devotionals where id = :'future'), 'future one is published once its time comes');
select pg_temp.ok(not has_function_privilege('authenticated', 'private.publish_due_devotionals(timestamptz)', 'EXECUTE')
  and not has_function_privilege('anon', 'private.publish_due_devotionals(timestamptz)', 'EXECUTE'), 'readers cannot run it');

select count(*) as pub_sql_checks from pub_checks \gset
rollback;
\echo :pub_sql_checks scheduled publishing SQL checks passed; ROLLBACK complete.
