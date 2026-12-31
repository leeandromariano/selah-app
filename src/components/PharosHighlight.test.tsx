import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { PharosHighlight } from './PharosHighlight'

describe('destaque do CORAM // PHAROS na Início', () => {
  it('leva direto ao jogo', () => {
    render(<PharosHighlight />)
    expect(screen.getByRole('link', { name: /CORAM \/\/ PHAROS/ })).toHaveAttribute('href', '#bereia/logos')
  })
})
