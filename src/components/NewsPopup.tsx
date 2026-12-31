import { useCallback, useEffect, useRef, useState } from 'react'
import { proverbsSeason } from '../reading/proverbs'
import '../news.css'

// Novidades mostradas uma vez para cada pessoa (neste aparelho) ao abrir a página inicial.
// Para anunciar outras novidades no futuro, troque a chave e o texto.
const storageKey = (user: string) => `coram.novidades.2027-01-v2.${user}`
function alreadySeen(user: string) { try { return localStorage.getItem(storageKey(user)) === '1' } catch { return false } }
const inviteOpen = () => !!document.getElementById('notify-invite-title')

export function NewsPopup({ userId, now = Date.now }: { userId: string; now?: () => number }) {
  const [open, setOpen] = useState(() => proverbsSeason(now()) && !alreadySeen(userId))
  // o convite de notificações tem a vez: as novidades esperam ele fechar, para não empilhar duas janelas
  const [waiting, setWaiting] = useState(inviteOpen)
  const primary = useRef<HTMLButtonElement>(null)
  const close = useCallback(() => setOpen(false), [])
  useEffect(() => {
    if (!open) return
    const observer = new MutationObserver(() => setWaiting(inviteOpen()))
    observer.observe(document.body, { childList: true, subtree: true })
    return () => observer.disconnect()
  }, [open])
  const visible = open && !waiting
  useEffect(() => {
    if (!visible) return
    try { localStorage.setItem(storageKey(userId), '1') } catch { /* sem armazenamento, o aviso volta na próxima visita */ }
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    primary.current?.focus()
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') close() }
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('keydown', onKey); previous?.focus?.() }
  }, [visible, userId, close])
  if (!visible) return null
  return <div className="share-dialog-backdrop" onClick={event => { if (event.target === event.currentTarget) close() }}>
    <div className="news-dialog" role="dialog" aria-modal="true" aria-labelledby="news-title">
      <button ref={primary} type="button" className="news-close" aria-label="Fechar" onClick={close}>✕</button>
      <h2 id="news-title">Novidades <em>no Coram</em></h2>
      <a className="news-card plan" href="#plano-de-leitura" onClick={close}>
        <img src="/home/palavra.webp" alt="" width="104" height="104" />
        <span><small>PLANO DE LEITURA</small><strong>Sabedoria para o Ano Novo</strong><span>Provérbios em 31 dias, um capítulo por dia às 7h.</span></span>
        <i aria-hidden="true">→</i>
      </a>
      <a className="news-card game" href="#bereia/logos" onClick={close}>
        <img src="/assets/bereia/armadura-logos.webp" alt="" width="104" height="108" />
        <span><small>JOGO LIBERADO</small><strong>CORAM // PHAROS</strong><span>Vista a armadura de Efésios 6 e enfrente as trevas.</span></span>
        <i aria-hidden="true">→</i>
      </a>
    </div>
  </div>
}
