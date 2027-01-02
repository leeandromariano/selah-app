begin;

-- Painel OWNER: contas com e-mail e bloqueio de usuários indesejados.
-- Só o proprietário consulta ou bloqueia. O bloqueio não apaga nada e pode ser desfeito.
create table private.user_blocks (
  user_id uuid primary key references auth.users(id) on delete cascade,
  blocked_by uuid not null,
  reason text not null check (length(btrim(reason)) between 3 and 300),
  blocked_at timestamptz not null default clock_timestamp()
);
create table private.user_block_audit (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  actor_id uuid not null,
  action text not null check (action in ('block', 'unblock')),
  reason text,
  happened_at timestamptz not null default clock_timestamp()
);
alter table private.user_blocks enable row level security;
alter table private.user_block_audit enable row level security;
revoke all on private.user_blocks, private.user_block_audit from public, anon, authenticated, service_role;

create function public.get_owner_users(p_search text default '', p_status text default '', p_page integer default 0, p_size integer default 25)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_search text := lower(btrim(coalesce(p_search, '')));
  v_status text := coalesce(p_status, '');
  v_result jsonb;
begin
  perform private.owner_identity();
  if p_page is null or p_page < 0 or p_page > 1000000 or p_size is null or p_size < 1 or p_size > 100
    or length(v_search) > 254 or v_status not in ('', 'active', 'blocked') then
    raise exception 'Invalid user query' using errcode = '22023';
  end if;
  with accounts as materialized (
    select u.id, n.username, u.email,
      (u.created_at at time zone 'America/Sao_Paulo')::date as created_on,
      (u.last_sign_in_at at time zone 'America/Sao_Paulo')::date as last_sign_in_on,
      coalesce(u.banned_until > clock_timestamp(), false) as blocked,
      b.reason, (b.blocked_at at time zone 'America/Sao_Paulo')::date as blocked_on,
      exists (select 1 from private.app_owner o where o.user_id = u.id) as is_owner,
      exists (select 1 from private.admin_users a where a.user_id = u.id) as is_admin,
      u.created_at
    from auth.users u
    left join public.account_usernames n on n.user_id = u.id
    left join private.user_blocks b on b.user_id = u.id
    where u.deleted_at is null and not coalesce(u.is_anonymous, false)
  ), filtered as materialized (
    select * from accounts
    where (v_status = '' or blocked = (v_status = 'blocked'))
      and (v_search = '' or strpos(lower(coalesce(email, '')), v_search) > 0 or strpos(coalesce(username, ''), ltrim(v_search, '@')) > 0)
  ), page as (
    select id, username, email, created_on, last_sign_in_on, blocked,
      case when blocked then reason end as reason, case when blocked then blocked_on end as blocked_on, is_owner, is_admin
    from filtered order by created_at desc, id limit p_size offset (p_page::bigint * p_size)
  )
  select jsonb_build_object(
    'total', (select count(*) from accounts),
    'blocked', (select count(*) from accounts where blocked),
    'matched', (select count(*) from filtered), 'page', p_page, 'size', p_size,
    'items', coalesce((select jsonb_agg(to_jsonb(page)) from page), '[]'::jsonb)) into v_result;
  return v_result;
end $$;

create function public.owner_block_user(p_user uuid, p_reason text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_owner uuid := private.owner_identity(); v_reason text := btrim(coalesce(p_reason, ''));
begin
  if p_user is null or length(v_reason) < 3 or length(v_reason) > 300 then raise exception 'Informe o motivo do bloqueio.' using errcode = '22023'; end if;
  if p_user = v_owner or exists (select 1 from private.app_owner where user_id = p_user) then
    raise exception 'A conta do proprietário não pode ser bloqueada.' using errcode = '22023';
  end if;
  -- data distante em vez de "infinity", que o serviço de login não interpreta
  update auth.users set banned_until = timestamptz '2999-01-01 00:00:00+00' where id = p_user and deleted_at is null;
  if not found then raise exception 'Conta não encontrada.' using errcode = '22023'; end if;
  insert into private.user_blocks (user_id, blocked_by, reason) values (p_user, v_owner, v_reason)
    on conflict (user_id) do update set blocked_by = excluded.blocked_by, reason = excluded.reason, blocked_at = clock_timestamp();
  -- encerra as sessões: os aparelhos conectados não conseguem renovar o acesso
  delete from auth.sessions where user_id = p_user;
  insert into private.user_block_audit (user_id, actor_id, action, reason) values (p_user, v_owner, 'block', v_reason);
end $$;

create function public.owner_unblock_user(p_user uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_owner uuid := private.owner_identity();
begin
  update auth.users set banned_until = null where id = p_user and deleted_at is null;
  if not found then raise exception 'Conta não encontrada.' using errcode = '22023'; end if;
  delete from private.user_blocks where user_id = p_user;
  insert into private.user_block_audit (user_id, actor_id, action) values (p_user, v_owner, 'unblock');
end $$;

alter function public.get_owner_users(text, text, integer, integer) owner to postgres;
alter function public.owner_block_user(uuid, text) owner to postgres;
alter function public.owner_unblock_user(uuid) owner to postgres;
revoke all on function public.get_owner_users(text, text, integer, integer), public.owner_block_user(uuid, text), public.owner_unblock_user(uuid) from public, anon, authenticated, service_role;
grant execute on function public.get_owner_users(text, text, integer, integer), public.owner_block_user(uuid, text), public.owner_unblock_user(uuid) to authenticated;

-- Efeito imediato: roda antes de cada pedido à API de dados. Sem isto, quem já estava conectado seguiria usando o app até
-- o acesso expirar (cerca de 1 hora). Fica em public, com execução para os três papéis, porque a API a chama em todo pedido.
-- Para desfazer: alter role authenticator reset pgrst.db_pre_request; notify pgrst, 'reload config';
create function public.coram_request_guard() returns void
language plpgsql stable security definer set search_path = '' as $$
declare v_user uuid := auth.uid();
begin
  if v_user is not null and exists (select 1 from auth.users u where u.id = v_user and u.banned_until > clock_timestamp()) then
    raise exception 'Conta bloqueada.' using errcode = '42501';
  end if;
end $$;
alter function public.coram_request_guard() owner to postgres;
revoke all on function public.coram_request_guard() from public;
grant execute on function public.coram_request_guard() to anon, authenticated, service_role;
alter role authenticator set pgrst.db_pre_request = 'public.coram_request_guard';

commit;

notify pgrst, 'reload config';
notify pgrst, 'reload schema';
