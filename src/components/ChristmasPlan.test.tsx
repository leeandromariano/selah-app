import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { HomeReadingPlans } from './ReadingPlans'
import { createReadingPlansRepository } from '../reading/plansRepository'
import type { PlanEnrollment } from '../reading/plansRepository'
import { christmasVerses, releasedDays, unlockAt } from '../reading/christmas'
import { dayChapters, formatChapters, plans } from '../reading/plans'
import { reportBibleView } from '../bible/fums'

vi.mock('../bible/fums', () => ({ reportBibleView: vi.fn().mockResolvedValue(undefined) }))

const joined: PlanEnrollment = { plan: 'natal-lucas-2026', started_on: '2026-12-01', completed_days: [1] }
function server(initial: PlanEnrollment[] = []) {
  let rows = [...initial]
  const rpc = vi.fn(async (name: string, args?: Record<string, unknown>) => {
    if (name === 'reading_plans_mine') return { data: rows, error: null }
    if (name === 'reading_plan_join') { rows = [{ ...joined, completed_days: [] }]; return { data: rows[0], error: null } }
    if (name === 'reading_plan_set_day') { rows = [{ ...rows[0], completed_days: [...rows[0].completed_days, args!.p_day as number] }]; return { data: rows[0], error: null } }
    return { data: null, error: { message: 'x' } }
  })
  return { rpc, repo: createReadingPlansRepository({ rpc } as never) }
}
// terceiro dia, depois das 9h
const thirdDay = () => unlockAt(3) + 60000

describe('Especial de Natal: liberação', () => {
  it('abre um capítulo por dia às 9h de Brasília, de 1º a 24 de dezembro', () => {
    expect(releasedDays(Date.parse('2026-12-01T08:59:59-03:00'))).toBe(0)
    expect(releasedDays(Date.parse('2026-12-01T09:00:00-03:00'))).toBe(1)
    expect(releasedDays(Date.parse('2026-12-02T08:59:59-03:00'))).toBe(1)
    expect(releasedDays(Date.parse('2026-12-02T09:00:00-03:00'))).toBe(2)
    expect(releasedDays(Date.parse('2026-12-24T09:00:00-03:00'))).toBe(24)
    expect(releasedDays(Date.parse('2027-01-15T12:00:00-03:00'))).toBe(24)
  })
  it('é Lucas, um capítulo por dia, com um versículo destaque em cada', () => {
    expect(plans['natal-lucas-2026'].days).toBe(24)
    expect(formatChapters(dayChapters('natal-lucas-2026', 1))).toBe('Lucas 1')
    expect(formatChapters(dayChapters('natal-lucas-2026', 24))).toBe('Lucas 24')
    expect(christmasVerses).toHaveLength(24)
  })
})

describe('Especial de Natal: destaque na página inicial', () => {
  it('vem antes dos outros planos e, antes de dezembro, avisa quando começa', async () => {
    const { repo, rpc } = server()
    render(<HomeReadingPlans repo={repo} now={() => Date.parse('2026-11-30T15:00:00-03:00')} />)
    const title = await screen.findByRole('heading', { name: 'A história de Jesus' })
    expect(title.compareDocumentPosition(screen.getByRole('heading', { name: /Leia a Bíblia em/ })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.getByText('O primeiro capítulo abre em 1º de dezembro, às 9h.')).toBeVisible()
    await userEvent.setup().click(screen.getByRole('button', { name: 'Participar do especial' }))
    expect(rpc).toHaveBeenCalledWith('reading_plan_join', { p_plan: 'natal-lucas-2026' })
    const calendar = await screen.findByRole('list', { name: 'Calendário do especial' })
    expect(within(calendar).getAllByRole('button').every(button => (button as HTMLButtonElement).disabled)).toBe(true)
    expect(screen.queryByRole('link', { name: /Ler Lucas/ })).not.toBeInTheDocument()
  })
  it('mostra a leitura pendente, mantém os dias futuros trancados e marca como lido', async () => {
    const { repo, rpc } = server([joined])
    render(<HomeReadingPlans repo={repo} now={thirdDay} />)
    expect(await screen.findByRole('link', { name: 'Ler Lucas 2' })).toHaveAttribute('href', expect.stringMatching(/\/lucas\/2$/))
    expect(screen.getByRole('button', { name: /Dia 3, Lucas 3: liberado/ })).toBeEnabled()
    expect(screen.getByRole('button', { name: /Dia 4, Lucas 4: abre em 4 de dezembro/ })).toBeDisabled()
    expect(screen.getByText(/Lucas 4 abre em 4 de dezembro, às 9h/)).toBeVisible()
    await userEvent.setup().click(screen.getByRole('button', { name: 'Marcar como lido' }))
    expect(rpc).toHaveBeenCalledWith('reading_plan_set_day', { p_plan: 'natal-lucas-2026', p_day: 2, p_done: true })
    expect(await screen.findByRole('button', { name: /Dia 2, Lucas 2: lido/ })).toBeVisible()
  })
  it('busca o versículo destaque na API, registra a exibição e mostra o crédito', async () => {
    const chapterDetails = vi.fn().mockResolvedValue({ verses: [{ number: 10, endNumber: 11, text: '  Texto fictício do   destaque. ' }], copyright: 'Crédito fictício.', fumsToken: 'token-ficticio' })
    const { repo } = server([joined])
    render(<HomeReadingPlans repo={repo} now={thirdDay} source={{ translations: [], chapter: async () => [], chapterDetails }} />)
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Compartilhar o versículo destaque' }))
    expect(chapterDetails).toHaveBeenCalledWith(expect.objectContaining({ book: 'lucas', chapter: 2 }))
    expect(await screen.findByText('Texto fictício do destaque.')).toBeVisible()
    expect(screen.getByText('Lucas 2:10-11')).toBeVisible()
    expect(screen.getByText(/Crédito fictício/)).toBeVisible()
    expect(reportBibleView).toHaveBeenCalledWith('token-ficticio')
    expect(screen.getByRole('button', { name: 'Compartilhar no Instagram' })).toBeVisible()
  })
  it('se a Bíblia falhar, avisa e permite tentar de novo', async () => {
    const { repo } = server([joined])
    render(<HomeReadingPlans repo={repo} now={thirdDay} source={{ translations: [], chapter: async () => [], chapterDetails: vi.fn().mockRejectedValue(Error('429')) }} />)
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Compartilhar o versículo destaque' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível carregar o versículo')
    expect(screen.getByRole('button', { name: 'Compartilhar o versículo destaque' })).toBeEnabled()
  })
  it('sai do destaque depois da temporada', async () => {
    const { repo } = server()
    render(<HomeReadingPlans repo={repo} now={() => Date.parse('2027-01-02T12:00:00-03:00')} />)
    await screen.findByRole('heading', { name: /Leia a Bíblia em/ })
    expect(screen.queryByRole('heading', { name: 'A história de Jesus' })).not.toBeInTheDocument()
  })
})
