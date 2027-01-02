import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import BegodChristmasJourney from './BegodChristmasJourney'
import { riddles } from './begod/riddles'
import { supabase } from '../../lib/supabase'

// O desenho e o mapa são trocados por dublês: o herói está sempre ao lado do próximo altar ainda não decifrado.
vi.mock('./begod/render', () => ({ buildItems: () => Array.from({ length: 5 }, (_, index) => ({ kind: 'altar', index, x: 1, y: 1 })), drawScene: () => undefined, loadSprite: async () => null, makeSnow: () => [] }))
vi.mock('./begod/sprites', () => ({ emptyArt: () => ({}), loadArt: async () => ({}) }))
vi.mock('./begod/world', async original => ({ ...await original<typeof import('./begod/world')>(), nearestAltar: (_hero: unknown, solved: boolean[]) => solved.findIndex(done => !done) }))

beforeEach(() => { vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ setTransform: () => undefined } as never) })
afterEach(() => { vi.restoreAllMocks() })

const answer = (result: { data: unknown; error: unknown }) => ({ abortSignal: async () => result }) as never
const saved = answer({ data: [{ key: 'begod-estrela-belem', earned_at: '2026-12-04T15:00:00Z' }], error: null })

type User = ReturnType<typeof userEvent.setup>
async function open(user: User) { await user.click(await screen.findByRole('button', { name: /Decifrar Enigma/ })) }
async function finishJourney(user: User) {
  for (const riddle of riddles) {
    await open(user)
    await user.click(screen.getByRole('button', { name: riddle.options[riddle.correct] }))
    await user.click(screen.getByRole('button', { name: /Seguir jornada|Concluir a jornada/ }))
  }
}

describe('Begod: enigmas e insígnia', () => {
  it('abre o enigma sem nenhuma resposta em foco, também depois de um erro', async () => {
    const user = userEvent.setup(); render(<BegodChristmasJourney />)
    await open(user)
    const card = () => screen.getByRole('dialog').firstElementChild
    expect(card()).toHaveFocus()
    const riddle = riddles[0]
    const wrong = riddle.options.findIndex((_, i) => i !== riddle.correct)
    await user.click(screen.getByRole('button', { name: riddle.options[wrong] }))
    expect(card()).toHaveFocus()
    await user.tab()
    expect(document.activeElement).toHaveClass('begod-option')
  })
  it('se guardar a insígnia falhar, permite tentar de novo sem refazer o jogo', async () => {
    vi.mocked(supabase.rpc).mockReturnValueOnce(answer({ data: null, error: new Error('falhou') })).mockReturnValue(saved)
    const user = userEvent.setup(); render(<BegodChristmasJourney />)
    await finishJourney(user)
    const retry = await screen.findByRole('button', { name: 'Tentar guardar de novo' })
    await act(async () => { await user.click(retry) })
    expect(await screen.findByText('Conquista guardada em Minha Jornada.')).toBeVisible()
    expect(supabase.rpc).toHaveBeenLastCalledWith('award_my_special_achievement', { p_key: 'begod-estrela-belem' })
    expect(screen.queryByRole('button', { name: 'Tentar guardar de novo' })).not.toBeInTheDocument()
  })
})
