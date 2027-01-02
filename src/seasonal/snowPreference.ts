import { useEffect, useState, useSyncExternalStore } from 'react'

// Preferência deste aparelho: a neve começa ligada; quem pausar continua com ela pausada nas próximas visitas.
const KEY = 'coram.neve-pausada'
const listeners = new Set<() => void>()
// usado quando o navegador não deixa gravar: a escolha vale até fechar a aba
let fallback = false
function read() {
  try { return localStorage.getItem(KEY) === '1' } catch { return fallback }
}
export function setSnowPaused(paused: boolean) {
  fallback = paused
  try { if (paused) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY) } catch { /* sem armazenamento */ }
  listeners.forEach(listener => listener())
}
function subscribe(listener: () => void) {
  listeners.add(listener); window.addEventListener('storage', listener)
  return () => { listeners.delete(listener); window.removeEventListener('storage', listener) }
}
export const useSnowPaused = () => useSyncExternalStore(subscribe, read)

export function useReducedMotion() {
  const query = () => typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null
  const [reduced, setReduced] = useState(() => query()?.matches ?? false)
  useEffect(() => {
    const media = query()
    const change = () => setReduced(media!.matches)
    media?.addEventListener?.('change', change)
    return () => media?.removeEventListener?.('change', change)
  }, [])
  return reduced
}
