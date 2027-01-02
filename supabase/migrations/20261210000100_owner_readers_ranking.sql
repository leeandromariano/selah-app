begin;

-- Ranking rico de leitores para o painel owner: combina ofensiva, devocionais e jogos.
-- Suporta ordenação por qualquer uma das métricas via p_sort.
create function public.get_owner_readers_ranking(
  p_sort text default 'streak',
  p_search text default '',
  p_page integer default 0,
  p_size integer default 25
) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_today date := (clock_timestamp() at time zone 'America/Sao_Paulo')::date;
  v_search text := lower(btrim(coalesce(p_search, '')));
  v_result jsonb;
begin
  perform private.owner_identity();
  if p_page is null or p_page < 0 or p_page > 1000000
    or p_size is null or p_size < 1 or p_size > 100
    or length(v_search) > 24 or v_search !~ '^[a-z0-9_]*$'
    or p_sort not in ('streak', 'best_streak', 'total_days', 'devotionals', 'games', 'last_active') then
    raise exception 'Parâmetros inválidos' using errcode = '22023';
  end if;

  with participants as materialized (
    select u.id, n.username from auth.users u
    left join public.account_usernames n on n.user_id = u.id
    where u.deleted_at is null and not coalesce(u.is_anonymous, false)
  ),
  all_days as (
    select a.user_id, a.day from (
      select c.user_id, c.completed_day as day
      from public.devotional_completions c where c.completed_day <= v_today
      union
      select r.user_id, r.read_on
      from public.reading_plan_day_reads r where r.read_on is not null and r.read_on <= v_today
    ) a join participants p on p.id = a.user_id
  ),
  streak_starts as (
    select user_id, day,
      case when private.keeps_streak(lag(day) over (partition by user_id order by day), day) then 0 else 1 end as starts_run
    from all_days
  ),
  streak_groups as (
    select user_id, day, sum(starts_run) over (partition by user_id order by day) as run
    from streak_starts
  ),
  runs as (
    select user_id, count(*) as length, max(day) as last_day
    from streak_groups group by user_id, run
  ),
  dev_counts as (
    select dc.user_id, count(*) as total
    from public.devotional_completions dc join participants p on p.id = dc.user_id
    group by dc.user_id
  ),
  game_counts as (
    select g.user_id, count(*) as total from (
      select user_id from public.quiz_answers
      union all select user_id from public.claim_answers
      union all select user_id from public.who_answers
      union all select user_id from public.timeline_answers
      union all select user_id from public.verse_attempts
    ) g join participants p on p.id = g.user_id
    group by g.user_id
  ),
  last_acts as (
    select a.user_id, (max(a.ts) at time zone 'America/Sao_Paulo')::date as last_active_at
    from (
      select user_id, completed_at as ts from public.devotional_completions
      union all select user_id, answered_at from public.quiz_answers
      union all select user_id, answered_at from public.claim_answers
      union all select user_id, answered_at from public.who_answers
      union all select user_id, answered_at from public.timeline_answers
      union all select user_id, created_at from public.verse_attempts
    ) a join participants p on p.id = a.user_id
    group by a.user_id
  ),
  metrics as materialized (
    select
      p.id, p.username,
      coalesce(sum(r.length), 0)::bigint as total_days,
      coalesce(max(r.length), 0) as best_streak,
      coalesce(max(r.length) filter (where private.keeps_streak(r.last_day, v_today)), 0) as current_streak,
      case
        when max(r.last_day) = v_today then 'completed_today'
        when private.keeps_streak(max(r.last_day), v_today) then 'pending_today'
        when max(r.last_day) is null then 'empty'
        else 'interrupted'
      end as status,
      coalesce(dvc.total, 0)::bigint as total_devotionals,
      coalesce(gc.total, 0)::bigint as games_answered,
      la.last_active_at
    from participants p
    left join runs r on r.user_id = p.id
    left join dev_counts dvc on dvc.user_id = p.id
    left join game_counts gc on gc.user_id = p.id
    left join last_acts la on la.user_id = p.id
    group by p.id, p.username, dvc.total, gc.total, la.last_active_at
  ),
  filtered as materialized (
    select * from metrics where v_search = '' or strpos(username, v_search) > 0
  ),
  ranked as (
    select username, current_streak, best_streak, total_days, status,
           total_devotionals, games_answered, last_active_at
    from filtered
    order by
      case when p_sort = 'streak'       then current_streak    end desc nulls last,
      case when p_sort = 'best_streak'  then best_streak       end desc nulls last,
      case when p_sort = 'total_days'   then total_days        end desc nulls last,
      case when p_sort = 'devotionals'  then total_devotionals end desc nulls last,
      case when p_sort = 'games'        then games_answered    end desc nulls last,
      case when p_sort = 'last_active'  then last_active_at    end desc nulls last,
      username asc nulls last, id asc
    limit p_size offset (p_page::bigint * p_size)
  )
  select jsonb_build_object(
    'server_today', v_today,
    'time_zone', 'America/Sao_Paulo',
    'total_readers',   (select count(*) from metrics),
    'completed_today', (select count(*) from metrics where status = 'completed_today'),
    'matched_readers', (select count(*) from filtered),
    'page', p_page,
    'size', p_size,
    'readers', coalesce((select jsonb_agg(to_jsonb(ranked)) from ranked), '[]'::jsonb)
  ) into v_result;
  return v_result;
end $$;

alter function public.get_owner_readers_ranking(text, text, integer, integer) owner to postgres;
revoke all on function public.get_owner_readers_ranking(text, text, integer, integer) from public, anon, authenticated, service_role;
grant execute on function public.get_owner_readers_ranking(text, text, integer, integer) to authenticated;

commit;
