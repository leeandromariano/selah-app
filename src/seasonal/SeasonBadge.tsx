import { CHRISTMAS_THEME_ENABLED } from '../config/seasonalTheme'

export function SeasonBadge() {
  if (!CHRISTMAS_THEME_ENABLED) return null
  return <p className="season-badge"><img src="/natal/v2/presenca.webp" alt="" width="26" height="26" decoding="async" />Especial de Natal</p>
}
