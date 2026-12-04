import { BibleReference } from './BibleReference'
import { bereiaGames as games } from '../bereia/games'
import '../bereia-v2.css'

// Artes dos destaques: decorativas, o nome do jogo já está no texto.
const armorArt = <img className="logos-hero-art" src="/assets/bereia/armadura-logos.webp" alt="" width="445" height="460" decoding="async" />
const begodArt = <img className="logos-hero-art" src="/assets/bereia/begod-natal.webp" alt="" width="327" height="460" decoding="async" />

// O CORAM // LOGOS abre só para o OWNER por enquanto; para os demais o destaque vira um aviso "em breve".
export function BereiaHub({ logosOpen = false }: { logosOpen?: boolean }) {
  return <div className="bereia-v2">
    <div className="page-heading bereia-heading"><div className="eyebrow">EXPLORE AS ESCRITURAS</div><h1><em>Bereia Games</em></h1><p>Os cristãos de Bereia examinavam as Escrituras todos os dias para conferir se tudo era verdade. Aqui você faz o mesmo, jogando.</p></div>
    <p className="muted bereia-source">Inspirado em <BibleReference reference="Atos 17:11" />.</p>
    {logosOpen
      ? <a className="logos-hero" href="#bereia/logos"><span className="logos-hero-text"><small>NOVO · AÇÃO TÁTICA</small><strong>CORAM // LOGOS</strong><span>Vista a armadura de Efésios 6 e enfrente as trevas numa arena: ondas, Farol de Luz e quatro habilidades.</span></span><span className="logos-hero-go" aria-hidden="true">Jogar →</span>{armorArt}</a>
      : <div className="logos-hero logos-hero-soon" role="group" aria-label="CORAM // LOGOS, em breve"><span className="logos-hero-text"><small>EM BREVE · AÇÃO TÁTICA</small><strong>CORAM // LOGOS</strong><span>Vista a armadura de Efésios 6 e enfrente as trevas numa arena. Estamos finalizando os últimos detalhes.</span></span><span className="logos-hero-go" aria-hidden="true">Em breve</span>{armorArt}</div>}
    {logosOpen
      ? <a className="logos-hero begod-hero" href="#bereia/begod"><span className="logos-hero-text"><small>NATAL · EM TESTE (SÓ OWNER)</small><strong>Begod: A Jornada da Estrela de Belém</strong><span>Caminhe pelo mapa nevado com a lanterna e decifre cinco enigmas bíblicos do Natal.</span></span><span className="logos-hero-go" aria-hidden="true">Jogar →</span>{begodArt}</a>
      : <div className="logos-hero begod-hero logos-hero-soon" role="group" aria-label="Begod, em breve"><span className="logos-hero-text"><small>NATAL · EM BREVE</small><strong>Begod: A Jornada da Estrela de Belém</strong><span>Caminhe pelo mapa nevado com a lanterna e decifre cinco enigmas bíblicos do Natal. Estamos finalizando os últimos detalhes.</span></span><span className="logos-hero-go" aria-hidden="true">Em breve</span>{begodArt}</div>}
    <div className="bereia-grid" role="group" aria-label="Jogos">{games.map(game => <a key={game.href} className="bereia-card" href={game.href}>
      <span className="bereia-card-text"><strong>{game.title}</strong><span>{game.description}</span></span>
      <span className="bereia-card-art" aria-hidden="true"><img src={`/home/${game.art}.webp`} alt="" width="120" height="120" loading="lazy" /></span>
      <span className="bereia-card-go" aria-hidden="true">→</span>
    </a>)}</div>
  </div>
}
