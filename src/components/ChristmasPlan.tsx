import { useEffect, useState } from 'react'
import type { BibleProvider } from '../bible/provider'
import { christmasDays, christmasPlanId, christmasVerses, releasedDays, unlockLabel } from '../reading/christmas'
import { chapterHref, dayChapters, progressPercent } from '../reading/plans'
import type { useReadingPlans } from '../reading/useReadingPlans'
import { ChristmasVerseShare } from './ChristmasVerseShare'
import '../christmas.css'
import { seasonArt } from '../config/seasonalTheme'

// Hora atual, conferida a cada 30s e ao voltar para a tela: o capítulo das 8h aparece sem precisar recarregar.
function useClock(now: () => number) {
  const [time, setTime] = useState(now)
  useEffect(() => {
    const tick = () => setTime(now())
    const timer = window.setInterval(tick, 30000)
    window.addEventListener('focus', tick); document.addEventListener('visibilitychange', tick)
    return () => { window.clearInterval(timer); window.removeEventListener('focus', tick); document.removeEventListener('visibilitychange', tick) }
  }, [now])
  return time
}

// Destaque do Especial de Natal: calendário de 24 dias (Lucas 1 a 24).
export function ChristmasPlan({ state, now = Date.now, source, canLeave = false }: { state: ReturnType<typeof useReadingPlans>; now?: () => number; source?: BibleProvider; canLeave?: boolean }) {
  const released = releasedDays(useClock(now))
  const [picked, setPicked] = useState<number | null>(null)
  const [confirming, setConfirming] = useState(false)
  const enrollment = state.enrollments?.find(item => item.plan === christmasPlanId)
  const busy = state.busy === christmasPlanId
  const done = new Set(enrollment?.completed_days ?? [])
  const days = Array.from({ length: christmasDays }, (_, i) => i + 1)
  const pending = days.find(day => day <= released && !done.has(day)) ?? null
  // dia em exibição: o escolhido, senão a próxima leitura pendente, senão o último liberado
  const shown = released === 0 ? null : picked && picked <= released ? picked : pending ?? released
  const percent = enrollment ? progressPercent(christmasPlanId, enrollment.completed_days) : 0
  const finished = done.size >= christmasDays

  return <section className="xmas-plan" aria-labelledby="xmas-title">
    <div className="xmas-head">
      <div>
        <span className="xmas-badge"><span aria-hidden="true">✦</span> Especial de Natal · Lucas em {christmasDays} dias</span>
        <h2 id="xmas-title">A história de <em>Jesus</em></h2>
        <p>Do anúncio do nascimento à ressurreição: um capítulo do Evangelho de Lucas por dia, de 1º a 24 de dezembro. Cada capítulo é liberado às 8h, no horário de Brasília.</p>
      </div>
      <span className="xmas-art" aria-hidden="true"><img src={seasonArt('/home/palavra.webp', 'livro')} alt="" width="180" height="180" loading="lazy" decoding="async" /><i>✦</i></span>
    </div>

    {!enrollment && <div className="xmas-invite">
      <button type="button" className="home-cta" disabled={busy} onClick={() => void state.join(christmasPlanId)}>Participar do especial</button>
      <p>{released === 0 ? `O primeiro capítulo abre em ${unlockLabel(1)}.` : released < christmasDays ? `${released} ${released === 1 ? 'capítulo já liberado' : 'capítulos já liberados'}. Ainda dá tempo de acompanhar.` : 'Todos os capítulos já estão liberados.'}</p>
    </div>}

    {enrollment && <>
      <div className="reading-plan-progress" role="progressbar" aria-label="Progresso do Especial de Natal" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}><span style={{ width: `${percent}%` }} /></div>
      <p className="xmas-status" role="status">{finished ? 'Você leu toda a história. Glória a Deus!'
        : released === 0 ? `Tudo pronto! O primeiro capítulo abre em ${unlockLabel(1)}.`
        : `${done.size} de ${christmasDays} capítulos lidos${pending === null ? ' · você está em dia' : ''}${released < christmasDays ? ` · Lucas ${released + 1} abre em ${unlockLabel(released + 1)}` : ''}.`}</p>
      <p className="xmas-status">{finished ? <>Sua insígnia do Especial de Natal está em <a className="text-link" href="#minha-jornada">Minha Jornada</a>.</> : 'Cada dia lido soma na sua ofensiva em Minha Jornada. Concluindo os 24 capítulos, você ganha uma insígnia.'}</p>
      <ol className="xmas-days" aria-label="Calendário do especial">{days.map(day => {
        const locked = day > released, read = done.has(day)
        return <li key={day}><button type="button" className={locked ? 'locked' : read ? 'read' : 'open'} disabled={locked} aria-pressed={shown === day}
          aria-label={`Dia ${day}, Lucas ${day}: ${locked ? `abre em ${unlockLabel(day)}` : read ? 'lido' : 'liberado'}`} onClick={() => setPicked(day)}>
          <b>{day}</b><span aria-hidden="true">{locked ? '🔒' : read ? '✓' : '✦'}</span></button></li>
      })}</ol>
      {shown !== null && <div className="xmas-today">
        <div className="eyebrow">DIA {shown} · LUCAS {shown}</div>
        <h3>{christmasVerses[shown - 1].theme}</h3>
        <div className="reading-plan-actions">
          <a className="home-cta" href={chapterHref(dayChapters(christmasPlanId, shown)[0])}>Ler Lucas {shown}</a>
          <button type="button" className="button secondary" disabled={busy} aria-pressed={done.has(shown)}
            onClick={() => { setPicked(shown); void state.setDay(christmasPlanId, shown, !done.has(shown)) }}>{done.has(shown) ? '✓ Lido (desfazer)' : 'Marcar como lido'}</button>
        </div>
        <ChristmasVerseShare key={shown} day={shown} source={source} />
      </div>}
      {canLeave && (confirming
        ? <p className="reading-plan-leave">Sair do especial apaga o seu progresso. <button type="button" className="button secondary" disabled={busy} onClick={() => { void state.leave(christmasPlanId).then(() => setConfirming(false)) }}>Sim, sair do plano</button> <button type="button" className="text-link" onClick={() => setConfirming(false)}>Cancelar</button></p>
        : <button type="button" className="text-link xmas-leave" onClick={() => setConfirming(true)}>Sair do Especial de Natal</button>)}
    </>}
    {state.actionError && state.errorPlan === christmasPlanId && <p role="alert" className="info">{state.actionError}</p>}
  </section>
}
