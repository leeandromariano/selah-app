import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { HomeReadingPlans } from './ReadingPlans'
import { createReadingPlansRepository } from '../reading/plansRepository'
import type { PlanEnrollment } from '../reading/plansRepository'
import { proverbsReleased, proverbsThemes, proverbsUnlockAt } from '../reading/proverbs'
import { dayChapters, formatChapters } from '../reading/plans'

const joined: PlanEnrollment = { plan: 'proverbios-31-dias', started_on: '2027-01-01', completed_days: [1] }
function server(initial: PlanEnrollment[] = []) {
  let rows = [...initial]
  const rpc = vi.fn(async (name: string) => {
    if (name === 'reading_plans_mine') return { data: rows, error: null }
    if (name === 'reading_plan_join') { rows = [{ ...joined, completed_days: [] }]; return { data: rows[0], error: null } }
    return { data: null, error: { message: 'x' } }
  })
  return { rpc, repo: createReadingPlansRepository({ rpc } as never) }
}

describe('plano de férias em Provérbios', () => {
  it('abre um capítulo por dia às 7h de Brasília, de 1º a 31 de janeiro', () => {
    expect(proverbsReleased(Date.parse('2027-01-01T06:59:59-03:00'))).toBe(0)
    expect(proverbsReleased(Date.parse('2027-01-01T07:00:00-03:00'))).toBe(1)
    expect(proverbsReleased(Date.parse('2027-01-02T06:59:59-03:00'))).toBe(1)
    expect(proverbsReleased(Date.parse('2027-01-31T07:00:00-03:00'))).toBe(31)
    expect(proverbsReleased(Date.parse('2027-03-01T12:00:00-03:00'))).toBe(31)
    expect(formatChapters(dayChapters('proverbios-31-dias', 31))).toBe('Provérbios 31')
    expect(proverbsThemes).toHaveLength(31)
  })
  it('é o destaque da página inicial depois do Natal e tranca os dias futuros', async () => {
    const { repo, rpc } = server()
    render(<HomeReadingPlans repo={repo} now={() => Date.parse('2026-12-31T15:00:00-03:00')} />)
    expect(await screen.findByRole('heading', { name: 'Sabedoria para o Ano Novo' })).toBeVisible()
    expect(screen.queryByRole('heading', { name: 'A história de Jesus' })).not.toBeInTheDocument()
    await userEvent.setup().click(screen.getByRole('button', { name: 'Participar do plano' }))
    expect(rpc).toHaveBeenCalledWith('reading_plan_join', { p_plan: 'proverbios-31-dias' })
    const calendar = await screen.findByRole('list', { name: 'Calendário do plano de férias' })
    expect(within(calendar).getAllByRole('button').every(button => (button as HTMLButtonElement).disabled)).toBe(true)
  })
  it('mostra a leitura pendente do dia', async () => {
    const { repo } = server([joined])
    render(<HomeReadingPlans repo={repo} now={() => proverbsUnlockAt(3) + 60000} />)
    expect(await screen.findByRole('link', { name: 'Ler Provérbios 2' })).toHaveAttribute('href', expect.stringMatching(/\/proverbios\/2$/))
  })
})
