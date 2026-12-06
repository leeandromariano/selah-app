// Begod: carregador seguro das folhas de arte. Cada folha falha sozinha (null) e o desenho cai no vetor correspondente.
import { ART_BASE, BRIDGE, PORTALS, ROCKS, RUINS, SHEETS, TERRAIN_DETAIL, TERRAIN_PLAIN, TREES } from './atlas'
import type { PieceDef } from './atlas'

export type Piece = { img: CanvasImageSource; sx: number; sy: number; w: number; h: number; scale: number; base: number }
export type Art = {
  walk: HTMLImageElement | null
  trees: Piece[] | null; ruins: Piece[] | null; bridge: Piece | null
  rocks: Piece[] | null
  ground: { plain: Piece[]; detail: Piece[] } | null
  portals: { off: Piece; on: Piece }[] | null
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise(resolve => {
    try {
      const img = new Image()
      img.onload = () => resolve(img.naturalWidth > 0 ? img : null)
      img.onerror = () => resolve(null)
      img.src = src
    } catch { resolve(null) }
  })
}

const piece = (img: CanvasImageSource, d: PieceDef): Piece => ({ img, sx: d.x, sy: d.y, w: d.w, h: d.h, scale: d.scale, base: d.base })

// O feixe de luz da arte acesa termina em corte seco: some suavemente no topo (o resto é desenhado no Canvas).
function fadedTop(img: HTMLImageElement, d: PieceDef): Piece | null {
  try {
    const canvas = document.createElement('canvas'); canvas.width = d.w; canvas.height = d.h
    const g = canvas.getContext('2d')
    if (!g) return null
    g.drawImage(img, d.x, d.y, d.w, d.h, 0, 0, d.w, d.h)
    const fade = g.createLinearGradient(0, 0, 0, d.h * 0.4)
    fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, 'rgba(0,0,0,1)')
    g.globalCompositeOperation = 'destination-in'; g.fillStyle = fade; g.fillRect(0, 0, d.w, d.h)
    return { img: canvas, sx: 0, sy: 0, w: d.w, h: d.h, scale: d.scale, base: d.base }
  } catch { return null }
}

export async function loadArt(): Promise<Art> {
  const [walk, env, rocks, portals, terrain] = await Promise.all([
    loadImage(ART_BASE + SHEETS.walk), loadImage(ART_BASE + SHEETS.env), loadImage(ART_BASE + SHEETS.rocks), loadImage(ART_BASE + SHEETS.portals), loadImage(ART_BASE + SHEETS.terrain),
  ])
  let portalPieces: Art['portals'] = null
  if (portals) {
    const built = PORTALS.map(p => ({ off: piece(portals, p.off), on: fadedTop(portals, p.on) }))
    portalPieces = built.every(p => p.on) ? built.map(p => ({ off: p.off, on: p.on as Piece })) : null
  }
  return {
    walk,
    trees: env ? TREES.map(d => piece(env, d)) : null,
    ruins: env ? RUINS.map(d => piece(env, d)) : null,
    bridge: env ? piece(env, BRIDGE) : null,
    rocks: rocks ? ROCKS.map(d => piece(rocks, d)) : null,
    portals: portalPieces,
    ground: terrain ? { plain: TERRAIN_PLAIN.map(d => piece(terrain, d)), detail: TERRAIN_DETAIL.map(d => piece(terrain, d)) } : null,
  }
}

export const emptyArt = (): Art => ({ walk: null, trees: null, ruins: null, bridge: null, rocks: null, portals: null, ground: null })

// Desenha a peça com o centro da borda de baixo em (x, y); `k` multiplica a escala.
export function drawPiece(ctx: CanvasRenderingContext2D, p: Piece, x: number, y: number, k = 1, flip = false) {
  const dw = p.w * p.scale * k, dh = p.h * p.scale * k, lift = p.base * p.scale * k
  if (!flip) return ctx.drawImage(p.img, p.sx, p.sy, p.w, p.h, x - dw / 2, y - dh + lift, dw, dh)
  ctx.save(); ctx.translate(x, 0); ctx.scale(-1, 1)
  ctx.drawImage(p.img, p.sx, p.sy, p.w, p.h, -dw / 2, y - dh + lift, dw, dh)
  ctx.restore()
}
