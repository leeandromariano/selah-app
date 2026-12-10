import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { createReadersRankingRepository } from '../owner/readersRanking'
import type { ReadersRanking, ReaderRankSort } from '../owner/readersRanking'

const repository = createReadersRankingRepository(supabase)

const statusLabels = {
  empty: 'Sem conclusões',
  completed_today: 'Concluído hoje',
  pending_today: 'Pendente hoje',
  interrupted: 'Ofensiva interrompida',
}

const sortOptions: { value: ReaderRankSort; label: string }[] = [
  { value: 'streak',      label: 'Ofensiva atual' },
  { value: 'best_streak', label: 'Recorde' },
  { value: 'total_days',  label: 'Dias ativos' },
  { value: 'devotionals', label: 'Devocionais' },
  { value: 'games',       label: 'Jogos' },
  { value: 'last_active', label: 'Última atividade' },
]

export function CommunityPanel() {
  const [search, setSearch] = useState(''), [query, setQuery] = useState('')
  const [sort, setSort] = useState<ReaderRankSort>('streak')
  const [page, setPage] = useState(0), [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<{ key: string; data?: ReadersRanking; error?: string } | null>(null)
  const key = `${sort}:${query}:${page}:${attempt}`
  const pending = result?.key !== key
  const data = !pending ? result?.data : undefined

  useEffect(() => {
    let active = true
    repository.list(sort, query, page).then(data => { if (active) setResult({ key, data }) }).catch(() => {
      if (active) setResult({ key, error: 'Não foi possível consultar o ranking. Acesso exclusivo do proprietário; verifique sua sessão e tente novamente.' })
    })
    return () => { active = false }
  }, [sort, query, page, key])

  function changeSort(value: ReaderRankSort) {
    setSort(value)
    setPage(0)
    setAttempt(n => n + 1)
  }

  return <section className="community" aria-labelledby="community-title" aria-busy={pending}>
    <h2 id="community-title">LEITORES ASSÍDUOS</h2>
    <p>Ranking administrativo exclusivo do proprietário. Indicadores para acompanhamento e engajamento; não medem fé ou valor pessoal.</p>

    <div className="dash-seg" role="group" aria-label="Ordenar ranking por">
      {sortOptions.map(opt => <button key={opt.value} aria-pressed={sort === opt.value} onClick={() => changeSort(opt.value)}>{opt.label}</button>)}
    </div>

    {data && <div className="community-summary">
      <div className="stat"><p>Leitores cadastrados</p><strong>{data.total_readers}</strong><small>Total de contas no universo do painel</small></div>
      <div className="stat"><p>Leitores com conclusão hoje</p><strong>{data.completed_today}</strong><small>Ao menos uma conclusão no dia de Brasília</small></div>
    </div>}

    <form className="community-search" onSubmit={e => { e.preventDefault(); setQuery(search); setPage(0); setAttempt(n => n + 1) }}>
      <label>Buscar por username<input maxLength={25} value={search} onChange={e => setSearch(e.target.value)} /></label>
      <button className="button secondary">Buscar leitores</button>
    </form>

    {pending && <p role="status">Carregando ranking…</p>}
    {!pending && result?.error && <div className="info" role="alert">{result.error} <button className="button secondary" onClick={() => setAttempt(n => n + 1)}>Repetir consulta</button></div>}

    {data && <>
      <p className="community-reference">Contas não anônimas e não excluídas, inclusive legadas, não confirmadas e contas editoriais. Referência: {data.server_today} · Brasília.</p>
      {!data.readers.length ? <p role="status">Nenhum leitor encontrado.</p> : <div className="community-table" tabIndex={0} role="region" aria-label="Ranking de leitores assíduos com rolagem horizontal"><table>
        <caption>Ranking ordenado por {sortOptions.find(o => o.value === sort)?.label.toLowerCase()}, em ordem decrescente.</caption>
        <thead><tr>
          {['Username','Ofensiva atual','Recorde','Dias ativos','Devocionais','Jogos','Última atividade','Situação'].map(title => <th scope="col" key={title}>{title}</th>)}
        </tr></thead>
        <tbody>{data.readers.map((r, i) => <tr key={`${sort}:${page}:${i}`}>
          <th scope="row">{r.username ? '@' + r.username : 'Conta legada sem username'}</th>
          <td><strong className="community-streak">{r.current_streak}</strong></td>
          <td>{r.best_streak}</td>
          <td>{r.total_days}</td>
          <td>{r.total_devotionals}</td>
          <td>{r.games_answered}</td>
          <td>{r.last_active_at ?? '—'}</td>
          <td><span className="community-status">{statusLabels[r.status]}{r.status === 'empty' ? ' · ofensiva zero' : ''}</span></td>
        </tr>)}</tbody>
      </table></div>}
      <div className="actions community-pagination">
        <button className="button secondary" disabled={page === 0} onClick={() => setPage(n => n - 1)}>Página anterior</button>
        <span>Página {page + 1} de {Math.max(1, Math.ceil(data.matched_readers / data.size))} · {data.matched_readers} leitores encontrados</span>
        <button className="button secondary" disabled={(page + 1) * data.size >= data.matched_readers} onClick={() => setPage(n => n + 1)}>Próxima página</button>
        <button className="text-link" onClick={() => setAttempt(n => n + 1)}>Atualizar ranking</button>
      </div>
    </>}
  </section>
}
