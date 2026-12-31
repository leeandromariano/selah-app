import { fireEvent, render, screen } from '@testing-library/react'
import { existsSync, readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { seasonArt, seasonScreen, showSnowfall } from '../config/seasonalTheme'
import { SnowfallOverlay } from './SnowfallOverlay'
import { SnowToggle } from './SnowToggle'

// o tema fica desligado fora do Natal; aqui ele é ligado para continuar testando a neve e o botão
vi.mock('../config/seasonalTheme', async importOriginal => ({ ...await importOriginal<typeof import('../config/seasonalTheme')>(), CHRISTMAS_THEME_ENABLED: true }))

const motion = (reduced: boolean) => vi.stubGlobal('matchMedia', () => ({ matches: reduced, addEventListener: () => {}, removeEventListener: () => {} }))
afterEach(() => vi.unstubAllGlobals())

describe('tema de Natal', () => {
  it('vale só para Início, Devocionais, Bíblia e Minha Jornada', () => {
    expect(['inicio', 'historico', 'leitura/abc', 'leitura/abc/retomar', 'biblia', 'biblia/nvt/lucas/2', 'minha-jornada'].map(page => seasonScreen(page, true)))
      .toEqual(['inicio', 'devocionais', 'devocionais', 'devocionais', 'biblia', 'biblia', 'jornada'])
    for (const page of ['login', 'cadastro', 'perfil', 'configuracoes', 'bereia', 'bereia/quiz', 'plano-de-leitura', 'admin', 'owner', 'publicador', 'privacidade']) expect(seasonScreen(page, true)).toBeUndefined()
  })
  it('a neve cai somente na tela inicial e pode ser desligada sozinha', () => {
    expect(showSnowfall('inicio', true, true)).toBe(true)
    for (const page of ['historico', 'biblia', 'minha-jornada', 'bereia']) expect(showSnowfall(page, true, true)).toBe(false)
    expect(showSnowfall('inicio', true, false)).toBe(false)
    expect(showSnowfall('inicio', false, true)).toBe(false)
  })
  it('desligado, volta à identidade original: nenhuma tela marcada e as artes padrão', () => {
    expect(seasonScreen('inicio', false)).toBeUndefined()
    expect(seasonArt('/home/flame.webp', 'lanterna', false)).toBe('/home/flame.webp')
    expect(seasonArt('/home/flame.webp', 'lanterna', true)).toBe('/natal/v2/lanterna.webp')
  })
  it('as artes originais continuam no projeto e as de Natal existem', () => {
    for (const name of ['flame', 'palavra', 'biblia']) expect(existsSync(`public/home/${name}.webp`)).toBe(true)
    for (const name of ['lanterna', 'estrela', 'livro', 'presenca', 'biblia', 'ramo', 'chama', 'presente', 'floco', 'orbe', 'flocos', 'neve-card']) expect(existsSync(`public/natal/v2/${name}.webp`)).toBe(true)
  })
  it('os estilos do tema não alcançam telas sem a marca da temporada', () => {
    const css = readFileSync('src/seasonal/christmas-theme.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/@media[^{]*\{/g, '')
    const selectors = [...css.matchAll(/(?:^|\})\s*([^{}]+)\{/g)].map(match => match[1].trim())
    expect(selectors.length).toBeGreaterThan(15)
    expect(selectors.filter(selector => !selector.includes('.app[data-season') && !/^\.(season-(snow|badge)|appearance-row)/.test(selector))).toEqual([])
  })
  it('começa ligada e o botão de floco pausa e religa só a neve, lembrando a escolha', () => {
    motion(false)
    const view = render(<><SnowToggle /><SnowfallOverlay /></>)
    const button = screen.getByRole('button', { name: 'Neve caindo' })
    expect(button).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByTestId('snowfall')).toBeInTheDocument()
    fireEvent.click(button)
    expect(button).toHaveAttribute('aria-pressed', 'false')
    expect(button).toHaveAttribute('title', 'Ligar a neve da tela inicial')
    expect(screen.queryByTestId('snowfall')).not.toBeInTheDocument()
    expect(seasonScreen('inicio', true)).toBe('inicio')
    // próxima visita: continua pausada
    view.unmount()
    render(<><SnowToggle /><SnowfallOverlay /></>)
    expect(screen.queryByTestId('snowfall')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Neve caindo' }))
    expect(screen.getByTestId('snowfall')).toBeInTheDocument()
    expect(localStorage.getItem('coram.neve-pausada')).toBeNull()
  })
  it('com redução de movimento não há neve nem botão', () => {
    motion(true)
    render(<SnowToggle />)
    expect(screen.queryByRole('button', { name: 'Neve caindo' })).not.toBeInTheDocument()
  })
  it('neve não recebe cliques nem é lida por leitor de tela; some com redução de movimento', () => {
    motion(false)
    const first = render(<SnowfallOverlay />)
    expect(screen.getByTestId('snowfall')).toHaveAttribute('aria-hidden', 'true')
    expect(readFileSync('src/seasonal/christmas-theme.css', 'utf8')).toMatch(/\.season-snow \{[^}]*pointer-events: none/)
    first.unmount()
    motion(true)
    render(<SnowfallOverlay />)
    expect(screen.queryByTestId('snowfall')).not.toBeInTheDocument()
  })
})
