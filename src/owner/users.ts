import type { SupabaseClient } from '@supabase/supabase-js'
import { civilDate } from '../consistency/calendar.ts'

export type OwnerUser = {
  id: string; username: string | null; email: string | null; created_on: string; last_sign_in_on: string | null
  blocked: boolean; reason: string | null; blocked_on: string | null; is_owner: boolean; is_admin: boolean
}
export type UserFilter = '' | 'active' | 'blocked'
export type OwnerUsers = { total: number; blocked: number; matched: number; page: number; size: number; items: OwnerUser[] }

const count = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0
const uuid = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)
const text = (v: unknown) => v === null || typeof v === 'string'
const date = (v: unknown) => v === null || civilDate(v)

export function createOwnerUsersRepository(client: Pick<SupabaseClient, 'rpc'>) {
  return {
    async list(search = '', status: UserFilter = '', page = 0, size = 25): Promise<OwnerUsers> {
      const normalized = search.trim().toLowerCase()
      if (normalized.length > 254 || !Number.isInteger(page) || page < 0 || page > 1000000 || !Number.isInteger(size) || size < 1 || size > 100) throw Error('Consulta inválida.')
      const { data, error } = await client.rpc('get_owner_users', { p_search: normalized, p_status: status, p_page: page, p_size: size }).abortSignal(AbortSignal.timeout(12000))
      if (error) throw error
      const v = data as OwnerUsers
      if (!v || v.page !== page || v.size !== size || ![v.total, v.blocked, v.matched].every(count) || !Array.isArray(v.items) || v.items.length > size
        || v.items.some(i => !i || !uuid(i.id) || !text(i.username) || !text(i.email) || !civilDate(i.created_on) || !date(i.last_sign_in_on)
          || typeof i.blocked !== 'boolean' || !text(i.reason) || !date(i.blocked_on) || typeof i.is_owner !== 'boolean' || typeof i.is_admin !== 'boolean')) throw new Error('Invalid users response')
      // Projeção explícita: nenhum campo inesperado fica no estado da tela.
      return { total: v.total, blocked: v.blocked, matched: v.matched, page, size, items: v.items.map(i => ({
        id: i.id, username: i.username, email: i.email, created_on: i.created_on, last_sign_in_on: i.last_sign_in_on,
        blocked: i.blocked, reason: i.reason, blocked_on: i.blocked_on, is_owner: i.is_owner, is_admin: i.is_admin })) }
    },
    async block(userId: string, reason: string): Promise<void> {
      const { error } = await client.rpc('owner_block_user', { p_user: userId, p_reason: reason.trim() }).abortSignal(AbortSignal.timeout(12000))
      if (error) throw error
    },
    async unblock(userId: string): Promise<void> {
      const { error } = await client.rpc('owner_unblock_user', { p_user: userId }).abortSignal(AbortSignal.timeout(12000))
      if (error) throw error
    },
  }
}
