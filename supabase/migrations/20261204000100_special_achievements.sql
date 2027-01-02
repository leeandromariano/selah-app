begin;

-- Insígnias especiais (conquistas de eventos e jogos). Uma por usuário e chave; a chave precisa estar na lista abaixo.
create table private.special_achievements (
  user_id uuid not null references auth.users(id) on delete cascade,
  key text not null check (key in ('begod-estrela-belem')),
  earned_at timestamptz not null default clock_timestamp(),
  primary key (user_id, key)
);
alter table private.special_achievements enable row level security;
revoke all on private.special_achievements from public, anon, authenticated, service_role;
create policy special_achievements_own on private.special_achievements
  for select to authenticated using (user_id = (select auth.uid()));

-- Registra a insígnia (idempotente: a primeira data é mantida) e devolve a lista atual.
create function public.award_my_special_achievement(p_key text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare who uuid := private.journey_identity();
begin
  if p_key is null or p_key not in ('begod-estrela-belem') then
    raise exception 'Unknown achievement' using errcode = '22023';
  end if;
  insert into private.special_achievements(user_id, key) values (who, p_key) on conflict do nothing;
  return public.get_my_special_achievements();
end $$;
alter function public.award_my_special_achievement(text) owner to postgres;
revoke all on function public.award_my_special_achievement(text) from public, anon, authenticated, service_role;
grant execute on function public.award_my_special_achievement(text) to authenticated;

create function public.get_my_special_achievements() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare who uuid := private.journey_identity();
begin
  return coalesce((select jsonb_agg(jsonb_build_object('key', a.key, 'earned_at', a.earned_at) order by a.earned_at)
    from private.special_achievements a where a.user_id = who), '[]'::jsonb);
end $$;
alter function public.get_my_special_achievements() owner to postgres;
revoke all on function public.get_my_special_achievements() from public, anon, authenticated, service_role;
grant execute on function public.get_my_special_achievements() to authenticated;

commit;
