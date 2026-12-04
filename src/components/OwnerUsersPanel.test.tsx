import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { OwnerUsersPanel } from './OwnerUsersPanel'
import { createOwnerUsersRepository } from '../owner/users'

const base = { created_on: '2026-11-01', last_sign_in_on: '2026-11-20', blocked: false, reason: null, blocked_on: null, is_owner: false, is_admin: false }
const reader = { ...base, id: '10000000-0000-4000-8000-000000000001', username: 'leitor_ficticio', email: 'leitor@example.invalid' }
const owner = { ...base, id: '10000000-0000-4000-8000-000000000002', username: 'dono_ficticio', email: 'dono@example.invalid', is_owner: true }
const blocked = { ...base, id: '10000000-0000-4000-8000-000000000003', username: 'bloqueado_ficticio', email: 'bloqueado@example.invalid', blocked: true, reason: 'Motivo fictício', blocked_on: '2026-11-21' }
function server(items: object[] = [reader, owner, blocked], failAction = false) {
  const rpc = vi.fn((name: string) => ({ abortSignal: async () => name === 'get_owner_users'
    ? { data: { total: 3, blocked: 1, matched: items.length, page: 0, size: 25, items }, error: null }
    : { data: null, error: failAction ? { message: 'x' } : null } }))
  return { rpc, repo: createOwnerUsersRepository({ rpc } as never) }
}
const calls = (rpc: ReturnType<typeof server>['rpc'], name: string) => rpc.mock.calls.filter(call => call[0] === name)

describe('usuários no painel OWNER', () => {
  it('mostra e-mail, situação e motivo; a conta do proprietário não tem botão de bloquear', async () => {
    const { repo } = server(); render(<OwnerUsersPanel repo={repo} />)
    expect(await screen.findByText('leitor@example.invalid')).toBeVisible()
    expect(screen.getByText('Motivo fictício')).toBeVisible()
    expect(screen.queryByRole('button', { name: /loquear @dono_ficticio/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Desbloquear @bloqueado_ficticio' })).toBeVisible()
  })
  it('busca por e-mail e filtra bloqueadas', async () => {
    const { repo, rpc } = server(); const user = userEvent.setup(); render(<OwnerUsersPanel repo={repo} />)
    await screen.findByRole('table')
    await user.type(screen.getByLabelText('Buscar por e-mail ou username'), ' Leitor@Example ')
    await user.click(screen.getByRole('button', { name: 'Buscar usuários' }))
    await user.selectOptions(screen.getByLabelText('Situação'), 'blocked')
    expect(rpc).toHaveBeenLastCalledWith('get_owner_users', { p_search: 'leitor@example', p_status: 'blocked', p_page: 0, p_size: 25 })
  })
  it('só bloqueia depois de confirmar e com motivo; cancelar não envia nada', async () => {
    const { repo, rpc } = server(); const user = userEvent.setup(); render(<OwnerUsersPanel repo={repo} />)
    await user.click(await screen.findByRole('button', { name: 'Bloquear @leitor_ficticio' }))
    const box = screen.getByRole('group', { name: 'Bloquear @leitor_ficticio' })
    expect(within(box).getByText('leitor@example.invalid')).toBeVisible()
    await user.click(within(box).getByRole('button', { name: 'Cancelar' }))
    expect(calls(rpc, 'owner_block_user')).toHaveLength(0)
    await user.click(screen.getByRole('button', { name: 'Bloquear @leitor_ficticio' }))
    await user.click(screen.getByRole('button', { name: 'Sim, bloquear' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Escreva o motivo')
    expect(calls(rpc, 'owner_block_user')).toHaveLength(0)
    await user.type(screen.getByLabelText('Motivo do bloqueio (só você vê)'), 'Spam fictício')
    await user.click(screen.getByRole('button', { name: 'Sim, bloquear' }))
    expect(rpc).toHaveBeenCalledWith('owner_block_user', { p_user: reader.id, p_reason: 'Spam fictício' })
    expect(await screen.findByText('@leitor_ficticio foi bloqueada.')).toBeVisible()
  })
  it('desbloqueia com confirmação e avisa quando a ação falha', async () => {
    const { repo, rpc } = server([blocked], true); const user = userEvent.setup(); render(<OwnerUsersPanel repo={repo} />)
    await user.click(await screen.findByRole('button', { name: 'Desbloquear @bloqueado_ficticio' }))
    await user.click(screen.getByRole('button', { name: 'Sim, desbloquear' }))
    expect(rpc).toHaveBeenCalledWith('owner_unblock_user', { p_user: blocked.id })
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível concluir')
    expect(screen.getByRole('button', { name: 'Sim, desbloquear' })).toBeEnabled()
  })
  it('descarta campos privados inesperados e recusa resposta incoerente', async () => {
    const extra = server([{ ...reader, phone: '+5511999990000', encrypted_password: 'segredo' }])
    expect(JSON.stringify(await extra.repo.list())).not.toMatch(/phone|encrypted|segredo/)
    await expect(server([{ ...reader, id: 'x' }]).repo.list()).rejects.toThrow('Invalid users response')
  })
})
