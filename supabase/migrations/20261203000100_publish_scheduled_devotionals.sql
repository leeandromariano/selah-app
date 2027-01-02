begin;

-- Devocionais agendados nunca viravam publicados sozinhos: os leitores só enxergam status = 'published', e nada
-- mudava o status quando a data chegava. Esta função publica, no horário, o que está agendado e já venceu.
create or replace function private.publish_due_devotionals(p_now timestamptz default clock_timestamp()) returns integer
language plpgsql security definer set search_path = '' as $$
declare v_count integer;
begin
  update public.devotionals set status = 'published'
    where status = 'scheduled' and publish_at is not null and publish_at <= p_now;
  get diagnostics v_count = row_count;
  return v_count;
end $$;

alter function private.publish_due_devotionals(timestamptz) owner to postgres;
revoke all on function private.publish_due_devotionals(timestamptz) from public, anon, authenticated, service_role;

-- A cada minuto o próprio banco executa a função. No banco local não há pg_cron: o passo é ignorado.
do $cron$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule('selah-publish-scheduled') where exists (select 1 from cron.job where jobname = 'selah-publish-scheduled');
    perform cron.schedule('selah-publish-scheduled', '* * * * *', 'select private.publish_due_devotionals()');
  end if;
end $cron$;

-- Publica agora o que já estava parado com a data vencida.
select private.publish_due_devotionals();

commit;
