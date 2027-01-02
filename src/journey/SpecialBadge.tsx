import { useState } from 'react'
import type { AchievementKey } from './achievements'

// Arte de cada insígnia. Sem arte, aparece o selo desenhado em SVG.
const art: Partial<Record<AchievementKey, string>> = {
  'begod-estrela-belem': `${import.meta.env.BASE_URL}assets/games/begod-christmas/badge-guardiao-estrela.webp`,
  'natal-lucas-2026': `${import.meta.env.BASE_URL}assets/games/begod-christmas/badge-historia-de-jesus.webp`,
}

// Medalha de uma conquista. Se não houver arte ou a imagem não carregar, mostra o selo em SVG.
export function SpecialBadge({ badge, size = 72, earned = true }: { badge: AchievementKey; size?: number; earned?: boolean }) {
  const src = art[badge]
  const [failed, setFailed] = useState(false)
  if (!src || failed) return <StarBadge size={size} earned={earned} />
  return <img className={`special-badge${earned ? ' is-earned' : ' is-locked'}`} src={src} width={size} height={size} alt="" onError={() => setFailed(true)} />
}

// Selo reserva: estrela de oito pontas em brasa (#FF5500) sobre vidro escuro.
function StarBadge({ size, earned }: { size: number; earned: boolean }) {
  const points = Array.from({ length: 16 }, (_, i) => { const a = (Math.PI / 8) * i - Math.PI / 2, r = i % 2 ? 15 : 34; return `${(50 + r * Math.cos(a)).toFixed(1)},${(50 + r * Math.sin(a)).toFixed(1)}` }).join(' ')
  return <svg className={`special-badge${earned ? ' is-earned' : ''}`} width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
    <defs>
      <radialGradient id="sb-glass" cx="50%" cy="38%" r="70%"><stop offset="0" stopColor="#2a2d36" /><stop offset="1" stopColor="#0D0E11" /></radialGradient>
      <radialGradient id="sb-star" cx="50%" cy="50%" r="60%"><stop offset="0" stopColor="#FFE2B0" /><stop offset=".45" stopColor="#FF8A3D" /><stop offset="1" stopColor="#FF5500" /></radialGradient>
    </defs>
    <circle cx="50" cy="50" r="47" fill="url(#sb-glass)" stroke={earned ? '#FF5500' : '#4a4d57'} strokeWidth="2.5" />
    <circle cx="50" cy="50" r="41" fill="none" stroke="#F4F1EA" strokeOpacity=".18" strokeWidth="1" />
    <polygon points={points} fill={earned ? 'url(#sb-star)' : '#3a3d47'} stroke={earned ? '#FFE2B0' : '#4a4d57'} strokeWidth=".8" strokeLinejoin="round" />
    <circle cx="50" cy="50" r="4.2" fill={earned ? '#FFF6E5' : '#4a4d57'} />
  </svg>
}
