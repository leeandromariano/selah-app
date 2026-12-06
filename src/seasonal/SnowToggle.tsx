import { CHRISTMAS_THEME_ENABLED, SNOWFALL_ON_HOME } from '../config/seasonalTheme'
import { setSnowPaused, useReducedMotion, useSnowPaused } from './snowPreference'

// Botão de floco de neve ao lado do modo claro/escuro: pausa só a neve, a decoração de Natal continua.
// Não aparece fora da temporada, nem para quem pede menos movimento (essa pessoa já não vê a neve).
export function SnowToggle() {
  const paused = useSnowPaused()
  const reduced = useReducedMotion()
  if (!CHRISTMAS_THEME_ENABLED || !SNOWFALL_ON_HOME || reduced) return null
  return <button type="button" className="appearance-option snow-toggle" aria-label="Neve caindo" aria-pressed={!paused}
    title={paused ? 'Ligar a neve da tela inicial' : 'Pausar a neve da tela inicial'} onClick={() => setSnowPaused(!paused)}>
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 2v20M3.34 7l17.32 10M3.34 17 20.66 7M9.5 3.5 12 6l2.5-2.5M9.5 20.5 12 18l2.5 2.5M3.6 10.4 7 9.1 6.4 5.5M20.4 13.6 17 14.9l.6 3.6M6.4 18.5 7 14.9l-3.4-1.3M17.6 5.5 17 9.1l3.4 1.3" />
      {paused && <path d="M4 4 20 20" strokeWidth="2.2" />}
    </svg>
  </button>
}
