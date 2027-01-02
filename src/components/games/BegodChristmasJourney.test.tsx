import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import BegodChristmasJourney from './BegodChristmasJourney'

describe('Begod: tela', () => {
  it('mostra o painel com as cinco relíquias escondidas, o som e a volta para a Bereia, mesmo sem Canvas', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined) // jsdom não implementa o Canvas
    render(<BegodChristmasJourney />)
    expect(screen.getByRole('region', { name: /Begod: A Jornada da Estrela de Belém/ })).toBeVisible()
    expect(screen.getByRole('list', { name: 'Relíquias: 0 de 5' })).toBeVisible()
    expect(screen.getByRole('link', { name: /Bereia/ })).toHaveAttribute('href', '#bereia')
    expect(screen.getByRole('button', { name: /som/i })).toBeVisible()
    expect(screen.queryByRole('dialog')).toBeNull()
    vi.restoreAllMocks()
  })
})
