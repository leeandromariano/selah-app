import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { specialAchievements } from './achievements'
import type { AchievementKey, EarnedAchievement } from './achievements'
import { SpecialBadge } from './SpecialBadge'

const earnedOn = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: 'long', year: 'numeric' })

// A fileira mostra só as medalhas; a descrição abre em um popup ao tocar (ou Enter/Espaço) em uma delas.
export function SpecialAchievements({ items }: { items: EarnedAchievement[] }) {
  const [selectedBadge, setSelectedBadge] = useState<AchievementKey | null>(null)
  const selected = items.find(item => item.key === selectedBadge)
  const single = items.length === 1
  return <>
    <ul className={`journey-medals${single ? ' is-single' : ''}`} aria-label="Insígnias especiais">{items.map(item => <li key={item.key}>
      <button type="button" aria-haspopup="dialog" onClick={() => setSelectedBadge(item.key)}>
        <SpecialBadge badge={item.key} size={single ? 180 : 96} /><span>{specialAchievements[item.key].name}</span>
      </button>
    </li>)}</ul>
    {selected && <BadgePopup item={selected} onClose={() => setSelectedBadge(null)} />}
  </>
}

function BadgePopup({ item, onClose }: { item: EarnedAchievement; onClose: () => void }) {
  const title = useId(), text = useId()
  const close = useRef<HTMLButtonElement>(null)
  const dismiss = useRef(onClose)
  useEffect(() => { dismiss.current = onClose })
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    close.current?.focus()
    // o botão fechar é o único controle do popup: o Tab fica nele
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); dismiss.current() }
      if (event.key === 'Tab') { event.preventDefault(); close.current?.focus() }
    }
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = overflow; opener?.focus() }
  }, [])
  return createPortal(<div className="badge-popup-backdrop" onClick={event => { if (event.target === event.currentTarget) onClose() }}>
    <div className="badge-popup" role="dialog" aria-modal="true" aria-labelledby={title} aria-describedby={text}>
      <button ref={close} type="button" className="badge-popup-close" aria-label="Fechar" onClick={onClose}>×</button>
      <SpecialBadge badge={item.key} size={260} />
      <h3 id={title}>{specialAchievements[item.key].name}</h3>
      <p id={text}>{specialAchievements[item.key].how}</p>
      <strong>Conquistada em {earnedOn(item.earned_at)}</strong>
    </div>
  </div>, document.body)
}
