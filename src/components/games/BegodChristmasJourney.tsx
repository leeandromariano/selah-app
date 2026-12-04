import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { createBegodAudio } from './begod/audio'
import type { BegodAudio } from './begod/audio'
import { buildItems, drawScene, loadSprite, makeSnow } from './begod/render'
import type { Flake, Hero, Sprite } from './begod/render'
import { emptyArt, loadArt } from './begod/sprites'
import type { Art } from './begod/sprites'
import { riddles } from './begod/riddles'
import { SpecialBadge } from '../../journey/SpecialBadge'
import { TILE_H, bridgeFor, buildWorld, canStand, facing, facing8, findPath, nearestAltar, screenToWorldDirection, startPoint, toScreen, toWorld } from './begod/world'
import type { Vec } from './begod/world'
import './begod/begod.css'

// Begod: A Jornada da Estrela de Belém. Mini-game natalino isométrico (2.5D) em Canvas, só local/dev por enquanto.
// Sprite opcional em /public/assets/begod-walk.webp: grade 4×4 quadrada (colunas: frente, costas, esquerda, direita;
// linhas: parado e 3 passos). Sem o arquivo, o boneco é desenhado em vetor no próprio Canvas.
const SPRITE_SRC = '/assets/begod-walk.webp'
const MUTE_KEY = 'coram-begod-muted'
const SPEED = 4.4
const total = riddles.length

type BadgeState = 'saving' | 'saved' | 'offline'
type ModalState = { index: number; wrong: number[]; hint: boolean; done: boolean }
type Game = {
  hero: Hero; path: Vec[]; keys: Set<string>; stick: { x: number; y: number }; cam: { sx: number; sy: number }
  unlocked: boolean[]; solved: boolean[]; near: number; blocked: boolean; startedAt: number; sprite: Sprite | null; art: Art; snow: Flake[]
}
const freshGame = (): Game => {
  const { sx, sy } = toScreen(startPoint.x, startPoint.y)
  return { hero: { x: startPoint.x, y: startPoint.y, dir: 'front', dir8: 'SE', phase: 0, moving: false }, path: [], keys: new Set(), stick: { x: 0, y: 0 }, cam: { sx, sy: sy - 30 },
    unlocked: [false, false, false, false], solved: Array(total).fill(false), near: -1, blocked: false, startedAt: performance.now(), sprite: null, art: emptyArt(), snow: [] }
}
const clock = (seconds: number) => `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`
const readMuted = () => { try { return localStorage.getItem(MUTE_KEY) === '1' } catch { return false } }

const keyVectors: Record<string, [number, number]> = { w: [0, -1], arrowup: [0, -1], s: [0, 1], arrowdown: [0, 1], a: [-1, 0], arrowleft: [-1, 0], d: [1, 0], arrowright: [1, 0] }

export default function BegodChristmasJourney() {
  const world = useMemo(() => buildWorld(), [])
  const items = useMemo(() => buildItems(world), [world])
  const game = useRef<Game>(freshGame())
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const promptRef = useRef<HTMLButtonElement>(null)
  const sizeRef = useRef({ w: 800, h: 520 })
  const audioRef = useRef<BegodAudio | null>(null)
  const [solved, setSolved] = useState<boolean[]>(() => Array<boolean>(total).fill(false))
  const [near, setNear] = useState(-1)
  const [modal, setModal] = useState<ModalState | null>(null)
  const [finish, setFinish] = useState<{ seconds: number } | null>(null)
  const [badge, setBadge] = useState<BadgeState>('saving')
  const [muted, setMuted] = useState(readMuted)
  const [elapsed, setElapsed] = useState(0)
  const [spriteMode, setSpriteMode] = useState<'loading' | 'sprite' | 'vector'>('loading')
  const [note, setNote] = useState('')
  const [helpOn, setHelpOn] = useState(true)
  useEffect(() => { const id = window.setTimeout(() => setHelpOn(false), 12000); return () => window.clearTimeout(id) }, [])
  const knobRef = useRef<HTMLSpanElement>(null)

  useEffect(() => { game.current.blocked = modal !== null || finish !== null }, [modal, finish])

  const interact = useCallback(() => {
    const g = game.current
    if (g.blocked || g.near < 0) return
    g.path = []; g.keys.clear(); g.hero.moving = false
    audioRef.current?.resume()
    setModal({ index: g.near, wrong: [], hint: false, done: false })
  }, [])

  // áudio sintetizado
  useEffect(() => { const audio = createBegodAudio(readMuted()); audioRef.current = audio; return () => { audio.dispose(); audioRef.current = null } }, [])
  // sprite sheet externo (com fallback automático para o boneco vetorial)
  useEffect(() => {
    let alive = true
    void Promise.all([loadSprite(SPRITE_SRC), loadArt()]).then(([sprite, art]) => {
      if (!alive) return
      game.current.sprite = sprite; game.current.art = art
      setSpriteMode(art.walk || sprite ? 'sprite' : 'vector')
    })
    return () => { alive = false }
  }, [])
  // cronômetro do painel
  useEffect(() => {
    if (finish) return
    const id = window.setInterval(() => setElapsed(Math.floor((performance.now() - game.current.startedAt) / 1000)), 1000)
    return () => window.clearInterval(id)
  }, [finish])

  // teclado
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase()
      if (key === 'escape') { setModal(current => (current && !current.done ? null : current)); return }
      if (game.current.blocked || e.ctrlKey || e.metaKey || e.altKey) return
      if (keyVectors[key]) { game.current.keys.add(key); game.current.path = []; audioRef.current?.resume(); e.preventDefault(); return }
      if ((key === 'e' || key === 'enter' || key === ' ') && !(e.target instanceof HTMLButtonElement || e.target instanceof HTMLAnchorElement)) { e.preventDefault(); interact() }
    }
    const up = (e: KeyboardEvent) => { game.current.keys.delete(e.key.toLowerCase()) }
    const clear = () => game.current.keys.clear()
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', clear)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', clear) }
  }, [interact])

  // laço principal: movimento, câmera e desenho
  useEffect(() => {
    const canvas = canvasRef.current, stage = stageRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !stage || !ctx) return
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
    const resize = () => {
      const w = Math.max(280, stage.clientWidth), h = Math.max(320, stage.clientHeight), dpr = Math.min(2, window.devicePixelRatio || 1)
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); sizeRef.current = { w, h }
      game.current.snow = makeSnow(reduced ? 30 : Math.round((w * h) / 9000), w, h)
    }
    resize()
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : undefined
    observer?.observe(stage)
    let raf = 0, last = performance.now()
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now
      const g = game.current, { w, h } = sizeRef.current
      // entrada: teclado + joystick (na tela, cima = y negativo)
      let vx = 0, vy = 0
      g.keys.forEach(key => { vx += keyVectors[key][0]; vy += keyVectors[key][1] })
      if (g.stick.x || g.stick.y) { vx += g.stick.x; vy += g.stick.y }
      let dx = 0, dy = 0
      if (!g.blocked) {
        if (vx || vy) { const d = screenToWorldDirection(vx, vy), power = Math.min(1, Math.hypot(vx, vy)); dx = d.x * SPEED * power * dt; dy = d.y * SPEED * power * dt; g.path = [] }
        else if (g.path.length) {
          const target = g.path[0], gx = target.x - g.hero.x, gy = target.y - g.hero.y, dist = Math.hypot(gx, gy), step = SPEED * dt
          if (dist <= step) { dx = gx; dy = gy; g.path.shift() } else { dx = (gx / dist) * step; dy = (gy / dist) * step }
        }
      }
      const hero = g.hero, startX = hero.x, startY = hero.y
      if (canStand(world, g.unlocked, hero.x + dx, hero.y)) hero.x += dx
      if (canStand(world, g.unlocked, hero.x, hero.y + dy)) hero.y += dy
      const moved = Math.hypot(hero.x - startX, hero.y - startY)
      hero.moving = moved > 0.0005
      if (hero.moving) { hero.dir = facing(hero.x - startX, hero.y - startY, hero.dir); hero.dir8 = facing8(hero.x - startX, hero.y - startY, hero.dir8); hero.phase += moved * 0.5 }
      // câmera suave (lerp)
      const target = toScreen(hero.x, hero.y), k = reduced ? 1 : 1 - Math.exp(-dt * 6)
      g.cam.sx += (target.sx - g.cam.sx) * k; g.cam.sy += (target.sy - 30 - g.cam.sy) * k
      // altar próximo
      const nearby = g.blocked ? -1 : nearestAltar(hero, g.solved)
      if (nearby !== g.near) { g.near = nearby; setNear(nearby) }
      const prompt = promptRef.current
      if (prompt && g.near >= 0) {
        const altar = toScreen(items.find(item => item.kind === 'altar' && item.index === g.near)!.x, items.find(item => item.kind === 'altar' && item.index === g.near)!.y)
        prompt.style.transform = `translate(${Math.round(altar.sx - g.cam.sx + w / 2)}px, ${Math.round(altar.sy - g.cam.sy + h / 2 - 150)}px) translate(-50%, -100%)`
      }
      ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0)
      drawScene({ ctx, w, h, cam: g.cam, time: now / 1000, world, items, unlocked: g.unlocked, solved: g.solved, hero, sprite: g.sprite, art: g.art, snow: g.snow, dt })
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => { cancelAnimationFrame(raf); observer?.disconnect() }
  }, [world, items])

  // toque/clique no chão: caminha até lá (A*)
  const walkTo = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const g = game.current
    audioRef.current?.resume()
    if (g.blocked) return
    const rect = event.currentTarget.getBoundingClientRect(), { w, h } = sizeRef.current
    const point = toWorld(event.clientX - rect.left - w / 2 + g.cam.sx, event.clientY - rect.top - h / 2 + g.cam.sy - TILE_H / 2)
    g.path = findPath(world, g.unlocked, g.hero, point)
  }

  const stickMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
    const rect = event.currentTarget.getBoundingClientRect(), radius = rect.width / 2 - 14
    let dx = event.clientX - (rect.left + rect.width / 2), dy = event.clientY - (rect.top + rect.height / 2)
    const length = Math.hypot(dx, dy)
    if (length > radius) { dx = (dx / length) * radius; dy = (dy / length) * radius }
    const nx = dx / radius, ny = dy / radius
    game.current.stick = Math.hypot(nx, ny) < 0.18 ? { x: 0, y: 0 } : { x: nx, y: ny }
    if (knobRef.current) knobRef.current.style.transform = `translate(${dx}px, ${dy}px)`
  }
  const stickStart = (event: ReactPointerEvent<HTMLDivElement>) => { event.currentTarget.setPointerCapture(event.pointerId); audioRef.current?.resume(); game.current.path = []; stickMove(event) }
  const stickEnd = () => { game.current.stick = { x: 0, y: 0 }; if (knobRef.current) knobRef.current.style.transform = 'translate(0, 0)' }

  const choose = (option: number) => {
    if (!modal || modal.done) return
    const riddle = riddles[modal.index], g = game.current
    if (option === riddle.correct) {
      g.solved[modal.index] = true
      const bridge = bridgeFor(modal.index)
      if (bridge >= 0) g.unlocked[bridge] = true
      audioRef.current?.chime()
      setSolved(g.solved.slice()); setModal({ ...modal, done: true })
    } else {
      audioRef.current?.wrong()
      setModal({ ...modal, wrong: [...modal.wrong, option] })
    }
  }
  // A insígnia fica na conta (Minha Jornada → Minhas Conquistas). Sem login ou sem rede, o jogo segue e avisa.
  const awardBadge = async () => {
    setBadge('saving')
    try {
      const [{ createAchievementsRepository }, { supabase }] = await Promise.all([import('../../journey/achievements'), import('../../lib/supabase')])
      await createAchievementsRepository(supabase).award('begod-estrela-belem')
      setBadge('saved')
    } catch { setBadge('offline') }
  }
  const closeRiddle = () => {
    const g = game.current
    setModal(null)
    if (g.solved.every(Boolean)) { const seconds = Math.round((performance.now() - g.startedAt) / 1000); setElapsed(seconds); setFinish({ seconds }); audioRef.current?.finale(); void awardBadge() }
  }
  const toggleMute = () => { const next = !muted; setMuted(next); audioRef.current?.setMuted(next); try { localStorage.setItem(MUTE_KEY, next ? '1' : '0') } catch { /* sem armazenamento */ } }
  const restart = () => {
    const fresh = freshGame(); fresh.sprite = game.current.sprite; fresh.art = game.current.art; fresh.snow = game.current.snow
    game.current = fresh; setSolved(fresh.solved.slice()); setNear(-1); setModal(null); setFinish(null); setElapsed(0); setNote('')
  }
  const share = async () => {
    const text = `Terminei “Begod: A Jornada da Estrela de Belém” no CORAM em ${clock(finish?.seconds ?? 0)}, com as ${total} relíquias. ✦`
    try {
      if (navigator.share) { await navigator.share({ title: 'Begod · CORAM', text }); setNote('Compartilhado.') }
      else { await navigator.clipboard.writeText(text); setNote('Texto copiado para compartilhar.') }
    } catch { setNote('Não foi possível compartilhar agora.') }
  }

  const riddle = modal ? riddles[modal.index] : null
  const count = solved.filter(Boolean).length
  // Ao abrir o enigma o foco vai para o cartão, nunca para uma resposta: nenhuma opção pode parecer já escolhida.
  const riddleRef = useRef<HTMLDivElement>(null)
  const openIndex = modal?.index, openDone = modal?.done, misses = modal?.wrong.length
  useEffect(() => {
    if (openIndex === undefined) return
    const card = riddleRef.current
    const target = openDone ? card?.querySelector<HTMLElement>('.begod-next') : card
    target?.focus({ preventScroll: true })
  }, [openIndex, openDone, misses])

  return <section className="begod" aria-label="Begod: A Jornada da Estrela de Belém">
    <div className="begod-stage" ref={stageRef} data-sprite={spriteMode}>
      <canvas ref={canvasRef} className="begod-canvas" onPointerDown={walkTo} role="img" aria-label="Mapa nevado em perspectiva isométrica com cinco portais de enigma e o Begod caminhando com a lanterna" />
      <div className="begod-hud">
        <div className="begod-pill">
          <a className="begod-back" href="#bereia" aria-label="Voltar à Bereia">←</a>
          <strong className="begod-title">Begod: A Jornada • {count}/{total}</strong>
          <span className="begod-time" aria-label="Tempo de jornada">{clock(elapsed)}</span>
        </div>
        <div className="begod-relicpanel">
          <span>Relíquias Proféticas</span>
          <ol className="begod-relics" aria-label={`Relíquias: ${count} de ${total}`}>
            {riddles.map((r, i) => <li key={r.id} className={solved[i] ? 'on' : undefined} title={solved[i] ? r.relic : 'Relíquia ainda escondida'}><span aria-hidden="true">{solved[i] ? '✦' : '·'}</span><span className="begod-sr">{solved[i] ? r.relic : 'Relíquia escondida'}</span></li>)}
          </ol>
        </div>
      </div>
      <button type="button" className="begod-audio" onClick={toggleMute} aria-pressed={muted} aria-label={muted ? 'Ligar o som' : 'Silenciar o som'}><span aria-hidden="true">{muted ? '🔇' : '🔊'}</span><small>{muted ? 'Áudio mudo' : 'Áudio ligado'}</small></button>
      {near >= 0 && !modal && <button type="button" ref={promptRef} className="begod-prompt" onClick={interact}>Decifrar Enigma <kbd>E</kbd><span> / Tocar</span></button>}
      <p className={`begod-help${helpOn ? '' : ' gone'}`}>WASD ou setas para andar · clique no chão para caminhar · <kbd>E</kbd> decifra o enigma</p>
      <div className="begod-stick" onPointerDown={stickStart} onPointerMove={stickMove} onPointerUp={stickEnd} onPointerCancel={stickEnd} aria-hidden="true"><span ref={knobRef} /></div>

      {riddle && modal && <div className="begod-modal" role="dialog" aria-modal="true" aria-labelledby="begod-riddle-title">
        <div className="begod-card" ref={riddleRef} tabIndex={-1}>
          <div className="begod-eyebrow">{riddle.portal.toUpperCase()} · {modal.index + 1} DE {total}</div>
          <h2 id="begod-riddle-title">{modal.done ? 'A chama acendeu' : 'Decifre o enigma'}</h2>
          <p className="begod-riddle">{modal.done ? riddle.reveal : riddle.riddle}</p>
          {!modal.done && <>
            <div className="begod-options" role="group" aria-label="Respostas">
              {riddle.options.map((option, i) => <button key={option} type="button" className="begod-option" disabled={modal.wrong.includes(i)} onClick={() => choose(i)}>{option}</button>)}
            </div>
            {modal.wrong.length > 0 && <p className="begod-wrong" role="status">A chama não responde a essa palavra. Respire, leia a dica e tente de novo.</p>}
            <button type="button" className="begod-link" aria-expanded={modal.hint} onClick={() => setModal({ ...modal, hint: !modal.hint })}>{modal.hint ? 'Esconder dica bíblica' : 'Dica bíblica'}</button>
            {modal.hint && <p className="begod-hint"><b>{riddle.reference}</b> · {riddle.hint}</p>}
          </>}
          {modal.done && <>
            <p className="begod-reward">✦ Relíquia conquistada: <b>{riddle.relic}</b> <small>({riddle.reference})</small></p>
            <button type="button" className="begod-next" onClick={closeRiddle}>{count === total ? 'Concluir a jornada' : 'Seguir jornada →'}</button>
          </>}
          {!modal.done && <button type="button" className="begod-link begod-close" onClick={() => setModal(null)}>Voltar ao caminho</button>}
        </div>
      </div>}

      {finish && <div className="begod-modal" role="dialog" aria-modal="true" aria-labelledby="begod-final-title">
        <div className="begod-card begod-final">
          <div className="begod-eyebrow">JORNADA CONCLUÍDA · NATAL 2026</div>
          <h2 id="begod-final-title">A estrela chegou a Belém</h2>
          <div className="begod-stats"><div><strong>{clock(finish.seconds)}</strong><span>tempo de jornada</span></div><div><strong>{total}/{total}</strong><span>relíquias</span></div></div>
          <ul className="begod-relic-list">{riddles.map(r => <li key={r.id}>✦ {r.relic}</li>)}</ul>
          <div className="begod-badge"><SpecialBadge badge="begod-estrela-belem" size={112} earned={badge !== 'offline'} /><div><strong>Insígnia Guardião da Estrela</strong><span role="status">{badge === 'saving' ? 'Guardando na sua conta…' : badge === 'saved' ? 'Conquista guardada em Minha Jornada.' : 'Não consegui guardar agora. Sua jornada continua aqui: tente de novo em instantes.'}</span>{badge === 'offline' && <button type="button" className="begod-link" onClick={() => void awardBadge()}>Tentar guardar de novo</button>}</div></div>
          <div className="begod-actions"><button type="button" className="begod-next" onClick={() => void share()}>Compartilhar</button><button type="button" className="begod-link" onClick={restart}>Jogar de novo</button><a className="begod-link" href="#bereia">Voltar à Bereia</a></div>
          <p className="begod-note" role="status">{note}</p>
        </div>
      </div>}
    </div>
    <p className="begod-sr" role="status" aria-live="polite">{count} de {total} relíquias conquistadas.</p>
  </section>
}
