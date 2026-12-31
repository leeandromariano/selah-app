import { useState } from 'react'
import { chapterHref, dayChapters, progressPercent } from '../reading/plans'
import { proverbsDays, proverbsPlanId, proverbsReleased, proverbsThemes, proverbsUnlockLabel } from '../reading/proverbs'
import { useClock } from '../reading/useClock'
import type { useReadingPlans } from '../reading/useReadingPlans'
import '../vacation.css'

// Destaque do plano de férias: calendário de 31 dias (Provérbios 1 a 31).
export function ProverbsPlan({ state, now = Date.now, canLeave = false }: { state: ReturnType<typeof useReadingPlans>; now?: () => number; canLeave?: boolean }) {
  const released = proverbsReleased(useClock(now))
  const [picked, setPicked] = useState<number | null>(null)
  const [confirming, setConfirming] = useState(false)
  const enrollment = state.enrollments?.find(item => item.plan === proverbsPlanId)
  const busy = state.busy === proverbsPlanId
  const done = new Set(enrollment?.completed_days ?? [])
  const days = Array.from({ length: proverbsDays }, (_, i) => i + 1)
  const pending = days.find(day => day <= released && !done.has(day)) ?? null
  // dia em exibição: o escolhido, senão a próxima leitura pendente, senão o último liberado
  const shown = released === 0 ? null : picked && picked <= released ? picked : pending ?? released
  const percent = enrollment ? progressPercent(proverbsPlanId, enrollment.completed_days) : 0
  const finished = done.size >= proverbsDays

  return <section className="vac-plan" aria-labelledby="vac-title">
    <div className="vac-head">
      <div>
        <span className="vac-badge">Plano de férias · Provérbios em {proverbsDays} dias</span>
        <h2 id="vac-title">Sabedoria para o <em>Ano Novo</em></h2>
        <p>O livro de Provérbios, um capítulo por dia, de 1º a 31 de janeiro. Cada capítulo é liberado às 7h, no horário de Brasília.</p>
      </div>
      <span className="vac-art" aria-hidden="true"><img src="/home/palavra.webp" alt="" width="180" height="180" loading="lazy" decoding="async" /></span>
    </div>

    {!enrollment && <div className="vac-invite">
      <button type="button" className="home-cta" disabled={busy} onClick={() => void state.join(proverbsPlanId)}>Participar do plano</button>
      <p>{released === 0 ? `O primeiro capítulo abre em ${proverbsUnlockLabel(1)}.` : released < proverbsDays ? `${released} ${released === 1 ? 'capítulo já liberado' : 'capítulos já liberados'}. Ainda dá tempo de acompanhar.` : 'Todos os capítulos já estão liberados.'}</p>
    </div>}

    {enrollment && <>
      <div className="reading-plan-progress" role="progressbar" aria-label="Progresso do plano de férias" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}><span style={{ width: `${percent}%` }} /></div>
      <p className="vac-status" role="status">{finished ? 'Você leu todo o livro de Provérbios. Glória a Deus!'
        : released === 0 ? `Tudo pronto! O primeiro capítulo abre em ${proverbsUnlockLabel(1)}.`
        : `${done.size} de ${proverbsDays} capítulos lidos${pending === null ? ' · você está em dia' : ''}${released < proverbsDays ? ` · Provérbios ${released + 1} abre em ${proverbsUnlockLabel(released + 1)}` : ''}.`}</p>
      <ol className="vac-days" aria-label="Calendário do plano de férias">{days.map(day => {
        const locked = day > released, read = done.has(day)
        return <li key={day}><button type="button" className={locked ? 'locked' : read ? 'read' : 'open'} disabled={locked} aria-pressed={shown === day}
          aria-label={`Dia ${day}, Provérbios ${day}: ${locked ? `abre em ${proverbsUnlockLabel(day)}` : read ? 'lido' : 'liberado'}`} onClick={() => setPicked(day)}>
          <b>{day}</b><span aria-hidden="true">{locked ? '🔒' : read ? '✓' : '•'}</span></button></li>
      })}</ol>
      {shown !== null && <div className="vac-today">
        <div className="eyebrow">DIA {shown} · PROVÉRBIOS {shown}</div>
        <h3>{proverbsThemes[shown - 1]}</h3>
        <div className="reading-plan-actions">
          <a className="home-cta" href={chapterHref(dayChapters(proverbsPlanId, shown)[0])}>Ler Provérbios {shown}</a>
          <button type="button" className="button secondary" disabled={busy} aria-pressed={done.has(shown)}
            onClick={() => { setPicked(shown); void state.setDay(proverbsPlanId, shown, !done.has(shown)) }}>{done.has(shown) ? '✓ Lido (desfazer)' : 'Marcar como lido'}</button>
        </div>
      </div>}
      {canLeave && (confirming
        ? <p className="reading-plan-leave">Sair do plano apaga o seu progresso. <button type="button" className="button secondary" disabled={busy} onClick={() => { void state.leave(proverbsPlanId).then(() => setConfirming(false)) }}>Sim, sair do plano</button> <button type="button" className="text-link" onClick={() => setConfirming(false)}>Cancelar</button></p>
        : <button type="button" className="text-link vac-leave" onClick={() => setConfirming(true)}>Sair do plano de férias</button>)}
    </>}
    {state.actionError && state.errorPlan === proverbsPlanId && <p role="alert" className="info">{state.actionError}</p>}
  </section>
}
