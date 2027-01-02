import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { createOwnerUsersRepository } from '../owner/users'
import type { OwnerUser, OwnerUsers, UserFilter } from '../owner/users'

const defaultRepository = createOwnerUsersRepository(supabase)
const dateLabel = (value: string | null) => value ? `${value.slice(8, 10)}/${value.slice(5, 7)}/${value.slice(0, 4)}` : '—'
const nameOf = (user: OwnerUser) => user.username ? '@' + user.username : 'Conta sem username'

// Painel OWNER: contas com e-mail e bloqueio de usuários indesejados.
export function OwnerUsersPanel({ repo = defaultRepository }: { repo?: typeof defaultRepository }) {
  const [search, setSearch] = useState(''), [query, setQuery] = useState('')
  const [status, setStatus] = useState<UserFilter>('')
  const [page, setPage] = useState(0), [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<{ key: string; data?: OwnerUsers; error?: boolean } | null>(null)
  // ação em confirmação: nada é bloqueado ou liberado com um toque só
  const [pendingAction, setPendingAction] = useState<OwnerUser | null>(null)
  const [reason, setReason] = useState(''), [saving, setSaving] = useState(false)
  const [message, setMessage] = useState(''), [actionError, setActionError] = useState('')
  const key = `${query}:${status}:${page}:${attempt}`
  const pending = result?.key !== key
  const data = !pending ? result?.data : undefined
  useEffect(() => {
    let active = true
    repo.list(query, status, page).then(data => { if (active) setResult({ key, data }) }).catch(() => { if (active) setResult({ key, error: true }) })
    return () => { active = false }
  }, [repo, query, status, page, key])

  function ask(user: OwnerUser) { setPendingAction(user); setReason(''); setActionError(''); setMessage('') }
  async function confirm() {
    const user = pendingAction
    if (!user || saving) return
    if (!user.blocked && reason.trim().length < 3) { setActionError('Escreva o motivo do bloqueio (pelo menos 3 letras).'); return }
    setSaving(true); setActionError('')
    try {
      if (user.blocked) await repo.unblock(user.id); else await repo.block(user.id, reason)
      setMessage(user.blocked ? `${nameOf(user)} foi desbloqueada e já pode entrar novamente.` : `${nameOf(user)} foi bloqueada.`)
      setPendingAction(null); setAttempt(n => n + 1)
    } catch { setActionError('Não foi possível concluir agora. Nada foi alterado na tela; atualize a lista e tente novamente.') }
    finally { setSaving(false) }
  }

  return <section className="community owner-users" aria-labelledby="owner-users-title" aria-busy={pending}>
    <h2 id="owner-users-title">USUÁRIOS E BLOQUEIOS</h2>
    <p>E-mails visíveis só para o proprietário. Use para atendimento e segurança; não copie nem compartilhe a lista.</p>
    {data && <div className="community-summary"><div className="stat"><p>Contas</p><strong>{data.total}</strong><small>Cadastradas e não excluídas</small></div><div className="stat"><p>Bloqueadas</p><strong>{data.blocked}</strong><small>Sem acesso ao Coram</small></div></div>}
    <form className="community-search" onSubmit={e => { e.preventDefault(); setQuery(search); setPage(0); setAttempt(n => n + 1) }}>
      <label>Buscar por e-mail ou username<input type="search" maxLength={254} autoComplete="off" value={search} onChange={e => setSearch(e.target.value)} /></label>
      <label>Situação<select value={status} onChange={e => { setStatus(e.target.value as UserFilter); setPage(0) }}><option value="">Todas</option><option value="active">Ativas</option><option value="blocked">Bloqueadas</option></select></label>
      <button className="button secondary">Buscar usuários</button>
    </form>
    {message && <p className="success" role="status">{message}</p>}
    {pendingAction && <div className="owner-users-confirm" role="group" aria-label={`${pendingAction.blocked ? 'Desbloquear' : 'Bloquear'} ${nameOf(pendingAction)}`}>
      <h3>{pendingAction.blocked ? 'Desbloquear' : 'Bloquear'} {nameOf(pendingAction)}?</h3>
      <p><strong>{pendingAction.email ?? 'Sem e-mail'}</strong></p>
      {pendingAction.blocked ? <p>A conta volta a poder entrar no Coram.</p> : <>
        <p>A pessoa perde o acesso ao Coram imediatamente. Nada é apagado: leituras, histórico e comentários continuam guardados, e você pode desbloquear depois. Comentários já aprovados continuam visíveis; remova-os pela moderação, se precisar.{pendingAction.is_admin ? ' Atenção: esta conta é de administrador.' : ''}</p>
        <label>Motivo do bloqueio (só você vê)<textarea maxLength={300} rows={2} value={reason} onChange={e => setReason(e.target.value)} /></label>
      </>}
      {actionError && <p role="alert" className="info">{actionError}</p>}
      <div className="actions"><button type="button" className="button primary" disabled={saving} onClick={() => void confirm()}>{saving ? 'Salvando…' : pendingAction.blocked ? 'Sim, desbloquear' : 'Sim, bloquear'}</button>
        <button type="button" className="button secondary" disabled={saving} onClick={() => setPendingAction(null)}>Cancelar</button></div>
    </div>}
    {pending && <p role="status">Carregando usuários…</p>}
    {!pending && result?.error && <div className="info" role="alert">Não foi possível consultar os usuários. Acesso exclusivo do proprietário; verifique sua sessão. <button type="button" className="button secondary" onClick={() => setAttempt(n => n + 1)}>Repetir consulta de usuários</button></div>}
    {data && <>
      {!data.items.length ? <p role="status">Nenhum usuário encontrado com esse filtro.</p> : <div className="community-table" tabIndex={0} role="region" aria-label="Lista de usuários com rolagem horizontal"><table>
        <caption>Do cadastro mais recente ao mais antigo.</caption>
        <thead><tr>{['Username', 'E-mail', 'Cadastro', 'Último acesso', 'Situação', 'Ação'].map(title => <th scope="col" key={title}>{title}</th>)}</tr></thead>
        <tbody>{data.items.map(user => <tr key={user.id}>
          <th scope="row">{nameOf(user)}{user.is_owner ? ' · proprietário' : user.is_admin ? ' · admin' : ''}</th>
          <td className="owner-users-email">{user.email ?? '—'}</td>
          <td>{dateLabel(user.created_on)}</td>
          <td>{dateLabel(user.last_sign_in_on)}</td>
          <td><span className="community-status">{user.blocked ? `Bloqueada${user.blocked_on ? ' em ' + dateLabel(user.blocked_on) : ''}` : 'Ativa'}</span>{user.blocked && user.reason && <small className="owner-users-reason">{user.reason}</small>}</td>
          <td>{user.is_owner ? '—' : <button type="button" className="button secondary" aria-label={`${user.blocked ? 'Desbloquear' : 'Bloquear'} ${nameOf(user)}`} onClick={() => ask(user)}>{user.blocked ? 'Desbloquear' : 'Bloquear'}</button>}</td>
        </tr>)}</tbody>
      </table></div>}
      <div className="actions community-pagination"><button type="button" className="button secondary" disabled={page === 0} onClick={() => setPage(n => n - 1)}>Usuários: página anterior</button><span>Página {page + 1} de {Math.max(1, Math.ceil(data.matched / data.size))} · {data.matched} {data.matched === 1 ? 'conta' : 'contas'}</span><button type="button" className="button secondary" disabled={(page + 1) * data.size >= data.matched} onClick={() => setPage(n => n + 1)}>Usuários: próxima página</button></div>
    </>}
  </section>
}
