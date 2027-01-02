import type { SupabaseClient } from '@supabase/supabase-js'
import type { ConsistencyStatus } from '../consistency/repository'
import { civilDate } from '../consistency/calendar.ts'

export type ReaderRankSort = 'streak' | 'best_streak' | 'total_days' | 'devotionals' | 'games' | 'last_active'

export type ReaderRank = {
  username: string | null
  current_streak: number
  best_streak: number
  total_days: number
  total_devotionals: number
  games_answered: number
  last_active_at: string | null
  status: ConsistencyStatus
}

export type ReadersRanking = {
  server_today: string
  time_zone: string
  total_readers: number
  completed_today: number
  matched_readers: number
  page: number
  size: number
  readers: ReaderRank[]
}

export function createReadersRankingRepository(client: Pick<SupabaseClient, 'rpc'>) {
  return {
    async list(sort: ReaderRankSort = 'streak', search = '', page = 0, size = 25): Promise<ReadersRanking> {
      const normalized = search.trim().replace(/^@/, '').toLowerCase()
      if (!/^[a-z0-9_]{0,24}$/.test(normalized) || !Number.isInteger(page) || page < 0 || page > 1000000 || !Number.isInteger(size) || size < 1 || size > 100) throw Error('Consulta inválida. Use parte de um username válido.')
      const { data, error } = await client.rpc('get_owner_readers_ranking', { p_sort: sort, p_search: normalized, p_page: page, p_size: size }).abortSignal(AbortSignal.timeout(12000))
      if (error) throw error
      const v = data as ReadersRanking
      if (!v || !civilDate(v.server_today) || v.time_zone !== 'America/Sao_Paulo' || v.page !== page || v.size !== size
        || ![v.total_readers, v.completed_today, v.matched_readers].every(n => Number.isSafeInteger(n) && n >= 0)
        || v.completed_today > v.total_readers || v.matched_readers > v.total_readers
        || !Array.isArray(v.readers) || v.readers.length > size
        || v.readers.some(r =>
          (r.username !== null && !/^[a-z][a-z0-9_]{2,23}$/.test(r.username))
          || ![r.current_streak, r.best_streak, r.total_days, r.total_devotionals, r.games_answered].every(n => Number.isSafeInteger(n) && n >= 0)
          || r.current_streak > r.best_streak || r.best_streak > r.total_days
          || (r.last_active_at !== null && typeof r.last_active_at !== 'string')
          || !['empty', 'completed_today', 'pending_today', 'interrupted'].includes(r.status)
        )) throw Error('Resposta de ranking inválida')
      return {
        server_today: v.server_today, time_zone: v.time_zone,
        total_readers: v.total_readers, completed_today: v.completed_today,
        matched_readers: v.matched_readers, page, size,
        readers: v.readers.map(r => ({
          username: r.username,
          current_streak: r.current_streak,
          best_streak: r.best_streak,
          total_days: r.total_days,
          total_devotionals: r.total_devotionals,
          games_answered: r.games_answered,
          last_active_at: r.last_active_at,
          status: r.status,
        })),
      }
    },
  }
}
