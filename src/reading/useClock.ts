import { useEffect, useState } from 'react'

// Hora atual, conferida a cada 30s e ao voltar para a tela: o capítulo do dia aparece sem precisar recarregar.
export function useClock(now: () => number) {
  const [time, setTime] = useState(now)
  useEffect(() => {
    const tick = () => setTime(now())
    const timer = window.setInterval(tick, 30000)
    window.addEventListener('focus', tick); document.addEventListener('visibilitychange', tick)
    return () => { window.clearInterval(timer); window.removeEventListener('focus', tick); document.removeEventListener('visibilitychange', tick) }
  }, [now])
  return time
}
