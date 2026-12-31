// Plano de férias: Provérbios, um capítulo por dia, de 1º a 31 de janeiro de 2027.
// Cada capítulo abre às 7h de Brasília, no mesmo dia para todos. O banco repete a regra (reading_plan_released).
export const proverbsPlanId = 'proverbios-31-dias'
export const proverbsDays = 31

// Brasília é UTC−3: 7h = 10h UTC.
export const proverbsUnlockAt = (day: number) => Date.UTC(2027, 0, day, 10)
export function proverbsReleased(now: number): number {
  if (now < proverbsUnlockAt(1)) return 0
  return Math.min(proverbsDays, Math.floor((now - proverbsUnlockAt(1)) / 86400000) + 1)
}
// O destaque na página inicial vale até o fim de janeiro.
export const proverbsSeason = (now: number) => now < Date.UTC(2027, 1, 1, 3)
export const proverbsUnlockLabel = (day: number) => `${day === 1 ? '1º' : day} de janeiro, às 7h`

export const proverbsThemes: readonly string[] = [
  'O princípio da sabedoria', 'Buscar como a um tesouro', 'Confiar de todo o coração', 'Guardar o coração',
  'Fidelidade e cuidado', 'Aprender com a formiga', 'Fugir da sedução', 'A Sabedoria chama',
  'Dois banquetes', 'O justo e o insensato', 'Integridade e generosidade', 'Palavras que curam',
  'A companhia que forma', 'O caminho que parece certo', 'A resposta branda', 'Planos entregues a Deus',
  'O amigo em todo tempo', 'O poder da língua', 'Compaixão e paciência', 'Domínio próprio',
  'O coração nas mãos do Senhor', 'O bom nome', 'Atenção aos excessos', 'Levantar depois de cair',
  'A palavra dita a seu tempo', 'Longe da tolice', 'Amizade que afia', 'Confessar e alcançar misericórdia',
  'Ouvir a correção', 'Nem pobreza nem riqueza', 'A mulher virtuosa',
]
