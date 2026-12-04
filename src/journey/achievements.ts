import type { SupabaseClient } from '@supabase/supabase-js'

// Insígnias especiais de eventos e jogos, guardadas na conta (aparecem em "Minhas Conquistas").
export const specialAchievements = {
  'begod-estrela-belem': { name: 'Guardião da Estrela', how: 'Decifrou os cinco enigmas do Begod no Natal de 2026' },
  'natal-lucas-2026': { name: 'História de Jesus', how: 'Concluiu os 24 capítulos de Lucas no plano de leitura de 1º a 24 de dezembro de 2026' },
} as const
export type AchievementKey = keyof typeof specialAchievements
export type EarnedAchievement = { key: AchievementKey; earned_at: string }

export function parseAchievements(value: unknown): EarnedAchievement[] {
  if (!Array.isArray(value) || value.length > 50) throw Error('Invalid achievements')
  const seen = new Set<string>()
  return value.map(item => {
    const v = item as EarnedAchievement
    if (!v || !(v.key in specialAchievements) || seen.has(v.key) || typeof v.earned_at !== 'string' || Number.isNaN(Date.parse(v.earned_at))) throw Error('Invalid achievements')
    seen.add(v.key)
    return { key: v.key, earned_at: v.earned_at }
  })
}

export function createAchievementsRepository(client: Pick<SupabaseClient, 'rpc'>) {
  async function request(name: string, args = {}) {
    const { data, error } = await client.rpc(name, args).abortSignal(AbortSignal.timeout(12000))
    if (error) throw error
    return parseAchievements(data)
  }
  return {
    list: () => request('get_my_special_achievements'),
    award: (key: AchievementKey) => request('award_my_special_achievement', { p_key: key }),
  }
}
