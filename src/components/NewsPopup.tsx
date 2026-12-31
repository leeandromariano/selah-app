import { useCallback, useEffect, useRef, useState } from 'react'
import { proverbsSeason } from '../reading/proverbs'

// Novidades mostradas uma vez para cada pessoa (neste aparelho) ao abrir a página inicial.
// Para anunciar outras novidades no futuro, troque a chave e o texto.
const storageKey = (user: string) => `coram.novidades.2027-01.${user}`
function alreadySeen(user: string) { try { return localStorage.getItem(storageKey(user)) === '1' } catch { return false } }
const inviteOpen = () => !!document.getElementById('notify-invite-title')

export function NewsPopup({ userId, now = Date.now }: { userId: string; now?: () => number }) {
  const [open, setOpen] = useState(() => proverbsSeason(now()) && !alreadySeen(userId))
  // o convite de notificações tem a vez: as novidades esperam ele fechar, para não empilhar duas janelas
  const [waiting, setWaiting] = useState(inviteOpen)
  const primary = useRef<HTMLAnchorElement>(null)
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
    <div className="share-dialog" role="dialog" aria-modal="true" aria-labelledby="news-title">
      <div className="eyebrow">NOVIDADES NO CORAM</div>
      <h2 id="news-title">Tem coisa nova para você</h2>
      <h3>Sabedoria para o Ano Novo</h3>
      <p className="muted">O livro de Provérbios em 31 dias: um capítulo por dia em janeiro, liberado às 7h.</p>
      <h3>CORAM // PHAROS liberado</h3>
      <p className="muted">O jogo de ação da armadura de Efésios 6 agora está aberto para todos.</p>
      <div className="actions">
        <a ref={primary} className="button" href="#plano-de-leitura" onClick={close}>Ver o plano</a>
        <a className="button secondary" href="#bereia/logos" onClick={close}>Jogar agora</a>
        <button type="button" className="text-link" onClick={close}>Fechar</button>
      </div>
    </div>
  </div>
}
