import type { Game, HillView, Tool } from '../app/contract.ts'
import { onSettings, set, settings } from '../app/settings.ts'
import { EXHIBITS, GUIDE } from '../content/index.ts'
import type { GameState, Side } from '../core/types.ts'
import { Guide } from './guide.ts'
import { art } from './art.ts'
import { building, doom } from './info.ts'
import type { Place } from './tip.ts'

// Обучение: тексты и порядок лежат в src/content/tutorial.ts. Здесь сказано, когда повод наступил и у какого предмета стоять.
/** С каким лицом смотритель это говорит. */
const MOOD: Record<string, string> = { pick: 'smile', star: 'glad', legend: 'glad', museum: 'glad', gifts: 'glad', finale: 'smile', doom: 'calm' }
/** Эти подсказки говорят о поясе и кошельке: над ними стоят лотки, закрывать их нельзя. */
const ON_BELT = new Set(['labor', 'dig', 'hire'])
/** Урок встаёт сбоку, чтобы не закрыть соседей предмета: кнопки под табличкой, керн под кнопкой слоёв. */
const SIDE: Record<string, 'left' | 'right'> = { goal: 'left', layers: 'right' }
const ON_HILL = new Set(['place', 'beside', 'above', 'star'])
/** Урок укрепления говорит о том, что грозит именно этому зданию. В последней эпохе потомков уже не будет, зато каждая уцелевшая руина ещё раз принесёт славу. */
const FORTIFY = {
  star: 'Катастрофа отнимет у этого здания [[звезда|звезду]]. Укрепи его, и потомкам достанется сильная руина.',
  last: 'Катастрофа погубит это здание. Укрепи его, и в финале руина ещё раз принесёт славу.',
}
interface Cue { on: (s: GameState) => boolean; at: (s: GameState) => Place | null }

export function createTutor(o: { game: Game; hill: HillView; root: HTMLElement; covered: () => boolean; arrange: () => void }) {
  const { game, hill, root } = o
  const guide = new Guide([...game.profile.guide], (seen) => game.saveGuide(seen))
  guide.onQuiet = () => set({ hints: false })

  const box = (selector: string): Place | null => {
    const r = root.querySelector(selector)?.getBoundingClientRect()
    return r && r.width > 0 ? { x: r.x, y: r.y, w: r.width, h: r.height } : null
  }
  const plot = (i: number | undefined) => (i === undefined || i < 0 ? null : hill.place({ at: 'plot', plot: i }))
  const left = (s: GameState) => game.core.rule(s, 'generations') - s.generation
  const free = (s: GameState) => s.plots.flatMap((p, i) => (p.building ? [] : [i]))
  const near = (s: GameState, i: number) => [i - 1, i + 1, i - s.width, i + s.width].filter((j) => s.plots[j] && (Math.abs(i - j) > 1 || Math.floor(i / s.width) === Math.floor(j / s.width)))
  /** Свободный участок поближе к середине холма. */
  const middle = (s: GameState) => { const c = (s.width - 1) / 2, r = (s.height - 1) / 2; return free(s).sort((a, b) => Math.hypot((a % s.width) - c, Math.floor(a / s.width) - r) - Math.hypot((b % s.width) - c, Math.floor(b / s.width) - r))[0] }
  /** Участок, где руины помогут зданию из руки сильнее всего. Подсказка спрашивает место каждый кадр, поэтому ответ помним. */
  let memo: { s: GameState; tray: number; plot: number | undefined } | null = null
  const helped = (s: GameState) => {
    const hand = game.hand
    if (hand?.kind !== 'tray') return undefined
    if (memo?.s === s && memo.tray === hand.tray) return memo.plot
    const plot = free(s).filter((i) => s.plots[i]!.ruins.length).map((i) => ({ i, f: game.core.forecast(s, { type: 'build', tray: hand.tray, plot: i }) })).filter((x) => x.f.parts.some((p) => p.from.at === 'ruin')).sort((a, b) => b.f.after - a.f.after)[0]?.i
    memo = { s, tray: hand.tray, plot }
    return plot
  }
  const holds = (tool: Tool) => game.hand?.kind === 'tool' && game.hand.tool === tool
  /** Лоток с таким же зданием, какое уже стоит в городе без звезды. */
  const twin = (s: GameState) => s.trays.findIndex((t) => s.plots.some((p) => p.building?.id === t.id && !p.building.star))
  /** Участок с таким же зданием, как в руке. */
  const same = (s: GameState) => { const h = game.hand, id = h?.kind === 'tray' ? s.trays[h.tray]?.id : undefined; return id ? s.plots.findIndex((p) => p.building?.id === id && !p.building.star) : -1 }
  /** Здание, которому грозит катастрофа и которое ещё можно укрепить: сначала то, что погибнет, потом то, что потеряет звезду. Судьбу считаем так же, как ядро. */
  const risks = new WeakMap<GameState, { plot: number; dies: boolean } | null>()
  const doomed = (s: GameState) => { if (!risks.has(s)) risks.set(s, atRisk(s) ?? null); return risks.get(s) }
  const danger = (s: GameState) => (s.epoch === s.epochs ? FORTIFY.last : doomed(s)?.dies ? undefined : FORTIFY.star)
  const atRisk = (s: GameState): { plot: number; dies: boolean } | undefined => {
    const d = doom(s.doom.id), glory = new Map(game.city.map((b) => [b.plot, b.glory])), last = (s.height - 1) * s.width
    const bare = (i: number) => d.twist === 'loot' && ([['back', i < s.width], ['front', i >= last], ['left', i % s.width === 0], ['right', i % s.width === s.width - 1]] as const).some(([side, on]) => on && !s.walls.includes(side))
    return s.plots.flatMap((p, plot) => p.building && (bare(plot) || d.stars[building(p.building.id).material] === -1) && !game.core.check(s, { type: 'fortify', plot }) ? [{ plot, dies: !p.building.star && !p.building.capsule }] : [])
      .sort((a, b) => Number(b.dies) - Number(a.dies) || (glory.get(b.plot) ?? 0) - (glory.get(a.plot) ?? 0))[0]
  }
  const raidSide = (s: GameState): Side | undefined => s.raids.find((r) => r.generation >= s.generation)?.sides.find((x) => !s.walls.includes(x))
  const shop = (s: GameState) => s.config.features.includes('shop')

  const cues: Record<string, Cue> = {
    pick: { on: (s) => s.epoch === 1 && s.stats.built === 0 && game.hand === null, at: () => box('.trays .tray:nth-child(2)') },
    place: { on: (s) => s.epoch === 1 && s.stats.built === 0 && game.hand?.kind === 'tray', at: (s) => plot(middle(s)) },
    end: { on: (s) => s.epoch === 1 && s.generation === 1 && s.built, at: () => box('.wheel') },
    beside: { on: (s) => s.epoch === 1 && s.generation >= 2 && !s.built && s.plots.some((p) => p.building), at: (s) => { const home = s.plots.findIndex((p) => p.building); return plot(near(s, home).find((i) => !s.plots[i]!.building)) } },
    goal: { on: (s) => s.epoch === 1 && s.generation >= 3, at: () => box('.plaque') },
    labor: { on: (s) => (s.epoch > 1 || s.generation >= 4) && s.labor > 0, at: () => box('.belt-pockets') },
    star: { on: (s) => !s.built && twin(s) >= 0, at: (s) => plot(same(s)) ?? box(`[data-tray="${twin(s)}"]`) },
    doom: { on: (s) => s.epoch === 1 && left(s) === 1 && s.doom.id === 'eruption', at: () => box('.doom') },
    layers: { on: (s) => s.epoch === 2 && !game.layersOpen, at: () => box('.core-open') },
    core: { on: (s) => s.epoch === 2 && !game.layersOpen && s.plots.some((p) => p.ruins.length), at: () => box('.core-tube') },
    above: { on: (s) => s.epoch === 2 && helped(s) !== undefined, at: (s) => plot(helped(s)) },
    dig: { on: (s) => s.epoch === 2 && s.generation >= 3 && s.labor > 0 && s.plots.some((p) => !p.building && p.ruins.length), at: (s) => (holds('dig') ? plot(s.plots.findIndex((p) => !p.building && p.ruins.length)) : box('[data-deed="dig"]')) },
    // Перед финалом потеря звезды славы не отнимает: говорим только о зданиях, которые погибнут.
    fortify: { on: (s) => s.epoch > 1 && left(s) <= 1 && !!doomed(s) && (s.epoch < s.epochs || doomed(s)!.dies), at: (s) => plot(doomed(s)?.plot) },
    legend: { on: (s) => Object.values(s.legends).some((l) => l.length), at: (s) => plot(Number(Object.entries(s.legends).find(([, l]) => l.length)?.[0] ?? -1)) },
    wall: { on: (s) => s.epoch === 3 && s.labor > 0 && !!raidSide(s), at: (s) => hill.place({ at: 'side', side: raidSide(s)! }) ?? box('[data-deed="wall"]') },
    finale: { on: (s) => s.epoch === s.epochs && s.epoch > 1 && left(s) === 1, at: () => box('.doom') },
    gifts: { on: (s) => s.trays.some((t) => t.gift), at: () => box('.tray-gift') },
    hire: { on: (s) => shop(s) && s.labor === 0 && s.coins >= game.core.hirePrice(s), at: () => box('.hire') },
  }
  /** Подсказки на экранах: предмет сам говорит, что экран открыт. */
  const screens: Record<string, { on: () => boolean; at: () => Place | null }> = {
    museum: { on: () => !!root.querySelector('.stage.museum') && EXHIBITS.some((x) => game.canBuyExhibit(x.id) === 'yes'), at: () => box('.exhibit.yes') },
    shop: { on: () => !!root.querySelector('.shelf'), at: () => box('.shelf .niche') },
    omens: { on: () => !!root.querySelector('button.omen'), at: () => box('button.omen') },
  }
  const hidden = () => !!root.querySelector('.pause, .stage.catalog, .screen.peek')
  const due = (id: string): boolean => {
    if (screens[id]) return !hidden() && screens[id].on()
    const s = game.state
    return !!s && s.phase === 'build' && !s.choice && !game.playing && !o.covered() && !!cues[id]?.on(s)
  }
  const where = (id: string): Place | null => screens[id] ? (hidden() ? null : screens[id].at()) : game.state && !o.covered() ? cues[id]!.at(game.state) : null

  /** Что подсказка не должна закрыть: лотки над поясом или прогноз над участком, пока здание в руке. */
  const above = (id: string): Place | null => {
    if (ON_BELT.has(id)) return game.hand ? null : box('.tray.twin .tray-up') ?? box('.trays .tray')
    const p = ON_HILL.has(id) && game.hand ? where(id) : null
    return p && { ...p, y: p.y - innerHeight * 0.105 }
  }

  function look() {
    choose()
    // Предметы стола выезжают вместе со своим уроком.
    o.arrange()
  }
  function choose() {
    guide.enabled = settings.hints
    // Подсказка стоит у здания, а инструмент лежит в кармане: карман светится.
    queueMicrotask(() => root.querySelector('[data-deed="fortify"]')?.classList.toggle('wanted', guide.active === 'fortify' && !holds('fortify')))
    if (guide.active) { if (!settings.hints || !due(guide.active)) guide.drop(); else return }
    if (!settings.hints) return
    const step = GUIDE.find((g) => !guide.has(g.id) && due(g.id))
    if (step) guide.add({ id: step.id, text: step.id === 'fortify' ? danger(game.state!) ?? step.text : step.text, until: step.until, at: () => where(step.id), over: () => above(step.id), side: SIDE[step.id], face: art(`keeper/${MOOD[step.id] ?? 'talk'}`) })
  }
  game.on('did', (action) => { guide.did(action); setTimeout(look, 320) })
  game.on('change', look)
  onSettings(look)
  // Экраны открываются без события игры, поэтому за ними следим по дереву.
  new MutationObserver(() => look()).observe(root, { childList: true })
  return { look, taught: (id: string) => guide.has(id) || guide.active === id, passed: (id: string) => guide.has(id), reset() { guide.drop(); guide.reset(); set({ hints: true }) } }
}
