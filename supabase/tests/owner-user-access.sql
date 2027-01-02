-- Somente local. Tudo é desfeito no final (inclusive a troca temporária do proprietário).
\set ON_ERROR_STOP on
begin;
create temp table access_checks(label text);
grant insert on access_checks to authenticated, anon;
create function pg_temp.ok(value boolean, label text) returns void language plpgsql as $$
begin if value is distinct from true then raise exception 'FAIL: %', label; end if; insert into pg_temp.access_checks values(label); end $$;
create function pg_temp.rejected(statement text, code text, label text) returns void language plpgsql as $$
begin begin execute statement; exception when others then
  if sqlstate = code then insert into pg_temp.access_checks values(label); return; end if; raise; end;
  raise exception 'FAIL: expected rejection: %', label; end $$;
create function pg_temp.account(tag text) returns uuid language plpgsql as $$
declare who uuid := gen_random_uuid();
begin
  insert into auth.users(id, email, email_confirmed_at, raw_user_meta_data) values(who, tag || '-' || who::text || '@example.invalid', now(),
    jsonb_build_object('username', left(tag || '_' || replace(who::text, '-', ''), 20), 'whatsapp', '+5511999990000'));
  return who;
end $$;
create function pg_temp.act(who uuid) returns void language plpgsql as $$
begin perform set_config('request.jwt.claims', json_build_object('sub', who, 'role', 'authenticated')::text, true); end $$;

delete from private.app_owner;
select pg_temp.account('acown') as owner_id \gset
select pg_temp.account('acbad') as bad_id \gset
select pg_temp.account('acgood') as good_id \gset
insert into private.app_owner(user_id) values (:'owner_id');
insert into auth.sessions(id, user_id, created_at, updated_at) values (gen_random_uuid(), :'bad_id', now(), now()), (gen_random_uuid(), :'good_id', now(), now());

select pg_temp.ok(not has_function_privilege('anon', 'public.get_owner_users(text,text,integer,integer)', 'EXECUTE') and not has_function_privilege('anon', 'public.owner_block_user(uuid,text)', 'EXECUTE'), 'anonymous cannot list or block');
select pg_temp.ok(not has_table_privilege('authenticated', 'private.user_blocks', 'SELECT'), 'block table is private');
select pg_temp.ok(has_function_privilege('anon', 'public.coram_request_guard()', 'EXECUTE') and has_function_privilege('service_role', 'public.coram_request_guard()', 'EXECUTE'), 'guard runs for every API role');
select pg_temp.ok(exists(select 1 from pg_db_role_setting s join pg_roles r on r.oid = s.setrole where r.rolname = 'authenticator' and s.setconfig @> array['pgrst.db_pre_request=public.coram_request_guard']), 'guard is installed in the API');

-- leitor comum não enxerga e-mails nem bloqueia ninguém
select pg_temp.act(:'good_id');
set local role authenticated;
select pg_temp.rejected('select public.get_owner_users()', '42501', 'reader cannot list e-mails');
select pg_temp.rejected(format('select public.owner_block_user(%L, %L)', :'bad_id', 'motivo qualquer'), '42501', 'reader cannot block');
select pg_temp.rejected(format('select public.owner_unblock_user(%L)', :'bad_id'), '42501', 'reader cannot unblock');
reset role;

select pg_temp.act(:'owner_id');
set local role authenticated;
select pg_temp.ok((public.get_owner_users('acbad-')->'items'->0->>'email') like 'acbad-%@example.invalid', 'owner finds account by e-mail');
select pg_temp.ok(not (public.get_owner_users('acbad-')->'items'->0 ?| array['phone', 'encrypted_password', 'raw_user_meta_data', 'whatsapp']), 'no phone, password or metadata');
select pg_temp.rejected(format('select public.owner_block_user(%L, %L)', :'owner_id', 'tentativa'), '22023', 'owner cannot be blocked');
select pg_temp.rejected(format('select public.owner_block_user(%L, %L)', :'bad_id', '  '), '22023', 'reason is required');
select pg_temp.rejected($q$select public.owner_block_user(gen_random_uuid(), 'motivo')$q$, '22023', 'unknown account');
select pg_temp.rejected($q$select public.get_owner_users('', 'todos')$q$, '22023', 'invalid filter');
select public.owner_block_user(:'bad_id', 'Comentários ofensivos (fictício)');
select pg_temp.ok((public.get_owner_users('acbad-', 'blocked')->'items'->0) @> '{"blocked":true,"reason":"Comentários ofensivos (fictício)"}', 'blocked account is listed with reason');
reset role;
select pg_temp.ok((select banned_until > now() + interval '100 years' from auth.users where id = :'bad_id'), 'login service sees the ban');
select pg_temp.ok(not exists(select 1 from auth.sessions where user_id = :'bad_id') and exists(select 1 from auth.sessions where user_id = :'good_id'), 'only the blocked sessions end');

select pg_temp.act(:'bad_id');
select pg_temp.rejected('select public.coram_request_guard()', '42501', 'blocked account is refused on every request');
select pg_temp.act(:'good_id');
select public.coram_request_guard();
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select public.coram_request_guard();
select pg_temp.ok(true, 'other readers and visitors keep working');

select pg_temp.act(:'owner_id');
set local role authenticated;
select public.owner_unblock_user(:'bad_id');
select pg_temp.ok((public.get_owner_users('acbad-')->'items'->0) @> '{"blocked":false,"reason":null}', 'unblock restores the account');
reset role;
select pg_temp.act(:'bad_id');
select public.coram_request_guard();
select pg_temp.ok((select count(*) = 2 from private.user_block_audit where user_id = :'bad_id'), 'block and unblock are audited');

select count(*) as access_sql_checks from access_checks \gset
rollback;
\echo :access_sql_checks owner user access SQL checks passed; ROLLBACK complete.
