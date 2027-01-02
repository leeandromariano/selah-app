begin;

-- Insígnia de quem conclui o Especial de Natal (Lucas, 24 capítulos). Quem concede é o banco, não o aplicativo.
alter table private.special_achievements drop constraint special_achievements_key_check;
alter table private.special_achievements add constraint special_achievements_key_check
  check (key in ('begod-estrela-belem', 'natal-lucas-2026'));

-- Os dias marcados são distintos e vão de 1 a 24: 24 itens significa plano completo.
-- A insígnia fica mesmo que depois a pessoa desmarque um dia ou saia do plano.
create function private.award_christmas_plan_achievement() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into private.special_achievements(user_id, key) values (new.user_id, 'natal-lucas-2026') on conflict do nothing;
  return null;
end $$;
alter function private.award_christmas_plan_achievement() owner to postgres;
revoke all on function private.award_christmas_plan_achievement() from public, anon, authenticated, service_role;

create trigger christmas_plan_achievement
  after insert or update of completed_days on public.reading_plan_enrollments
  for each row when (new.plan_id = 'natal-lucas-2026' and cardinality(new.completed_days) = 24)
  execute function private.award_christmas_plan_achievement();

-- Quem já tinha concluído antes desta migração.
insert into private.special_achievements(user_id, key)
select user_id, 'natal-lucas-2026' from public.reading_plan_enrollments
where plan_id = 'natal-lucas-2026' and cardinality(completed_days) = 24
on conflict do nothing;

commit;

-- Faz a API enxergar as funções novas na hora.
notify pgrst, 'reload schema';
