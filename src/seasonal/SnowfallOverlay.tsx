import { useEffect, useRef } from 'react'
import { useReducedMotion, useSnowPaused } from './snowPreference'

type Kind = 'orbe' | 'floco' | 'flocos' | 'ponto'
type Flake = { kind: Kind; x: number; y: number; size: number; speed: number; sway: number; phase: number; angle: number; spin: number; alpha: number }

// quantidade [celular, computador], tamanho, velocidade (px/s) e opacidade de cada camada: do fundo para a frente
const layers: Record<Kind, { count: [number, number]; size: [number, number]; speed: [number, number]; alpha: [number, number]; spin: number }> = {
  orbe: { count: [4, 8], size: [22, 54], speed: [8, 16], alpha: [.07, .15], spin: 0 }, // bokeh ao fundo
  ponto: { count: [22, 48], size: [1.4, 3.6], speed: [16, 34], alpha: [.25, .55], spin: 0 },
  flocos: { count: [3, 6], size: [20, 32], speed: [18, 30], alpha: [.18, .3], spin: .12 }, // cascata de microflocos
  floco: { count: [3, 7], size: [14, 26], speed: [22, 38], alpha: [.3, .48], spin: .35 }, // cristal em primeiro plano
}
const between = ([a, b]: [number, number]) => a + Math.random() * (b - a)

// Neve leve em canvas: não recebe cliques, roda a cerca de 30 quadros por segundo e para com a aba escondida.
export function SnowfallOverlay() {
  const reduced = useReducedMotion()
  const paused = useSnowPaused()
  const off = reduced || paused
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const node = canvas.current
    const context = off ? null : node?.getContext('2d')
    if (!node || !context) return
    const sprites = Object.fromEntries((['orbe', 'floco', 'flocos'] as const).map(kind => { const image = new Image(); image.src = `/natal/v2/${kind}.webp`; return [kind, image] })) as Record<Exclude<Kind, 'ponto'>, HTMLImageElement>
    let width = 0, height = 0, flakes: Flake[] = [], frame = 0, last = 0
    const create = (kind: Kind, anywhere: boolean): Flake => {
      const layer = layers[kind], size = between(layer.size)
      return { kind, x: Math.random() * width, y: anywhere ? Math.random() * height : -size, size, speed: between(layer.speed), sway: 6 + Math.random() * 14,
        phase: Math.random() * Math.PI * 2, angle: Math.random() * Math.PI * 2, spin: (Math.random() - .5) * layer.spin, alpha: between(layer.alpha) }
    }
    const resize = () => {
      const narrow = window.innerWidth < 760
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5)
      const changed = Math.abs(window.innerWidth - width) > 40
      width = window.innerWidth; height = window.innerHeight
      node.width = Math.round(width * ratio); node.height = Math.round(height * ratio)
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
      // a barra do navegador no celular muda só a altura: os flocos continuam onde estão
      if (changed) flakes = (Object.keys(layers) as Kind[]).flatMap(kind => Array.from({ length: layers[kind].count[narrow ? 0 : 1] }, () => create(kind, true)))
    }
    const draw = (time: number) => {
      frame = requestAnimationFrame(draw)
      if (time - last < 32) return
      const step = Math.min((time - last) / 1000, .1); last = time
      const light = document.documentElement.dataset.theme === 'light'
      context.clearRect(0, 0, width, height)
      flakes.forEach((flake, index) => {
        flake.y += flake.speed * step; flake.angle += flake.spin * step
        if (flake.y - flake.size > height) { flakes[index] = create(flake.kind, false); return }
        const x = flake.x + Math.sin(time / 1800 + flake.phase) * flake.sway
        context.globalAlpha = flake.alpha
        if (flake.kind === 'ponto') {
          context.fillStyle = light ? '#8ea3b8' : '#f4f1ea'
          context.beginPath(); context.arc(x, flake.y, flake.size / 2, 0, Math.PI * 2); context.fill()
          return
        }
        const image = sprites[flake.kind]
        if (!image.complete || !image.naturalWidth) return
        context.save(); context.translate(x, flake.y); context.rotate(flake.angle)
        context.drawImage(image, -flake.size / 2, -flake.size / 2, flake.size, flake.size * image.naturalHeight / image.naturalWidth)
        context.restore()
      })
    }
    resize()
    window.addEventListener('resize', resize)
    frame = requestAnimationFrame(draw)
    return () => { cancelAnimationFrame(frame); window.removeEventListener('resize', resize) }
  }, [off])
  if (off) return null
  return <canvas ref={canvas} className="season-snow" aria-hidden="true" data-testid="snowfall" />
}
