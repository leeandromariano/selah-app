import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { NewsPopup } from './NewsPopup'

const january = () => Date.parse('2027-01-05T12:00:00-03:00')

describe('pop-up de novidades', () => {
  beforeEach(() => localStorage.clear())
  it('anuncia o plano e o jogo, fecha com Escape e não volta', async () => {
    const first = render(<NewsPopup userId="u1" now={january} />)
    expect(screen.getByRole('dialog')).toHaveTextContent('Sabedoria para o Ano Novo')
    expect(screen.getByRole('link', { name: /Sabedoria para o Ano Novo/ })).toHaveAttribute('href', '#plano-de-leitura')
    expect(screen.getByRole('link', { name: /PHAROS/ })).toHaveAttribute('href', '#bereia/logos')
    await userEvent.setup().keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    first.unmount()
    render(<NewsPopup userId="u1" now={january} />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
  it('some depois de janeiro', () => {
    render(<NewsPopup userId="u2" now={() => Date.parse('2027-02-02T12:00:00-03:00')} />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
