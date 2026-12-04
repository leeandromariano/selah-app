import { useEffect, useId, useState } from 'react'
import type { ReactNode } from 'react'
import { supabase } from '../lib/supabase'
import { createConsistencyRepository, consistencyMessage } from '../consistency/repository'
import type { Consistency, ConsistencyDay } from '../consistency/repository'
import { calendarWeeks, dayActivity, dayLabel, monthDays, monthLabel, presenceWeek, shiftMonth } from '../consistency/calendar'
import { Icon } from './UI'
import { seasonArt } from '../config/seasonalTheme'

const repository = createConsistencyRepository(supabase)
const weekdays = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
// "1 devocional concluído", "2 dias de plano lidos" ou os dois
function activityText(day: ConsistencyDay) {
  const parts = []
  if (day.completions) parts.push(`${day.completions} ${day.completions === 1 ? 'devocional concluído' : 'devocionais concluídos'}`)
  if (day.plan_reads) parts.push(`${day.plan_reads} ${day.plan_reads === 1 ? 'dia de plano lido' : 'dias de plano lidos'}`)
  return parts.join(' e ')
}
const messages = {
  empty: 'Seu primeiro dia começa com uma conclusão voluntária. Leia no seu tempo.',
  pending_today: 'Sua sequência está ativa. Ainda pode manter sua sequência e somar um dia com uma conclusão hoje.',
  completed_today: 'Conclusão de hoje registrada. Continue no seu ritmo.',
  interrupted: 'Você pode recomeçar hoje. Seus dias anteriores continuam na sua história.',
}
const weekendMessage = 'Fim de semana: sua sequência não zera. Se concluir um devocional hoje, o dia soma.'
function statusMessage(data: Consistency) {
  const weekend = [0, 6].includes(new Date(data.server_today + 'T12:00:00Z').getUTCDay())
  return weekend && data.status === 'pending_today' ? weekendMessage : messages[data.status]
}
export function ConsistencySection({ userId, refreshKey = 0, showHistory = false, compact = false, lead, cta }: { userId: string; refreshKey?: number; showHistory?: boolean; compact?: boolean; lead?: ReactNode; cta?: ReactNode }) {
  // A new account always receives a fresh component and no prior reader state.
  return <ConsistencyView key={userId} refreshKey={refreshKey} showHistory={showHistory} compact={compact} lead={lead} cta={cta} />
}
function ConsistencyView({ refreshKey, showHistory, compact, lead, cta }: { refreshKey: number; showHistory: boolean; compact: boolean; lead?: ReactNode; cta?: ReactNode }) {
  const [data, setData] = useState<Consistency | null>(null)
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [settledRequest, setSettledRequest] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [prior, setPrior] = useState<{ month: string; days: ConsistencyDay[] } | null>(null)
  const titleId = useId(), calendarId = useId()
  const request = `${selectedMonth ?? 'current'}:${attempt}:${refreshKey}`
  const pending = settledRequest !== request
  useEffect(() => {
    let alive = true
    repository.snapshot(selectedMonth).then(value => {
      if (alive) { setData(value); setError(''); setSettledRequest(request) }
    }).catch(error => { if (alive) { setError(consistencyMessage(error)); setSettledRequest(request) } })
    return () => { alive = false }
  }, [selectedMonth, request])
  useEffect(() => {
    const refresh = () => { if (document.visibilityState === 'visible') setAttempt(value => value + 1) }
    const timer = window.setInterval(refresh, 60000)
    window.addEventListener('focus', refresh); document.addEventListener('visibilitychange', refresh)
    return () => { window.clearInterval(timer); window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', refresh) }
  }, [])
  function selectMonth(value: string | null) { setSelectedMonth(value); setAttempt(n => n + 1) }
  function moveMonth(offset: -1 | 1) {
    if (!data) return
    setSelectedMonth(value => {
      const month = shiftMonth(value ?? data.current_month, offset)
      return month && month >= data.first_month && month <= data.current_month ? month : value
    })
    setAttempt(n => n + 1)
  }
  // Navigation follows the user's selection even while an older month is loading.
  const navigationMonth = selectedMonth ?? data?.current_month
  const previous = navigationMonth && shiftMonth(navigationMonth, -1), next = navigationMonth && shiftMonth(navigationMonth, 1)
  const firstWeekDay = data && compact ? presenceWeek(data.server_today, data.days)[0].date : null
  const priorMonth = data && firstWeekDay && firstWeekDay < data.current_month ? firstWeekDay.slice(0, 7) + '-01' : null
  useEffect(() => {
    if (!compact || !priorMonth || !data || priorMonth < data.first_month) return
    let alive = true
    repository.snapshot(priorMonth).then(value => {
      if (alive) setPrior({ month: priorMonth, days: value.days })
    }).catch(() => { if (alive) setPrior(null) })
    return () => { alive = false }
  }, [compact, priorMonth, data, refreshKey])
  const earlierDays = priorMonth && data && priorMonth < data.first_month
    ? monthDays(priorMonth).map(date => ({ date, completions: 0 }))
    : prior?.month === priorMonth ? prior.days : []
  const week = data && compact ? presenceWeek(data.server_today, data.days, earlierDays) : []
  // Natal: o personagem muda de pose conforme o estado do dia (carregando, dia concluído, aviso para ler, repouso)
  const heroMascot = !data && pending ? 'mascote-carregando' : data?.today_completed ? 'mascote-ofensiva' : data && data.current_streak > 0 ? 'mascote-lembrete' : 'mascote-repouso'
  if (compact) return <section className="coram-presence home-hero" aria-label="Sua presença diária" aria-busy={pending}>
    <span className={`home-hero-art ${data?.today_completed ? 'lit' : ''}`} aria-hidden="true"><img src={seasonArt('/home/flame.webp', heroMascot)} alt="" width="176" height="176" decoding="async" /></span>
    <div className="home-hero-main">
      {lead ?? <div className="eyebrow">UM DIA DE CADA VEZ</div>}
      <div className="home-hero-actions"><h2 className="home-streak"><Icon name="flame" />{data ? data.current_streak > 0 ? `Dia ${data.current_streak} na Presença` : 'Seu primeiro dia na Presença' : 'Sua presença diária'}</h2>{cta}</div>
      <p className="home-hero-message">{data ? statusMessage(data) : pending ? 'Carregando sua constância…' : error}</p>
    </div>
    {week.length > 0 && <ol className="coram-week" aria-label="Constância desta semana">{week.map(day => <li key={day.date} className={`${day.today ? 'today' : ''} ${day.completed ? 'done' : ''}`} aria-label={`${dayLabel(day.date)}: ${day.completed === null ? 'dados indisponíveis' : day.future ? 'data futura' : day.completed ? 'devocional concluído' : 'sem conclusão'}`}><span>{day.label}</span><strong aria-hidden="true">{day.completed ? '✓' : Number(day.date.slice(8))}</strong></li>)}</ol>}
    {error && <button type="button" className="button secondary" disabled={pending} onClick={() => setAttempt(value => value + 1)}>Tentar novamente</button>}
  </section>
  return <section className="consistency" aria-labelledby={titleId} aria-busy={pending}>
    <div className="section-heading"><div><div className="eyebrow">UM DIA DE CADA VEZ</div><h2 id={titleId}>Sua constância</h2></div><span className="muted">Horário de Brasília</span></div>
    {!data && pending && <p role="status">Carregando sua consistência…</p>}
    {error && <div className="info" role="alert">{error} {data && 'Os dados exibidos são da última consulta ao servidor.'} <button className="button secondary" disabled={pending} onClick={() => setAttempt(value => value + 1)}>Tentar carregar consistência</button></div>}
    {data && <>
      <div className="consistency-layout">
        <div className="consistency-summary">
          <div className="consistency-current"><img className="consistency-flame" src={seasonArt('/home/flame.webp', 'mascote-ofensiva')} alt="" width="96" height="96" decoding="async" /><div><span>Ofensiva atual</span><p><strong>{data.current_streak}</strong> {data.current_streak === 1 ? 'dia na sequência' : 'dias na sequência'}</p></div></div>
          <p className="consistency-message" role="status">{statusMessage(data)}</p>
          <span className="consistency-today">Hoje: {data.today_completed ? 'concluído ✓' : 'pendente'}</span>
          <dl className="consistency-totals">
            <div><dt>Recorde pessoal</dt><dd>{data.best_streak} {data.best_streak === 1 ? 'dia' : 'dias'}</dd><img src="/home/trophy.webp" alt="" width="64" height="64" loading="lazy" /></div>
            <div><dt>Dias de leitura</dt><dd>{data.total_days}</dd><img src="/home/cards.webp" alt="" width="64" height="64" loading="lazy" /></div>
            <div><dt>Devocionais concluídos</dt><dd>{data.total_devotionals}</dd><img src="/home/blocks.webp" alt="" width="64" height="64" loading="lazy" /></div>
          </dl>
          <p className="consistency-reference">Referência do servidor: {dayLabel(data.server_today)}.</p>
        </div>
        <div className="consistency-calendar">
          <div className="calendar-navigation">
            <button type="button" className="button secondary" aria-label="Mês anterior" disabled={!previous || navigationMonth! <= data.first_month} onClick={() => moveMonth(-1)}>←</button>
            <h3 id={calendarId}>{monthLabel(data.month)}</h3>
            <button type="button" className="button secondary" aria-label="Próximo mês" disabled={!next || navigationMonth! >= data.current_month} onClick={() => moveMonth(1)}>→</button>
          </div>
          <button className="text-link" disabled={navigationMonth === data.current_month} onClick={() => selectMonth(null)}>Mês atual</button>
          <table aria-labelledby={calendarId}>
            <caption className="sr-only">Calendário pessoal de conclusões. Horário de Brasília.</caption>
            <thead><tr>{weekdays.map(day => <th scope="col" key={day}>{day}</th>)}</tr></thead>
            <tbody>{calendarWeeks(data.days).map((week, index) => <tr key={index}>{week.map((day, column) => {
              if (!day) return <td key={`empty-${column}`} />
              const today = day.date === data.server_today, future = day.date > data.server_today
              const text = `${dayLabel(day.date)}${today ? ', hoje' : ''}: ${dayActivity(day) ? activityText(day) : future ? 'data futura' : 'sem conclusão'}`
              return <td key={day.date} className={`${dayActivity(day) ? 'calendar-completed' : ''} ${today ? 'calendar-today' : ''} ${future ? 'calendar-future' : ''}`}><time dateTime={day.date} aria-current={today ? 'date' : undefined} aria-label={text}>{Number(day.date.slice(8))}</time><span className="calendar-marker" aria-hidden="true">{dayActivity(day) ? '✓' : future ? '\u00a0' : '—'}</span>{today && <small>hoje</small>}</td>
            })}</tr>)}</tbody>
          </table>
          <p className="calendar-legend"><span>✓ Com devocional ou plano</span><span>— Sem conclusão</span><span>Contorno: hoje</span></p>
        </div>
      </div>
      {showHistory && <MonthlyHistory data={data} />}
      <p className="consistency-note">A ofensiva registra dias com devocional concluído ou com dia de plano de leitura marcado como lido. Sábado e domingo sem conclusão não zeram a sequência; quando você lê, eles somam. Ela não mede sua fé nem seu valor pessoal. Aberturas e releituras de textos já concluídos não acrescentam dias.</p>
    </>}
  </section>
}

function MonthlyHistory({ data }: { data: Consistency }) {
  // Read-only projection of the SAME server snapshot as the calendar. Never a
  // second ledger, mutable progress counter, or browser calculation of streaks.
  const completed = data.days.filter(day => dayActivity(day) > 0)
  const total = completed.reduce((sum, day) => sum + day.completions, 0)
  const planDays = data.days.reduce((sum, day) => sum + (day.plan_reads ?? 0), 0)
  return <div className="journey-history">
    <h3>Seu histórico neste mês</h3>
    <p>{monthLabel(data.month)} · Horário de Brasília</p>
    <dl className="consistency-totals" aria-label="Resumo do mês exibido">
      <div><dt>Dias de leitura no mês</dt><dd>{completed.length}</dd></div>
      <div><dt>Devocionais concluídos no mês</dt><dd>{total}</dd></div>
      {planDays > 0 && <div><dt>Dias de plano lidos no mês</dt><dd>{planDays}</dd></div>}
    </dl>
    {completed.length ? <ol aria-label="Dias de leitura neste mês">{completed.toReversed().map(day => <li key={day.date}><time dateTime={day.date}>{dayLabel(day.date)}</time><span>{activityText(day)}</span></li>)}</ol> : <p role="status">Ainda não há conclusões neste mês. Cada pausa é uma oportunidade de recomeçar.</p>}
    <p className="muted">Do dia mais recente ao mais antigo. Navegue pelo calendário para revisitar outros meses. Os totais acima se referem ao mês exibido; a ofensiva e o recorde consideram toda a sua história.</p>
  </div>
}
