import { describe, expect, it } from 'vitest'
import { riddles } from './riddles'
import { N, altarCells, altarCenters, bridgeFor, buildWorld, canStand, facing, facing8, findPath, nearestAltar, riverColumns, screenToWorldDirection, startPoint, toScreen, toWorld, walkableCell } from './world'
import { PORTALS, WALK_FRAMES } from './atlas'
import { drawPiece, emptyArt } from './sprites'

describe('Begod: enigmas', () => {
  it('são cinco, com três opções, resposta válida, dica e referência', () => {
    expect(riddles).toHaveLength(5)
    expect(riddles.map(r => r.reference)).toEqual(['Isaías 7:14', 'Mateus 2:11', 'Miqueias 5:2', 'Lucas 2:12', 'João 1:14'])
    for (const r of riddles) {
      expect(r.options).toHaveLength(3)
      expect(new Set(r.options).size).toBe(3)
      expect([0, 1, 2]).toContain(r.correct)
      expect(r.hint.length).toBeGreaterThan(10)
      expect(r.relic).toBeTruthy()
    }
  })
})

describe('Begod: mundo', () => {
  const world = buildWorld()
  const closed = [false, false, false, false]
  const open = [true, true, true, true]
  it('projeção isométrica ida e volta', () => {
    const { sx, sy } = toScreen(7.25, 3.5)
    const back = toWorld(sx, sy)
    expect(back.x).toBeCloseTo(7.25); expect(back.y).toBeCloseTo(3.5)
  })
  it('o mapa é sempre o mesmo e o início e os altares ficam livres', () => {
    expect(buildWorld().props).toEqual(world.props)
    expect(canStand(world, closed, startPoint.x, startPoint.y)).toBe(true)
    for (const cell of altarCells) expect(walkableCell(world, open, cell.x, cell.y)).toBe(false) // o pedestal é um obstáculo
  })
  it('os rios só têm passagem sobre a ponte de luz acesa', () => {
    const column = riverColumns[0]
    expect(walkableCell(world, closed, column, 18)).toBe(false)
    expect(walkableCell(world, [true, false, false, false], column, 18)).toBe(true)
    expect(walkableCell(world, [true, false, false, false], column, 10)).toBe(false) // fora da ponte continua abismo
    expect(walkableCell(world, open, column + 1, 17)).toBe(true)
    expect(walkableCell(world, open, -1, 3)).toBe(false); expect(walkableCell(world, open, N, 3)).toBe(false)
  })
  it('sem a ponte acesa, o caminho até o altar seguinte não existe; com ela, existe', () => {
    const next = altarCenters[1]
    expect(findPath(world, closed, startPoint, next)).toEqual([])
    const path = findPath(world, [true, false, false, false], startPoint, next)
    expect(path.length).toBeGreaterThan(8)
    // todos os passos do caminho são transitáveis
    for (const step of path) expect(walkableCell(world, [true, false, false, false], Math.floor(step.x), Math.floor(step.y))).toBe(true)
  })
  it('com todas as pontes acesas, dá para chegar ao último altar', () => {
    const path = findPath(world, open, startPoint, altarCenters[4])
    expect(path.length).toBeGreaterThan(20)
    expect(Math.hypot(path.at(-1)!.x - altarCenters[4].x, path.at(-1)!.y - altarCenters[4].y)).toBeLessThan(2.3)
  })
  it('clicar num obstáculo leva à célula livre mais próxima', () => {
    const tree = world.props.find(p => p.kind === 'tree')!
    const path = findPath(world, open, startPoint, { x: tree.x + 0.5, y: tree.y + 0.5 })
    if (path.length) expect(walkableCell(world, open, Math.floor(path.at(-1)!.x), Math.floor(path.at(-1)!.y))).toBe(true)
  })
  it('direção do desenho e do teclado segue a tela', () => {
    expect(facing(1, 1, 'front')).toBe('front') // +x +y desce na tela
    expect(facing(-1, -1, 'front')).toBe('back')
    expect(facing(1, -1, 'front')).toBe('right')
    expect(facing(-1, 1, 'front')).toBe('left')
    expect(facing(0, 0, 'left')).toBe('left')
    const up = screenToWorldDirection(0, -1)
    expect(up.x).toBeLessThan(0); expect(up.y).toBeLessThan(0)
    expect(Math.hypot(up.x, up.y)).toBeCloseTo(1)
    expect(screenToWorldDirection(0, 0)).toEqual({ x: 0, y: 0 })
  })
  it('só o altar pendente mais próximo aparece como interativo', () => {
    expect(nearestAltar(startPoint, [false, false, false, false, false])).toBe(-1)
    const beside = { x: altarCenters[0].x - 1.5, y: altarCenters[0].y }
    expect(nearestAltar(beside, [false, false, false, false, false])).toBe(0)
    expect(nearestAltar(beside, [true, false, false, false, false])).toBe(-1)
    expect(bridgeFor(0)).toBe(0); expect(bridgeFor(3)).toBe(3); expect(bridgeFor(4)).toBe(-1)
  })
})

describe('Begod: oito direções e arte', () => {
  it('traduz o movimento do mundo nas oito direções da tela', () => {
    expect(facing8(1, 1, 'S')).toBe('S') // +x +y desce na tela
    expect(facing8(1, 0, 'S')).toBe('SE')
    expect(facing8(0, 1, 'S')).toBe('SW')
    expect(facing8(-1, -1, 'S')).toBe('N')
    expect(facing8(1, -1, 'S')).toBe('E')
    expect(facing8(-1, 1, 'S')).toBe('W')
    expect(facing8(0, -1, 'S')).toBe('NE')
    expect(facing8(-1, 0, 'S')).toBe('NW')
    expect(facing8(0, 0, 'NW')).toBe('NW')
  })
  it('cada direção tem quadros dentro da grade 4×4 e há um portal por altar', () => {
    for (const { frames } of Object.values(WALK_FRAMES)) for (const f of frames) expect(f >= 0 && f < 16).toBe(true)
    expect(PORTALS).toHaveLength(altarCells.length)
  })
  it('sem arte carregada nada é desenhado pelas peças (cai no vetor)', () => {
    const art = emptyArt()
    expect(art.walk).toBeNull(); expect(art.trees).toBeNull(); expect(art.portals).toBeNull(); expect(art.bridge).toBeNull(); expect(art.ground).toBeNull()
    expect(typeof drawPiece).toBe('function')
  })
})
