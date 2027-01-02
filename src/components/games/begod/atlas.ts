// Begod: recortes (em pixels dos .webp) de cada peça nas folhas de arte. Fundo já transparente.
export type Rect = { x: number; y: number; w: number; h: number }
export type Dir8 = 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW' | 'N' | 'NE'

export const ART_BASE = '/assets/games/begod-christmas/'
export const SHEETS = { walk: 'begod-walk-sheet.webp', env: 'env-assets.webp', rocks: 'env-rocks.webp', portals: 'portals-sheet.webp', terrain: 'terrain-kit.webp' } as const

// ---- Begod andando: grade 4×4 de quadros de 672×378 (2688×1512) ----
export const WALK_CELL = { w: 672, h: 378, cols: 4 }
// Quadros usados em cada direção da tela (índice = linha*4 + coluna); `flip` espelha o desenho.
export const WALK_FRAMES: Record<Dir8, { frames: readonly number[]; flip: boolean }> = {
  SE: { frames: [0, 1, 2, 3], flip: false },
  SW: { frames: [0, 1, 2, 3], flip: true },
  E: { frames: [4, 5, 6, 7], flip: false },
  W: { frames: [4, 5, 6, 7], flip: true },
  S: { frames: [8, 9, 10, 11], flip: false },
  NE: { frames: [13, 14, 15, 14], flip: false },
  NW: { frames: [13, 14, 15, 14], flip: true },
  N: { frames: [13, 14, 15, 14], flip: false },
}
// Centro da lamparina em cada quadro (pixels do quadro; null = escondida pelo corpo)
export const WALK_LANTERN: readonly (readonly [number, number] | null)[] = [[288,277],[314,283],null,null,[369,247],[403,253],[391,289],[405,269],[266,234],[295,252],[292,233],[310,253],[392,231],null,[429,248],[406,220]]
export const WALK_SCALE = 0.3 // altura do Begod ≈ 100 px na tela
export const WALK_ANCHOR = { x: 0.5, y: 0.9 } // pés dentro do quadro

// ---- cenário ----
export type PieceDef = Rect & { scale: number; base: number } // base: pixels da arte entre o chão e a borda de baixo
export const TREES: readonly PieceDef[] = [
  { x: 104, y: 177, w: 364, h: 642, scale: 0.2, base: 10 },
  { x: 468, y: 120, w: 317, h: 605, scale: 0.2, base: 10 },
  { x: 785, y: 146, w: 285, h: 470, scale: 0.21, base: 10 },
  { x: 209, y: 803, w: 198, h: 282, scale: 0.22, base: 8 },
  { x: 433, y: 736, w: 230, h: 339, scale: 0.21, base: 8 },
  { x: 657, y: 636, w: 261, h: 392, scale: 0.2, base: 8 },
  { x: 960, y: 616, w: 245, h: 401, scale: 0.2, base: 8 },
]
export const RUINS: readonly PieceDef[] = [
  { x: 2186, y: 83, w: 136, h: 376, scale: 0.2, base: 10 },
  { x: 2384, y: 172, w: 126, h: 313, scale: 0.22, base: 10 },
  { x: 1445, y: 694, w: 146, h: 402, scale: 0.2, base: 10 },
  { x: 1409, y: 250, w: 704, h: 397, scale: 0.12, base: 14 },
  { x: 1784, y: 511, w: 84, h: 209, scale: 0.3, base: 6 },
]
export const BRIDGE: PieceDef = { x: 1920, y: 569, w: 631, h: 313, scale: 0.17, base: 18 }
export const ROCKS: readonly PieceDef[] = [
  { x: 88, y: 699, w: 364, h: 276, scale: 0.2, base: 30 },
  { x: 957, y: 714, w: 354, h: 258, scale: 0.2, base: 30 },
  { x: 1351, y: 727, w: 418, h: 250, scale: 0.18, base: 30 },
  { x: 1808, y: 718, w: 356, h: 252, scale: 0.2, base: 30 },
  { x: 119, y: 1159, w: 300, h: 193, scale: 0.22, base: 14 },
  { x: 866, y: 1181, w: 239, h: 161, scale: 0.22, base: 12 },
]

// ---- portais proféticos (folha 2752×1536): em cima apagados, embaixo acesos com feixe de luz ----
export const PORTALS: readonly { off: PieceDef; on: PieceDef }[] = [
  { off: { x: 239, y: 243, w: 244, h: 372, scale: 0.3, base: 14 }, on: { x: 193, y: 813, w: 342, h: 513, scale: 0.3, base: 34 } },
  { off: { x: 705, y: 223, w: 341, h: 424, scale: 0.24, base: 14 }, on: { x: 705, y: 898, w: 342, h: 428, scale: 0.24, base: 14 } },
  { off: { x: 1215, y: 171, w: 352, h: 497, scale: 0.23, base: 14 }, on: { x: 1210, y: 814, w: 347, h: 514, scale: 0.23, base: 30 } },
  { off: { x: 1692, y: 330, w: 466, h: 326, scale: 0.18, base: 14 }, on: { x: 1694, y: 796, w: 463, h: 540, scale: 0.18, base: 14 } },
  { off: { x: 2298, y: 269, w: 244, h: 358, scale: 0.3, base: 14 }, on: { x: 2258, y: 814, w: 341, h: 512, scale: 0.3, base: 34 } },
]

// ---- chão: lajes de neve (folha 1376×768); a face de cima mede ≈ 204 px e vira 1 célula (≈ 66 px na tela) ----
export const TERRAIN_PLAIN: readonly PieceDef[] = [
  { x: 47, y: 111, w: 208, h: 118, scale: 0.325, base: 0 },
  { x: 264, y: 110, w: 209, h: 119, scale: 0.325, base: 0 },
  { x: 50, y: 329, w: 205, h: 124, scale: 0.325, base: 0 },
]
export const TERRAIN_DETAIL: readonly PieceDef[] = [
  { x: 485, y: 109, w: 202, h: 119, scale: 0.325, base: 0 },
  { x: 1122, y: 107, w: 210, h: 122, scale: 0.325, base: 0 },
]
