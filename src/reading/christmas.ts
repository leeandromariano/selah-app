// Especial de Natal 2026: o Evangelho de Lucas, um capítulo por dia, de 1º a 24 de dezembro.
// Cada capítulo abre às 8h de Brasília, no mesmo dia para todos (quem entra depois encontra os anteriores já abertos).
// O banco repete a mesma regra ao marcar um dia como lido (reading_plan_released).
export const christmasPlanId = 'natal-lucas-2026'
export const christmasDays = 24

// Brasília é UTC−3 (sem horário de verão): 8h = 11h UTC.
export const unlockAt = (day: number) => Date.UTC(2026, 11, day, 11)
export function releasedDays(now: number): number {
  if (now < unlockAt(1)) return 0
  return Math.min(christmasDays, Math.floor((now - unlockAt(1)) / 86400000) + 1)
}
// O destaque na página inicial vale até o dia do Natal; depois o plano só aparece para quem participou.
export const christmasSeason = (now: number) => now < Date.UTC(2026, 11, 26, 3)
export const unlockLabel = (day: number) => `${day === 1 ? '1º' : day} de dezembro, às 8h`

// Tema e versículo destaque de cada capítulo de Lucas. Só a referência fica no app: o texto vem da API da Bíblia.
export const christmasVerses: readonly { theme: string; verse: number }[] = [
  { theme: 'O Filho do Altíssimo é anunciado', verse: 32 },
  { theme: 'O Salvador nasceu', verse: 11 },
  { theme: 'O Filho amado', verse: 22 },
  { theme: 'Ungido para anunciar boas-novas', verse: 18 },
  { theme: 'Ele chama pecadores', verse: 32 },
  { theme: 'A misericórdia do Pai', verse: 36 },
  { theme: 'A fé que recebe paz', verse: 50 },
  { theme: 'Quem é este?', verse: 25 },
  { theme: 'Seguir levando a cruz', verse: 23 },
  { theme: 'Amar a Deus e ao próximo', verse: 27 },
  { theme: 'Jesus ensina a orar', verse: 9 },
  { theme: 'O verdadeiro tesouro', verse: 34 },
  { theme: 'O coração que quer acolher', verse: 34 },
  { theme: 'O caminho da humildade', verse: 11 },
  { theme: 'O Pai que corre ao encontro', verse: 20 },
  { theme: 'Um só Senhor', verse: 13 },
  { theme: 'Gratidão e fé', verse: 19 },
  { theme: 'O que é possível para Deus', verse: 27 },
  { theme: 'Buscar e salvar os perdidos', verse: 10 },
  { theme: 'A pedra principal', verse: 17 },
  { theme: 'Palavras que não passam', verse: 33 },
  { theme: 'Em memória de mim', verse: 19 },
  { theme: 'O perdão na cruz', verse: 34 },
  { theme: 'Ele ressuscitou', verse: 6 },
]
