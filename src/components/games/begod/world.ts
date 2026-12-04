// Begod: mundo isométrico 2.5D. Unidade = célula. O mapa é uma grade N×N; a jornada corre no sentido +x,
// atravessando quatro "rios de sombra" que só ganham ponte de luz depois que o portal anterior é decifrado.
import type { Dir8 } from './atlas'
export type { Dir8 } from './atlas'
export const N = 36
export const TILE_W = 64
export const TILE_H = 32

export type Vec = { x: number; y: number }
export type Dir = 'front' | 'back' | 'left' | 'right'
export type Prop = { kind: 'tree' | 'rock' | 'ruin'; x: number; y: number; v: number }

export const toScreen = (x: number, y: number) => ({ sx: ((x - y) * TILE_W) / 2, sy: ((x + y) * TILE_H) / 2 })
export const toWorld = (sx: number, sy: number): Vec => ({ x: (sx / (TILE_W / 2) + sy / (TILE_H / 2)) / 2, y: (sy / (TILE_H / 2) - sx / (TILE_W / 2)) / 2 })

export const startPoint: Vec = { x: 2.5, y: 18.5 }
// células dos altares (o pedestal ocupa a célula; o jogador o contorna)
export const altarCells: readonly Vec[] = [{ x: 5, y: 18 }, { x: 12, y: 20 }, { x: 19, y: 16 }, { x: 26, y: 19 }, { x: 33, y: 18 }]
export const altarCenters: readonly Vec[] = altarCells.map(cell => ({ x: cell.x + 0.5, y: cell.y + 0.5 }))
// colunas iniciais dos rios (cada rio tem 2 células de largura) e linhas onde a ponte de luz se forma
export const riverColumns: readonly number[] = [8, 15, 22, 29]
export const bridgeRows: readonly number[] = [17, 18, 19]
export const interactRadius = 2.3

export const cellKey = (x: number, y: number) => y * N + x
const inRiver = (x: number) => riverColumns.findIndex(column => x >= column && x <= column + 1)
export const isBridgeCell = (x: number, y: number) => inRiver(x) >= 0 && bridgeRows.includes(y)

function rng(seed: number) {
  let s = seed >>> 0
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296 }
}

export type World = { props: Prop[]; blocked: Set<number> }

// O cenário é sempre o mesmo (semente fixa): pinheiros, pedras e ruínas fora do corredor central.
export function buildWorld(): World {
  const rand = rng(20261225)
  const props: Prop[] = []
  const blocked = new Set<number>()
  const near = (x: number, y: number, list: readonly Vec[], radius: number) => list.some(point => Math.hypot(point.x - x - 0.5, point.y - y - 0.5) < radius)
  const corridor = (x: number, y: number) => y >= 15 && y <= 21 && riverColumns.some(column => x >= column - 3 && x <= column + 4)
  const add = (kind: Prop['kind'], x: number, y: number) => { props.push({ kind, x, y, v: rand() }); blocked.add(cellKey(x, y)) }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const edge = x < 1 || y < 1 || x > N - 2 || y > N - 2
    const river = inRiver(x) >= 0
    const free = near(x, y, [startPoint, ...altarCenters], 2.8) || corridor(x, y) || river
    const roll = rand()
    if (edge && !river) { if (roll < 0.85) add('tree', x, y); continue }
    if (free) continue
    const forest = Math.abs(y - 18) > 4
    if (roll < (forest ? 0.2 : 0.05)) add('tree', x, y)
    else if (roll < (forest ? 0.235 : 0.065)) add('rock', x, y)
  }
  // ruínas iluminadas: duas colunas quebradas ladeando cada altar, fora do caminho
  for (const cell of altarCells) for (const [dx, dy] of [[-2, -2], [2, 2]]) {
    const x = cell.x + dx, y = cell.y + dy
    if (x > 0 && y > 0 && x < N - 1 && y < N - 1 && !blocked.has(cellKey(x, y)) && !isBridgeCell(x, y)) add('ruin', x, y)
  }
  for (const cell of altarCells) blocked.add(cellKey(cell.x, cell.y))
  return { props, blocked }
}

// Uma célula é transitável se estiver no mapa, sem obstáculo e (nos rios) apenas sobre uma ponte já acesa.
export function walkableCell(world: World, unlocked: readonly boolean[], x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= N || y >= N) return false
  if (world.blocked.has(cellKey(x, y))) return false
  const river = inRiver(x)
  if (river < 0) return true
  return bridgeRows.includes(y) && !!unlocked[river]
}

export function canStand(world: World, unlocked: readonly boolean[], x: number, y: number): boolean {
  const r = 0.22
  return [[-r, -r], [r, -r], [-r, r], [r, r]].every(([dx, dy]) => walkableCell(world, unlocked, Math.floor(x + dx), Math.floor(y + dy)))
}

// Menor caminho em A* (8 direções, sem cortar quinas) até a célula transitável mais próxima do ponto pedido.
export function findPath(world: World, unlocked: readonly boolean[], from: Vec, to: Vec): Vec[] {
  const sx = Math.floor(from.x), sy = Math.floor(from.y)
  let tx = Math.floor(to.x), ty = Math.floor(to.y)
  if (!walkableCell(world, unlocked, tx, ty)) {
    let best: Vec | undefined, bestDistance = Infinity
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
      const x = tx + dx, y = ty + dy
      if (!walkableCell(world, unlocked, x, y)) continue
      const distance = Math.hypot(x + 0.5 - to.x, y + 0.5 - to.y)
      if (distance < bestDistance) { best = { x, y }; bestDistance = distance }
    }
    if (!best) return []
    tx = best.x; ty = best.y
  }
  if (sx === tx && sy === ty) return [{ x: tx + 0.5, y: ty + 0.5 }]
  const g = new Map<number, number>([[cellKey(sx, sy), 0]])
  const parent = new Map<number, number>()
  const open: { key: number; f: number }[] = [{ key: cellKey(sx, sy), f: 0 }]
  const closed = new Set<number>()
  const octile = (x: number, y: number) => { const dx = Math.abs(x - tx), dy = Math.abs(y - ty); return dx + dy + (Math.SQRT2 - 2) * Math.min(dx, dy) }
  while (open.length) {
    let index = 0
    for (let i = 1; i < open.length; i++) if (open[i].f < open[index].f) index = i
    const { key } = open.splice(index, 1)[0]
    if (closed.has(key)) continue
    closed.add(key)
    const cx = key % N, cy = Math.floor(key / N)
    if (cx === tx && cy === ty) {
      const out: Vec[] = []
      for (let k: number | undefined = key; k !== undefined && k !== cellKey(sx, sy); k = parent.get(k)) out.push({ x: (k % N) + 0.5, y: Math.floor(k / N) + 0.5 })
      return out.reverse()
    }
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue
      const nx = cx + dx, ny = cy + dy
      if (!walkableCell(world, unlocked, nx, ny)) continue
      if (dx && dy && (!walkableCell(world, unlocked, cx + dx, cy) || !walkableCell(world, unlocked, cx, cy + dy))) continue
      const nk = cellKey(nx, ny)
      const cost = (g.get(key) ?? 0) + (dx && dy ? Math.SQRT2 : 1)
      if (cost < (g.get(nk) ?? Infinity)) { g.set(nk, cost); parent.set(nk, key); open.push({ key: nk, f: cost + octile(nx, ny) }) }
    }
  }
  return []
}

// Direção do desenho a partir do movimento no mundo: em tela, +x desce para a direita e +y desce para a esquerda.
export function facing(dx: number, dy: number, previous: Dir): Dir {
  const sx = dx - dy, sy = dx + dy
  if (Math.abs(sx) < 1e-6 && Math.abs(sy) < 1e-6) return previous
  if (Math.abs(sx) > Math.abs(sy) * 0.8) return sx > 0 ? 'right' : 'left'
  return sy > 0 ? 'front' : 'back'
}

// Oito direções da tela (leste = direita, sul = para baixo), a partir do movimento no mundo.
const OCTANTS: readonly Dir8[] = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE']
export function facing8(dx: number, dy: number, previous: Dir8): Dir8 {
  const sx = dx - dy, sy = dx + dy
  if (Math.abs(sx) < 1e-6 && Math.abs(sy) < 1e-6) return previous
  const turns = Math.round(Math.atan2(sy, sx) / (Math.PI / 4))
  return OCTANTS[((turns % 8) + 8) % 8]
}

// Vetor na tela (cima = y negativo) convertido em direção no mundo, já normalizado.
export function screenToWorldDirection(vx: number, vy: number): Vec {
  const w = toWorld(vx, vy)
  const length = Math.hypot(w.x, w.y)
  return length < 1e-9 ? { x: 0, y: 0 } : { x: w.x / length, y: w.y / length }
}

export const nearestAltar = (position: Vec, solved: readonly boolean[]): number => {
  let best = -1, bestDistance = interactRadius
  altarCenters.forEach((center, index) => {
    const distance = Math.hypot(center.x - position.x, center.y - position.y)
    if (!solved[index] && distance < bestDistance) { best = index; bestDistance = distance }
  })
  return best
}

// Ponte de luz que fica acesa quando o altar `index` é resolvido (o último altar não tem ponte).
export const bridgeFor = (altar: number): number => (altar < riverColumns.length ? altar : -1)
