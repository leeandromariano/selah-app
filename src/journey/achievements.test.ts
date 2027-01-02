import { describe, expect, it, vi } from 'vitest'
import { createAchievementsRepository, parseAchievements } from './achievements'

const rpcOf = (data: unknown, error: unknown = null) => vi.fn(() => ({ abortSignal: () => Promise.resolve({ data, error }) }))

describe('insígnias especiais', () => {
  it('aceita a insígnia conhecida e rejeita chaves desconhecidas, repetidas ou datas inválidas', () => {
    expect(parseAchievements([{ key: 'begod-estrela-belem', earned_at: '2026-12-04T10:00:00Z' }])).toHaveLength(1)
    expect(() => parseAchievements([{ key: 'outra', earned_at: '2026-12-04T10:00:00Z' }])).toThrow()
    expect(() => parseAchievements([{ key: 'begod-estrela-belem', earned_at: 'ontem' }])).toThrow()
    const dup = { key: 'begod-estrela-belem', earned_at: '2026-12-04T10:00:00Z' }
    expect(() => parseAchievements([dup, dup])).toThrow()
    expect(() => parseAchievements(null)).toThrow()
  })
  it('chama as funções certas do servidor', async () => {
    const rpc = rpcOf([{ key: 'begod-estrela-belem', earned_at: '2026-12-04T10:00:00Z' }])
    const repo = createAchievementsRepository({ rpc } as never)
    await repo.award('begod-estrela-belem')
    expect(rpc).toHaveBeenCalledWith('award_my_special_achievement', { p_key: 'begod-estrela-belem' })
    await repo.list()
    expect(rpc).toHaveBeenLastCalledWith('get_my_special_achievements', {})
  })
  it('propaga o erro do servidor', async () => {
    const repo = createAchievementsRepository({ rpc: rpcOf(null, new Error('falhou')) } as never)
    await expect(repo.list()).rejects.toThrow('falhou')
  })
})
