// Begod: desenho do mundo isométrico no Canvas 2D (chão, ponte de luz, cenário, altares, personagem e neve).
import { N, TILE_H, TILE_W, altarCenters, bridgeRows, riverColumns, startPoint, toScreen } from './world'
import type { Dir, Dir8, Prop, World } from './world'
import { WALK_ANCHOR, WALK_CELL, WALK_FRAMES, WALK_LANTERN, WALK_SCALE } from './atlas'
import { drawPiece } from './sprites'
import type { Art } from './sprites'

export type Sprite = { canvas: HTMLCanvasElement; cell: number }
export type Flake = { x: number; y: number; r: number; v: number; drift: number }
export type Item = { depth: number; kind: Prop['kind'] | 'altar'; x: number; y: number; v: number; index: number }
export type Hero = { x: number; y: number; dir: Dir; dir8: Dir8; phase: number; moving: boolean }
export type Scene = {
  ctx: CanvasRenderingContext2D; w: number; h: number; cam: { sx: number; sy: number }; time: number
  world: World; items: readonly Item[]; unlocked: readonly boolean[]; solved: readonly boolean[]
  hero: Hero; sprite: Sprite | null; art: Art; snow: Flake[]; dt: number
}

const ORANGE = '#FF5500'
const hash = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }

export function buildItems(world: World): Item[] {
  const items: Item[] = world.props.map(p => ({ depth: p.x + p.y + 1, kind: p.kind, x: p.x + 0.5, y: p.y + 0.5, v: p.v, index: -1 }))
  altarCenters.forEach((c, index) => items.push({ depth: c.x + c.y, kind: 'altar', x: c.x, y: c.y, v: 0, index }))
  return items.sort((a, b) => a.depth - b.depth)
}

export const makeSnow = (count: number, w: number, h: number): Flake[] =>
  Array.from({ length: count }, (_, i) => ({ x: (hash(i, 1) * w) | 0, y: (hash(i, 2) * h) | 0, r: 0.8 + hash(i, 3) * 2, v: 18 + hash(i, 4) * 40, drift: hash(i, 5) * 6.28 }))

// ---- sprite sheet (4 colunas: frente, costas, esquerda, direita; 4 linhas: parado + 3 passos) ----
// Recorta o fundo escuro de cada quadro: tudo o que difere do fundo é boneco/lanterna; a máscara é dilatada e suavizada,
// o que mantém as calças escuras e deixa só um contorno macio (sem mancha) ao redor.
export function loadSprite(src: string, threshold = 28, grow = 5, soften = 2): Promise<Sprite | null> {
  return new Promise(resolve => {
    const img = new Image()
    img.onload = () => {
      try {
        const size = img.naturalWidth, cell = Math.floor(size / 4)
        if (!size || img.naturalHeight !== size) return resolve(null)
        const canvas = document.createElement('canvas'); canvas.width = size; canvas.height = size
        const g = canvas.getContext('2d', { willReadFrequently: true })
        if (!g) return resolve(null)
        g.drawImage(img, 0, 0)
        const data = g.getImageData(0, 0, size, size), px = data.data
        const figure = new Uint8Array(cell * cell), wide = new Uint8Array(cell * cell), alpha = new Float32Array(cell * cell)
        for (let row = 0; row < 4; row++) for (let col = 0; col < 4; col++) {
          const ox = col * cell, oy = row * cell, ref = (oy * size + ox) * 4
          const bg = [px[ref], px[ref + 1], px[ref + 2]]
          for (let y = 0; y < cell; y++) for (let x = 0; x < cell; x++) {
            const i = ((oy + y) * size + ox + x) * 4
            figure[y * cell + x] = px[i + 3] > 10 && Math.max(Math.abs(px[i] - bg[0]), Math.abs(px[i + 1] - bg[1]), Math.abs(px[i + 2] - bg[2])) > threshold ? 1 : 0
          }
          // dilatação separável (horizontal e depois vertical)
          for (let y = 0; y < cell; y++) for (let x = 0; x < cell; x++) {
            let on = 0
            for (let k = Math.max(0, x - grow); k <= Math.min(cell - 1, x + grow) && !on; k++) on = figure[y * cell + k]
            wide[y * cell + x] = on
          }
          for (let y = 0; y < cell; y++) for (let x = 0; x < cell; x++) {
            let on = 0
            for (let k = Math.max(0, y - grow); k <= Math.min(cell - 1, y + grow) && !on; k++) on = wide[k * cell + x]
            alpha[y * cell + x] = on
          }
          // suaviza a borda (desfoque de caixa) e aplica como transparência
          for (let y = 0; y < cell; y++) for (let x = 0; x < cell; x++) {
            let sum = 0, n = 0
            for (let dy = -soften; dy <= soften; dy++) for (let dx = -soften; dx <= soften; dx++) {
              const xx = x + dx, yy = y + dy
              if (xx < 0 || yy < 0 || xx >= cell || yy >= cell) continue
              sum += alpha[yy * cell + xx]; n++
            }
            px[((oy + y) * size + ox + x) * 4 + 3] = Math.round((sum / n) * 255)
          }
        }
        g.putImageData(data, 0, 0)
        resolve({ canvas, cell })
      } catch { resolve(null) }
    }
    img.onerror = () => resolve(null)
    img.src = src
  })
}

// ---- chão ----
function diamond(ctx: CanvasRenderingContext2D, sx: number, sy: number) {
  ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + TILE_W / 2, sy + TILE_H / 2); ctx.lineTo(sx, sy + TILE_H); ctx.lineTo(sx - TILE_W / 2, sy + TILE_H / 2); ctx.closePath()
}

function drawGround(s: Scene) {
  const { ctx, w, h, cam, time } = s
  const lights = [{ x: s.hero.x, y: s.hero.y, r: 8.5, k: 1 }, ...altarCenters.filter((_, i) => s.solved[i]).map(c => ({ x: c.x, y: c.y, r: 6, k: 0.8 }))]
  const left = cam.sx - w / 2 - TILE_W, right = cam.sx + w / 2 + TILE_W, top = cam.sy - h / 2 - TILE_H, bottom = cam.sy + h / 2 + TILE_H
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const { sx, sy } = toScreen(x, y)
    if (sx < left || sx > right || sy < top || sy > bottom) continue
    const river = riverColumns.findIndex(c => x >= c && x <= c + 1)
    diamond(ctx, sx, sy)
    if (river >= 0) {
      const bridge = bridgeRows.includes(y)
      if (bridge && s.unlocked[river]) {
        const g = ctx.createLinearGradient(sx - 32, sy, sx + 32, sy + 32)
        g.addColorStop(0, 'rgba(255,85,0,.78)'); g.addColorStop(1, 'rgba(255,170,70,.62)')
        ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = 'rgba(255,220,160,.55)'; ctx.lineWidth = 1; ctx.stroke()
      } else {
        ctx.fillStyle = '#06070a'; ctx.fill()
        ctx.strokeStyle = bridge ? `rgba(255,85,0,${0.2 + 0.1 * Math.sin(time * 2 + y)})` : 'rgba(255,85,0,.08)'; ctx.setLineDash(bridge ? [4, 5] : []); ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([])
      }
      continue
    }
    const ground = s.art.ground
    if (ground) {
      // laje de neve da arte; o escuro da noite e o calor da luz entram por cima, só dentro do losango
      const roll = hash(x * 3 + 1, y * 5 + 2)
      const list = roll < 0.06 ? ground.detail : ground.plain
      const tile = list[Math.floor(hash(y, x + 7) * 977) % list.length]
      const dw = tile.w * tile.scale, dh = tile.h * tile.scale
      ctx.drawImage(tile.img, tile.sx, tile.sy, tile.w, tile.h, sx - dw / 2, sy - 1, dw, dh)
      let near = 0
      for (const light of lights) near = Math.max(near, light.k * Math.pow(Math.max(0, 1 - Math.hypot(x + 0.5 - light.x, y + 0.5 - light.y) / light.r), 1.5))
      diamond(ctx, sx, sy); ctx.fillStyle = `rgba(6,8,16,${0.58 * (1 - near)})`; ctx.fill()
      if (near > 0.02) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,120,40,${0.3 * near})`; ctx.fill(); ctx.restore() }
      continue
    }
    // neve noturna iluminada: a lanterna e os altares acesos esquentam o chão ao redor
    let lit = 0
    for (const light of lights) lit = Math.max(lit, light.k * Math.pow(Math.max(0, 1 - Math.hypot(x + 0.5 - light.x, y + 0.5 - light.y) / light.r), 1.5))
    // neve azulada no escuro, mudando para um branco-alaranjado onde a luz chega (mistura em RGB, sem passar pelo verde)
    const c = 20 + hash(x, y) * 8 + ((x + y) % 2 ? 1.5 : 0), warm = 0.62 + hash(y, x) * 0.1
    ctx.fillStyle = `rgb(${Math.round(c * 0.9 * (1 - lit) + 238 * warm * lit)},${Math.round(c * 1.02 * (1 - lit) + 172 * warm * lit)},${Math.round(c * 1.35 * (1 - lit) + 112 * warm * lit)})`; ctx.fill()
    ctx.strokeStyle = 'rgba(244,241,234,.035)'; ctx.lineWidth = 1; ctx.stroke()
  }
}

// ponte de pedra sobre cada rio de sombra, assim que o portal anterior é decifrado
function drawBridges(s: Scene) {
  const bridge = s.art.bridge
  if (!bridge) return
  riverColumns.forEach((column, i) => {
    if (!s.unlocked[i]) return
    const { sx, sy } = toScreen(column + 1, 18.5)
    glow(s.ctx, sx, sy + 16, 90, 'rgba(255,110,30,.55)', 0.35 + 0.06 * Math.sin(s.time * 3 + i))
    drawPiece(s.ctx, bridge, sx, sy + 22, 1.15, true)
  })
}

// trilha de luz que liga o começo aos marcos; acesa até o último altar resolvido
function drawTrail(s: Scene) {
  const { ctx } = s
  const route = [startPoint]
  altarCenters.forEach((c, i) => { route.push(c); if (i < riverColumns.length) route.push({ x: riverColumns[i] + 1, y: 18.5 }) })
  const progress = s.solved.filter(Boolean).length
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1], b = route[i]
    const lit = i <= 2 * progress + 1 // a luz chega ao próximo altar e acende a ponte seguinte
    // a trilha serpenteia entre os marcos (zero nas pontas, para encaixar nos altares e nas pontes)
    ctx.beginPath()
    for (let k = 0; k <= 28; k++) {
      const u = k / 28, wave = Math.sin(u * 6.2832 + i) * 1.1 * Math.sin(u * Math.PI)
      const p = toScreen(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u + wave)
      if (k) ctx.lineTo(p.sx, p.sy); else ctx.moveTo(p.sx, p.sy)
    }
    if (lit) { ctx.strokeStyle = 'rgba(255,85,0,.28)'; ctx.lineWidth = 9; ctx.stroke(); ctx.strokeStyle = 'rgba(255,180,90,.85)'; ctx.lineWidth = 2; ctx.stroke() }
    else { ctx.strokeStyle = 'rgba(255,100,20,.42)'; ctx.lineWidth = 2.2; ctx.setLineDash([2, 8]); ctx.stroke(); ctx.setLineDash([]) }
  }
}

// ---- cenário ----
function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha: number) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color); g.addColorStop(1, 'rgba(255,85,0,0)')
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = alpha; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill(); ctx.restore()
}

function drawTree(ctx: CanvasRenderingContext2D, sx: number, sy: number, v: number, art: Art) {
  if (art.trees) {
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(sx, sy, 24, 8, 0, 0, 6.2832); ctx.fill()
    return drawPiece(ctx, art.trees[Math.floor(v * 977) % art.trees.length], sx, sy, 0.9 + (v * 13 % 1) * 0.3, v * 7 % 1 > 0.5)
  }
  const k = 0.85 + v * 0.55, height = 74 * k, width = 38 * k
  ctx.fillStyle = 'rgba(0,0,0,.32)'; ctx.beginPath(); ctx.ellipse(sx, sy, width * 0.6, width * 0.22, 0, 0, 6.2832); ctx.fill()
  ctx.fillStyle = '#2a1d16'; ctx.fillRect(sx - 3, sy - 10 * k, 6, 10 * k)
  const tiers = ['#12292a', '#173630', '#1d433a']
  tiers.forEach((color, i) => {
    const base = sy - 8 * k - i * height * 0.26, half = (width * (1 - i * 0.24)) / 2, apex = base - height * 0.4
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(sx - half, base); ctx.lineTo(sx, apex); ctx.lineTo(sx + half, base); ctx.closePath(); ctx.fill()
    ctx.fillStyle = 'rgba(214,226,240,.86)'; ctx.beginPath(); ctx.moveTo(sx - half * 0.55, base - (base - apex) * 0.45); ctx.lineTo(sx, apex); ctx.lineTo(sx + half * 0.55, base - (base - apex) * 0.45); ctx.lineTo(sx + half * 0.2, base - (base - apex) * 0.34); ctx.lineTo(sx - half * 0.15, base - (base - apex) * 0.42); ctx.closePath(); ctx.fill()
  })
}

function drawRock(ctx: CanvasRenderingContext2D, sx: number, sy: number, v: number, art: Art) {
  if (art.rocks) return drawPiece(ctx, art.rocks[Math.floor(v * 977) % art.rocks.length], sx, sy, 0.8 + (v * 13 % 1) * 0.3, v * 7 % 1 > 0.5)
  const rx = 14 + v * 7
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(sx, sy + 1, rx * 1.1, rx * 0.4, 0, 0, 6.2832); ctx.fill()
  ctx.fillStyle = '#3a4150'; ctx.beginPath(); ctx.ellipse(sx, sy - rx * 0.4, rx, rx * 0.62, 0, 0, 6.2832); ctx.fill()
  ctx.fillStyle = 'rgba(220,230,245,.85)'; ctx.beginPath(); ctx.ellipse(sx - 1, sy - rx * 0.75, rx * 0.7, rx * 0.26, 0, 0, 6.2832); ctx.fill()
}

function drawRuin(ctx: CanvasRenderingContext2D, sx: number, sy: number, v: number, t: number, art: Art) {
  if (art.ruins) {
    glow(ctx, sx, sy - 10, 54, 'rgba(255,110,30,.5)', 0.3 + 0.07 * Math.sin(t * 3 + v * 9))
    return drawPiece(ctx, art.ruins[Math.floor(v * 977) % art.ruins.length], sx, sy, 1, v * 7 % 1 > 0.5)
  }
  const height = 30 + v * 26
  glow(ctx, sx, sy - 6, 46, 'rgba(255,110,30,.5)', 0.35 + 0.08 * Math.sin(t * 3 + v * 9))
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(sx, sy, 18, 6, 0, 0, 6.2832); ctx.fill()
  ctx.fillStyle = '#3d4350'; ctx.beginPath(); ctx.moveTo(sx - 9, sy); ctx.lineTo(sx - 9, sy - height); ctx.lineTo(sx - 3, sy - height - 6); ctx.lineTo(sx + 1, sy - height + 4); ctx.lineTo(sx + 9, sy - height - 3); ctx.lineTo(sx + 9, sy); ctx.closePath(); ctx.fill()
  ctx.fillStyle = '#2c313c'; ctx.fillRect(sx + 2, sy - height + 4, 7, height)
  ctx.fillStyle = 'rgba(255,170,90,.55)'; ctx.fillRect(sx - 9, sy - 3, 18, 3)
  ctx.fillStyle = 'rgba(220,230,245,.8)'; ctx.fillRect(sx - 9, sy - height - 2, 6, 3)
}

function flame(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, t: number) {
  const layers: [number, string][] = [[1, '#FF5500'], [0.68, '#FF8A2A'], [0.38, '#FFD27A']]
  layers.forEach(([k, color], i) => {
    const s = scale * k, f = 1 + 0.12 * Math.sin(t * 9 + i * 2), sway = 3 * Math.sin(t * 5 + i)
    ctx.fillStyle = color; ctx.beginPath()
    ctx.moveTo(x + sway, y - 46 * s * f); ctx.bezierCurveTo(x + 17 * s, y - 22 * s, x + 13 * s, y - 2, x, y); ctx.bezierCurveTo(x - 13 * s, y - 2, x - 17 * s, y - 22 * s, x + sway, y - 46 * s * f); ctx.fill()
  })
}

function drawAltar(ctx: CanvasRenderingContext2D, item: Item, solved: boolean, t: number, art: Art) {
  const { sx, sy } = toScreen(item.x, item.y)
  const portal = art.portals?.[item.index]
  if (portal) {
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(sx, sy + 2, 34, 12, 0, 0, 6.2832); ctx.fill()
    if (solved) {
      glow(ctx, sx, sy - 24, 120, 'rgba(255,110,30,.65)', 0.5 + 0.1 * Math.sin(t * 4 + item.index))
      drawPiece(ctx, portal.on, sx, sy + 4)
      glow(ctx, sx, sy - 44, 56, 'rgba(255,190,110,.8)', 0.3 + 0.12 * Math.sin(t * 6 + item.index))
    } else {
      drawPiece(ctx, portal.off, sx, sy + 4)
      const pulse = 0.5 + 0.5 * Math.sin(t * 2.2 + item.index)
      glow(ctx, sx, sy - 70, 44, 'rgba(150,185,255,.5)', 0.25 + 0.25 * pulse)
      ctx.fillStyle = `rgba(190,210,255,${0.55 + 0.35 * pulse})`; ctx.font = '700 17px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('✦', sx, sy - 100 - 4 * pulse)
    }
    return
  }
  const hw = 24, hh = 12, tall = 28
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(sx, sy + 4, hw * 1.2, hh, 0, 0, 6.2832); ctx.fill()
  ctx.fillStyle = '#232835'; ctx.beginPath(); ctx.moveTo(sx - hw, sy); ctx.lineTo(sx, sy + hh); ctx.lineTo(sx, sy + hh - tall); ctx.lineTo(sx - hw, sy - tall); ctx.closePath(); ctx.fill()
  ctx.fillStyle = '#2d3342'; ctx.beginPath(); ctx.moveTo(sx + hw, sy); ctx.lineTo(sx, sy + hh); ctx.lineTo(sx, sy + hh - tall); ctx.lineTo(sx + hw, sy - tall); ctx.closePath(); ctx.fill()
  ctx.fillStyle = '#434b5e'; ctx.beginPath(); ctx.moveTo(sx, sy - tall - hh); ctx.lineTo(sx + hw, sy - tall); ctx.lineTo(sx, sy - tall + hh); ctx.lineTo(sx - hw, sy - tall); ctx.closePath(); ctx.fill()
  ctx.strokeStyle = solved ? 'rgba(255,150,60,.9)' : 'rgba(255,85,0,.45)'; ctx.lineWidth = 1.5; ctx.stroke()
  const topY = sy - tall
  if (solved) {
    glow(ctx, sx, topY - 14, 130, 'rgba(255,110,30,.65)', 0.55 + 0.1 * Math.sin(t * 4 + item.index))
    flame(ctx, sx, topY + 2, 0.95, t + item.index)
  } else {
    const pulse = 0.5 + 0.5 * Math.sin(t * 2.2 + item.index)
    glow(ctx, sx, topY - 20, 46, 'rgba(150,185,255,.55)', 0.35 + 0.25 * pulse)
    ctx.fillStyle = `rgba(190,210,255,${0.55 + 0.35 * pulse})`; ctx.font = '700 17px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('✦', sx, topY - 14 - 4 * pulse)
  }
}

// ---- personagem ----
const DIR_COLUMN: Record<Dir, number> = { front: 0, back: 1, left: 2, right: 3 }
const WALK_ROWS = [1, 2, 3, 2]

function drawVector(ctx: CanvasRenderingContext2D, x: number, y: number, hero: Hero, t: number) {
  const swing = hero.moving ? Math.sin(hero.phase * 6.2832) : 0
  const side = hero.dir === 'left' || hero.dir === 'right', sign = hero.dir === 'left' ? -1 : 1, back = hero.dir === 'back'
  ctx.save(); ctx.translate(x, y)
  ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.ellipse(0, 2, 19, 6, 0, 0, 6.2832); ctx.fill()
  // pernas e botas
  for (const leg of [-1, 1]) {
    const dx = side ? leg * swing * 7 : leg * 5, lift = hero.moving ? Math.max(0, leg * swing) * 5 : 0
    ctx.fillStyle = '#1b1c23'; ctx.fillRect(dx - 4, -24 - lift, 8, 22)
    ctx.fillStyle = '#8a4f2c'; ctx.fillRect(dx - 5 + (side ? sign * 2 : 0), -4 - lift, 11, 6)
  }
  // lanterna, do lado da mão
  const lx = side ? sign * 17 : back ? 20 : -21, ly = -26 + (hero.moving ? Math.sin(hero.phase * 6.2832 * 2) * 1.6 : 0)
  glow(ctx, lx, ly - 4, 60, 'rgba(255,120,30,.8)', 0.5 + 0.1 * Math.sin(t * 8))
  ctx.strokeStyle = '#3a2a22'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(lx, ly - 16); ctx.lineTo(lx, ly - 11); ctx.stroke()
  ctx.fillStyle = '#FF8A2A'; ctx.fillRect(lx - 5, ly - 11, 10, 13); ctx.fillStyle = '#FFE0A0'; ctx.fillRect(lx - 3, ly - 9, 6, 9)
  // tronco (suéter vermelho) e cachecol
  const bodyHalf = side ? 11 : 15
  ctx.fillStyle = '#C63A22'; ctx.beginPath(); ctx.roundRect(-bodyHalf, -58, bodyHalf * 2, 38, 8); ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,.7)'; for (let i = -bodyHalf + 3; i < bodyHalf - 2; i += 6) ctx.fillRect(i, -38, 3, 2)
  ctx.fillStyle = '#EFE3C8'; ctx.beginPath(); ctx.roundRect(-bodyHalf + 1, -64, bodyHalf * 2 - 2, 11, 5); ctx.fill()
  const tail = Math.sin(t * 5 + hero.phase * 6) * 2
  ctx.fillRect(side ? -sign * 9 - 4 + tail : 3 + tail, -56, 8, 24)
  // cabeça, cabelo, bigode e gorro
  ctx.fillStyle = '#E0A67A'; ctx.beginPath(); ctx.arc(0, -76, 13, 0, 6.2832); ctx.fill()
  ctx.fillStyle = '#2A1A14'; ctx.beginPath(); ctx.arc(0, -79, 13.5, Math.PI * (back ? 0 : 1.02), Math.PI * (back ? 2 : 1.98)); ctx.fill()
  if (back) { ctx.beginPath(); ctx.arc(0, -78, 13, 0, 6.2832); ctx.fill() }
  else {
    const fx = side ? sign * 4 : 0
    ctx.fillStyle = '#1b1210'; ctx.beginPath(); ctx.ellipse(fx, -71, 8, 2.6, 0, 0, 6.2832); ctx.fill()
    ctx.fillRect(fx - 6 + (side ? sign * 1 : 0), -78, 3, 3); if (!side) ctx.fillRect(fx + 3, -78, 3, 3)
  }
  ctx.fillStyle = '#C63A22'; ctx.beginPath(); ctx.moveTo(-13, -84); ctx.quadraticCurveTo(-4, -108, side ? sign * 17 : 12, -98); ctx.lineTo(13, -84); ctx.closePath(); ctx.fill()
  ctx.fillStyle = '#F4F1EA'; ctx.beginPath(); ctx.roundRect(-14.5, -88, 29, 8, 4); ctx.fill()
  ctx.beginPath(); ctx.arc(side ? sign * 17 : 12, -98, 5, 0, 6.2832); ctx.fill()
  ctx.restore()
}

// Luz viva da lamparina: brilho no vidro, halo suave no ar e uma poça quente de luz no chão, com chama que tremula.
function lanternLight(ctx: CanvasRenderingContext2D, x: number, y: number, groundY: number, time: number) {
  const flicker = 0.88 + 0.08 * Math.sin(time * 9 + Math.sin(time * 3.7) * 2) + 0.04 * Math.sin(time * 23)
  ctx.save(); ctx.globalCompositeOperation = 'lighter'
  const pool = ctx.createRadialGradient(x, groundY, 0, x, groundY, 30)
  pool.addColorStop(0, 'rgba(255,140,50,.5)'); pool.addColorStop(0.55, 'rgba(255,100,20,.18)'); pool.addColorStop(1, 'rgba(255,85,0,0)')
  ctx.translate(0, groundY); ctx.scale(1, 0.42); ctx.translate(0, -groundY)
  ctx.globalAlpha = flicker; ctx.fillStyle = pool; ctx.beginPath(); ctx.arc(x, groundY, 30, 0, 6.2832); ctx.fill()
  ctx.restore()
  ctx.save(); ctx.globalCompositeOperation = 'lighter'
  const halo = ctx.createRadialGradient(x, y, 0, x, y, 22)
  halo.addColorStop(0, 'rgba(255,190,110,.6)'); halo.addColorStop(0.35, 'rgba(255,130,40,.22)'); halo.addColorStop(1, 'rgba(255,85,0,0)')
  ctx.globalAlpha = flicker; ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(x, y, 22, 0, 6.2832); ctx.fill()
  ctx.restore()
}

function drawHero(s: Scene) {
  const { ctx, hero, sprite, time } = s
  const { sx, sy } = toScreen(hero.x, hero.y)
  glow(ctx, sx, sy, 150, 'rgba(255,120,30,.55)', 0.42 + 0.06 * Math.sin(time * 7))
  if (s.art.walk) {
    const { frames, flip } = WALK_FRAMES[hero.dir8]
    const frame = frames[hero.moving ? Math.floor(hero.phase * 4) % frames.length : 0]
    const cw = WALK_CELL.w, ch = WALK_CELL.h, dw = cw * WALK_SCALE, dh = ch * WALK_SCALE
    const sxr = (frame % WALK_CELL.cols) * cw, syr = Math.floor(frame / WALK_CELL.cols) * ch
    const bob = hero.moving ? Math.abs(Math.sin(hero.phase * 6.2832 * 2)) * 1.5 : 0
    ctx.save(); ctx.translate(sx, sy - bob)
    if (flip) ctx.scale(-1, 1)
    ctx.drawImage(s.art.walk, sxr, syr, cw, ch, -dw * WALK_ANCHOR.x, -dh * WALK_ANCHOR.y, dw, dh)
    const lamp = WALK_LANTERN[frame]
    if (lamp) lanternLight(ctx, -dw * WALK_ANCHOR.x + lamp[0] * WALK_SCALE, -dh * WALK_ANCHOR.y + lamp[1] * WALK_SCALE, dh * WALK_ANCHOR.y, time)
    ctx.restore()
    return
  }
  if (!sprite) return drawVector(ctx, sx, sy, hero, time)
  ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.ellipse(sx, sy + 1, 20, 6.5, 0, 0, 6.2832); ctx.fill()
  const row = hero.moving ? WALK_ROWS[Math.floor(hero.phase * 4) % 4] : 0
  const size = 128
  ctx.drawImage(sprite.canvas, DIR_COLUMN[hero.dir] * sprite.cell, row * sprite.cell, sprite.cell, sprite.cell, sx - size / 2, sy - size * 0.89, size, size)
}

// ---- cena completa ----
export function drawScene(s: Scene) {
  const { ctx, w, h, cam, time } = s
  ctx.fillStyle = '#0D0E11'; ctx.fillRect(0, 0, w, h)
  ctx.save(); ctx.translate(w / 2 - cam.sx, h / 2 - cam.sy)
  drawGround(s); drawBridges(s); drawTrail(s)
  const left = cam.sx - w / 2 - 120, right = cam.sx + w / 2 + 120, top = cam.sy - h / 2 - 160, bottom = cam.sy + h / 2 + 140
  const heroDepth = s.hero.x + s.hero.y
  let heroDrawn = false
  for (const item of s.items) {
    if (!heroDrawn && item.depth > heroDepth) { drawHero(s); heroDrawn = true }
    const { sx, sy } = toScreen(item.x, item.y)
    if (sx < left || sx > right || sy < top || sy > bottom) continue
    if (item.kind === 'tree') drawTree(ctx, sx, sy, item.v, s.art)
    else if (item.kind === 'rock') drawRock(ctx, sx, sy, item.v, s.art)
    else if (item.kind === 'ruin') drawRuin(ctx, sx, sy, item.v, time, s.art)
    else drawAltar(ctx, item, !!s.solved[item.index], time, s.art)
  }
  if (!heroDrawn) drawHero(s)
  ctx.restore()
  // neve suave, em coordenadas da tela
  ctx.fillStyle = 'rgba(244,241,234,.8)'
  for (const f of s.snow) {
    f.y += f.v * s.dt; f.x += Math.sin(time * 0.8 + f.drift) * 10 * s.dt
    if (f.y > h + 4) { f.y = -4; f.x = (f.x + 97) % w }
    ctx.globalAlpha = 0.25 + f.r * 0.22; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.2832); ctx.fill()
  }
  ctx.globalAlpha = 1
  const vignette = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75)
  vignette.addColorStop(0, 'rgba(13,14,17,0)'); vignette.addColorStop(1, 'rgba(13,14,17,.82)')
  ctx.fillStyle = vignette; ctx.fillRect(0, 0, w, h)
}

export { ORANGE }
