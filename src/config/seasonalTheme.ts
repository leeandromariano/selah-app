// Decoração de Natal. DEPOIS DO NATAL: mude CHRISTMAS_THEME_ENABLED para false e publique.
// A identidade original continua intacta: as artes de /public/home e os estilos padrão não foram alterados; o tema só
// troca as imagens (pasta /public/natal) e soma estilos de src/seasonal. O Especial de Lucas não depende desta opção.
export const CHRISTMAS_THEME_ENABLED: boolean = false
// Neve caindo, somente na tela inicial. Quem pede "menos movimento" no aparelho nunca vê a neve.
export const SNOWFALL_ON_HOME: boolean = true

export type SeasonScreen = 'inicio' | 'devocionais' | 'biblia' | 'jornada'

// Só estas quatro telas recebem o tema.
export function seasonScreen(page: string, enabled: boolean = CHRISTMAS_THEME_ENABLED): SeasonScreen | undefined {
  if (!enabled) return undefined
  if (page === 'inicio') return 'inicio'
  if (page === 'historico' || page === 'leitura' || page.startsWith('leitura/')) return 'devocionais'
  if (page === 'biblia' || page.startsWith('biblia/')) return 'biblia'
  if (page === 'minha-jornada') return 'jornada'
  return undefined
}

export const showSnowfall = (page: string, enabled: boolean = CHRISTMAS_THEME_ENABLED, snow: boolean = SNOWFALL_ON_HOME) =>
  snow && seasonScreen(page, enabled) === 'inicio'

// Troca uma arte padrão pela de Natal; com o tema desligado, devolve a original.
export const seasonArt = (original: string, christmas: string, enabled: boolean = CHRISTMAS_THEME_ENABLED) =>
  enabled ? `/natal/v2/${christmas}.webp` : original
