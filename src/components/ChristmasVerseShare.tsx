import { useState } from 'react'
import { bibleProvider } from '../bible/provider'
import type { BibleProvider } from '../bible/provider'
import { reportBibleView } from '../bible/fums'
import { displayAttribution } from '../bible/attribution'
import { bibleAvailable } from '../bible/availability'
import { christmasVerses } from '../reading/christmas'
import { planTranslation } from '../reading/plans'
import { DevotionalShareCard } from './DevotionalShareCard'

type Loaded = { text: string; reference: string; credit: string }

// Versículo destaque do capítulo. O texto não fica guardado no app: é buscado na API da Bíblia quando o leitor pede,
// com o registro de uso e o crédito da tradução, como no leitor da Bíblia.
export function ChristmasVerseShare({ day, source = bibleProvider }: { day: number; source?: BibleProvider }) {
  const { theme, verse } = christmasVerses[day - 1]
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  if (!bibleAvailable || !source.chapterDetails) return null

  async function load() {
    setBusy(true); setError('')
    try {
      const translation = planTranslation()
      const chapter = await source.chapterDetails!({ translation, book: 'lucas', chapter: day })
      // algumas traduções agrupam versículos (ex.: 9–10)
      const found = chapter.verses.find(item => verse >= item.number && verse <= (item.endNumber ?? item.number))
      if (!found) throw Error('Versículo ausente')
      await reportBibleView(chapter.fumsToken)
      const range = found.endNumber && found.endNumber !== found.number ? `${found.number}-${found.endNumber}` : `${found.number}`
      setLoaded({ text: found.text.replace(/\s+/g, ' ').trim(), reference: `Lucas ${day}:${range}`, credit: `${translation.toUpperCase()} · ${displayAttribution(chapter.copyright).replace(/\s+/g, ' ').trim()}` })
    } catch { setError('Não foi possível carregar o versículo agora. Tente novamente.') }
    finally { setBusy(false) }
  }

  if (!loaded) return <div className="xmas-verse">
    <button type="button" className="button secondary" disabled={busy} onClick={() => void load()}>{busy ? 'Carregando versículo…' : 'Compartilhar o versículo destaque'}</button>
    {error && <p role="alert" className="info">{error}</p>}
  </div>

  const link = `${location.origin}/#plano-de-leitura`
  return <div className="xmas-verse">
    <figure><blockquote>{loaded.text}</blockquote><figcaption>{loaded.reference}<small>{loaded.credit}</small></figcaption></figure>
    <DevotionalShareCard id={`natal-${day}`} title={theme} phrase={loaded.text} reference={loaded.reference} link={link}
      label="VERSÍCULO DESTAQUE" credit={loaded.credit} maxLines={12} fileBase={`coram-natal-lucas-${day}`}
      shareText={`${loaded.reference} · Especial de Natal no Coram: ${link}`} />
  </div>
}
