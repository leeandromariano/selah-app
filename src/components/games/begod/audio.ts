// Áudio sintetizado do Begod (Web Audio API), sem nenhum arquivo. Só começa depois de um gesto da pessoa e pode ser silenciado.
export type BegodAudio = { resume: () => void; setMuted: (muted: boolean) => void; chime: () => void; wrong: () => void; finale: () => void; dispose: () => void }

type Ctx = AudioContext
const AudioCtor = (): (new () => Ctx) | undefined => {
  if (typeof window === 'undefined') return undefined
  return window.AudioContext ?? (window as unknown as { webkitAudioContext?: new () => Ctx }).webkitAudioContext
}

export function createBegodAudio(initialMuted: boolean): BegodAudio {
  let ctx: Ctx | undefined, master: GainNode | undefined, muted = initialMuted, pad: OscillatorNode[] = []
  const ensure = () => {
    if (ctx) return ctx
    const Ctor = AudioCtor()
    if (!Ctor) return undefined
    try {
      ctx = new Ctor()
      master = ctx.createGain()
      master.gain.value = muted ? 0 : 0.7
      master.connect(ctx.destination)
      // pad de inverno: duas notas graves bem suaves, com leve tremor
      const padGain = ctx.createGain(); padGain.gain.value = 0.035; padGain.connect(master)
      const lfo = ctx.createOscillator(), lfoGain = ctx.createGain()
      lfo.frequency.value = 0.12; lfoGain.gain.value = 0.015; lfo.connect(lfoGain); lfoGain.connect(padGain.gain); lfo.start()
      pad = [110, 164.81, 220.5].map(freq => { const osc = ctx!.createOscillator(); osc.type = 'sine'; osc.frequency.value = freq; osc.connect(padGain); osc.start(); return osc })
      pad.push(lfo)
    } catch { ctx = undefined }
    return ctx
  }
  const tone = (freq: number, start: number, length: number, type: OscillatorType, volume: number) => {
    const c = ctx, out = master
    if (!c || !out) return
    const osc = c.createOscillator(), gain = c.createGain()
    osc.type = type; osc.frequency.value = freq
    gain.gain.setValueAtTime(0.0001, c.currentTime + start)
    gain.gain.exponentialRampToValueAtTime(volume, c.currentTime + start + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + start + length)
    osc.connect(gain); gain.connect(out); osc.start(c.currentTime + start); osc.stop(c.currentTime + start + length + 0.05)
  }
  return {
    resume() { const c = ensure(); if (c && c.state === 'suspended') void c.resume().catch(() => undefined) },
    setMuted(value) { muted = value; if (master && ctx) master.gain.setTargetAtTime(value ? 0 : 0.7, ctx.currentTime, 0.05) },
    chime() { [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => tone(freq, i * 0.11, 0.9, 'triangle', 0.16)) },
    wrong() { tone(160, 0, 0.35, 'square', 0.05); tone(120, 0.12, 0.4, 'square', 0.04) },
    finale() { [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach((freq, i) => tone(freq, i * 0.16, 1.4, 'triangle', 0.14)) },
    dispose() { pad.forEach(osc => { try { osc.stop() } catch { /* já parado */ } }); void ctx?.close().catch(() => undefined); ctx = undefined; master = undefined; pad = [] },
  }
}
