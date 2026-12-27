import type { Game, HillView, Tool } from '../app/contract.ts'
import { onSettings, set, settings } from '../app/settings.ts'
import { EXHIBITS, GUIDE } from '../content/index.ts'
import type { GameState, Side } from '../core/types.ts'
import { art } from './art.ts'
import { cell, ground, union } from './boxes.ts'
import { Guide, HARD } from './guide.ts'
import { FORTIFY, POCKETS } from './lessons.ts'
import type { Place, Zone } from './tip.ts'

// Обучение: тексты и порядок лежат в src/content/tutorial.ts. Здесь сказано, когда повод наступил и у какого предмета стоять.
/** С каким лицом смотритель это говорит. */
const MOOD: Record<string, string> = { pick: 'smile', star: 'glad', legend: 'glad', museum: 'glad', gifts: 'glad', finale: 'smile', doom: 'calm' }
/** Урок встаёт сбоку, чтобы не закрыть соседей предмета: кнопки под табличкой, керн под кнопкой слоёв. */
const SIDE: Record<string, 'left' | 'right'> = { goal: 'left', reached: 'left', summon: 'left', layers: 'right' }
/** Эти уроки ждать не могут. После первого подсчёта игрок видит «2 из 72» и должен знать, что это не проигрыш. Лоток с даром пропадёт в конце поколения. */
const SOON = new Set(['goal', 'gifts', 'reached', 'summon'])
const LINE = [...GUIDE.filter((g) => SOON.has(g.id)), ...GUIDE.filter((g) => !SOON.has(g.id)), ...POCKETS]
/** В какой эпохе урок объясняют. После забега уроки пройденных эпох больше не приходят. */
const EPOCH: Record<string, number> = { pick: 1, place: 1, end: 1, beside: 1, goal: 1, labor: 1, star: 1, doom: 1, reached: 1, layers: 2, core: 2, above: 2, dig: 2, fortify: 2, legend: 2, wall: 3, finale: 3 }
/** Это игрок мог сделать случайно и не заметить: урок всё равно придёт. */
const AGAIN = new Set(['beside', 'core', 'above'])
interface Cue { on: (s: GameState) => boolean; at: (s: GameState) => Place | null; marks?: (s: GameState) => Place[] }

export function createTutor(o: { game: Game; hill: HillView; root: HTMLElement; covered: () => boolean; arrange: () => void }) {
  const { game, hill, root } = o
  const guide = new Guide([...game.profile.guide], (seen) => game.saveGuide(seen))
  guide.onQuiet = () => set({ hints: false })

  const box = (selector: string): Place | null => {
    const r = root.querySelector(selector)?.getBoundingClientRect()
    return r && r.width > 0 ? { x: r.x, y: r.y, w: r.width, h: r.height } : null
  }
  /** Место лотков, полных и пустых. Они въезжают снизу и опускаются после постройки, поэтому место берём из вёрстки: иначе урок встанет на пустой стол и отпрыгнет. */
  const trays = (): Place[] => {
    const desk = root.querySelector<HTMLElement>('.trays')
    return desk ? [...desk.querySelectorAll<HTMLElement>('.tray')].map((t) => ({ x: desk.offsetLeft + t.offsetLeft, y: desk.offsetTop + t.offsetTop, w: t.offsetWidth, h: t.offsetHeight })) : []
  }
  /** Рамка вокруг участка: здание целиком, а свободная клетка по земле, иначе рамка зацепит соседа сзади. */
  const plot = (i: number | undefined) => { const s = game.state; return !s || i === undefined || i < 0 ? null : union([cell(hill, s, i), s.plots[i]?.building ? hill.place({ at: 'building', plot: i }) : null]) }
  const left = (s: GameState) => game.core.rule(s, 'generations') - s.generation
  const free = (s: GameState) => s.plots.flatMap((p, i) => (p.building ? [] : [i]))
  const near = (s: GameState, i: number) => [i - 1, i + 1, i - s.width, i + s.width].filter((j) => s.plots[j] && (Math.abs(i - j) > 1 || Math.floor(i / s.width) === Math.floor(j / s.width)))
  /** Первое здание, рядом с которым есть место, и свободные участки вокруг него. */
  const yard = (s: GameState) => { const home = s.plots.findIndex((p, i) => p.building && near(s, i).some((j) => !s.plots[j]!.building)); return { home, places: home < 0 ? [] : near(s, home).filter((j) => !s.plots[j]!.building) } }
  const cells = (s: GameState, plots: readonly number[]) => plots.flatMap((i) => cell(hill, s, i) ?? [])
  /** Свободный участок с руинами, который не загорожен зданием спереди. */
  const pit = (s: GameState) => { const list = free(s).filter((i) => s.plots[i]!.ruins.length); return list.find((i) => !s.plots[i + s.width]?.building) ?? list[0] }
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
  /** Здание, которому грозит катастрофа и которое ещё можно укрепить: сначала то, что погибнет, потом то, что потеряет звезду. */
  const risks = new WeakMap<GameState, { plot: number; dies: boolean } | null>()
  const doomed = (s: GameState) => { if (!risks.has(s)) risks.set(s, atRisk(s) ?? null); return risks.get(s) }
  const danger = (s: GameState) => (s.epoch === s.epochs ? FORTIFY.last : doomed(s)?.dies ? undefined : FORTIFY.star)
  const atRisk = (s: GameState): { plot: number; dies: boolean } | undefined => {
    const fates = game.fates?.before ?? {}, glory = new Map(game.city.map((b) => [b.plot, b.glory]))
    return s.plots.flatMap((p, plot) => { const dies = fates[plot] === 'lost'; return p.building && (dies || (p.building.star && fates[plot] === 'ruin')) && !game.core.check(s, { type: 'fortify', plot }) ? [{ plot, dies }] : [] })
      .sort((a, b) => Number(b.dies) - Number(a.dies) || (glory.get(b.plot) ?? 0) - (glory.get(a.plot) ?? 0))[0]
  }
  /** Столбец с первой сложившейся легендой места. */
  const column = (s: GameState) => Number(Object.entries(s.legends).find(([, l]) => l.length)?.[0] ?? -1)
  const raidSide = (s: GameState): Side | undefined => s.raids.find((r) => r.generation >= s.generation)?.sides.find((x) => !s.walls.includes(x))
  const shop = (s: GameState) => s.config.features.includes('shop')

  /** Карман на поясе: реплика приходит, когда он уже пришит и дело можно сделать. */
  const pocket = (deed: string, on: (s: GameState) => boolean): Cue => { const at = () => box(`[data-deed="${deed}"][aria-disabled="false"]`); return { on: (s) => on(s) && !!at(), at } }

  const cues: Record<string, Cue> = {
    pick: { on: (s) => s.epoch === 1 && s.stats.built === 0 && game.hand === null, at: () => union(trays()) },
    place: { on: (s) => s.epoch === 1 && s.stats.built === 0 && game.hand?.kind === 'tray', at: (s) => ground(hill, s) },
    end: { on: (s) => s.epoch === 1 && s.generation === 1 && s.built, at: () => union([box('.wheel'), box('.wheel-plate')]) },
    beside: { on: (s) => s.epoch === 1 && s.generation >= 2 && !s.built && yard(s).home >= 0, at: (s) => { const { home, places } = yard(s); return union(cells(s, [home, ...places])) }, marks: (s) => cells(s, yard(s).places) },
    goal: { on: (s) => s.epoch === 1 && s.generation >= 2, at: () => box('.plaque') },
    // Кто дошёл до третьей эпохи, про труд уже знает. На пустом холме переносить нечего.
    labor: { on: (s) => (s.epoch === 2 || (s.epoch === 1 && s.generation >= 4)) && s.labor > 0 && s.plots.some((p) => p.building), at: () => box('.belt-pockets') },
    star: { on: (s) => !s.built && twin(s) >= 0, at: (s) => plot(same(s)) ?? box(`[data-tray="${twin(s)}"]`) },
    doom: { on: (s) => s.epoch === 1 && left(s) === 1 && s.doom.id === 'eruption', at: () => box('.doom') },
    reached: { on: (s) => s.glory >= s.goal && left(s) >= 1, at: () => box('.plaque') },
    // В первом забеге призвать катастрофу ещё нельзя: пока кнопки нет, урок не занимает очередь.
    summon: { on: () => !!box('.summon.on'), at: () => box('.summon.on') },
    layers: { on: (s) => s.epoch === 2 && !game.layersOpen, at: () => box('.core-open') },
    core: { on: (s) => s.epoch === 2 && !game.layersOpen && s.plots.some((p) => p.ruins.length), at: () => box('.core-tube') },
    above: { on: (s) => s.epoch === 2 && helped(s) !== undefined, at: (s) => plot(helped(s)) },
    dig: { on: (s) => s.epoch === 2 && s.generation >= 3 && s.labor > 0 && pit(s) !== undefined, at: (s) => (holds('dig') ? plot(pit(s)) : box('[data-deed="dig"]')) },
    // Перед финалом потеря звезды славы не отнимает: говорим только о зданиях, которые погибнут.
    fortify: { on: (s) => s.epoch > 1 && left(s) <= 1 && !!doomed(s) && (s.epoch < s.epochs || doomed(s)!.dies), at: (s) => plot(doomed(s)?.plot) },
    legend: { on: (s) => Object.values(s.legends).some((l) => l.length), at: (s) => plot(column(s)), marks: (s) => [plot(column(s)), box('.core-legends.on')].filter((p) => p !== null) },
    wall: { on: (s) => s.epoch === 3 && s.labor > 0 && !!raidSide(s), at: (s) => hill.place({ at: 'side', side: raidSide(s)! }) ?? box('[data-deed="wall"]') },
    finale: { on: (s) => s.epoch === s.epochs && s.epoch > 1 && left(s) === 1, at: () => box('.doom'), marks: () => [box('.doom'), box('.finale-tag.on')].filter((p) => p !== null) },
    gifts: { on: (s) => s.trays.some((t) => t.gift), at: () => box('.tray-gift') },
    hire: { on: (s) => shop(s) && s.labor === 0 && s.coins >= game.core.hirePrice(s), at: () => box('.hire') },
    pocketFortify: pocket('fortify', (s) => s.epoch > 1 && left(s) <= 1 && !guide.has('fortify')),
    // После чумы руин не остаётся: капсуле нечего беречь.
    pocketCapsule: pocket('capsule', (s) => s.doom.id !== 'plague' && s.plots.some((p) => p.building)),
    pocketStation: pocket('station', (s) => s.epoch === 4),
    pocketShaft: pocket('shaft', (s) => s.epoch === 5),
  }
  /** Подсказки на экранах: предмет сам говорит, что экран открыт. */
  const screens: Record<string, { on: () => boolean; at: () => Place | null }> = {
    museum: { on: () => !!root.querySelector('.stage.museum') && EXHIBITS.some((x) => game.canBuyExhibit(x.id) === 'yes'), at: () => box('.exhibit.yes[data-exhibit="hillRiver"]') ?? box('.exhibit.yes') },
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

  /** Что урок не закрывает: лотки, кнопки и участок под рукой нельзя совсем, остальное жалко. */
  const avoid = (id: string): Zone[] => {
    const out: Zone[] = [], s = game.state
    const add = (p: Place | null, cost: number) => { if (p?.w && p.h) out.push({ x: p.x, y: p.y, w: p.w, h: p.h, cost }) }
    const all = (selector: string, cost: number) => { for (const e of root.querySelectorAll(selector)) { const r = e.getBoundingClientRect(); if (r.top < innerHeight && r.bottom > 0) add({ x: r.x, y: r.y, w: r.width, h: r.height }, cost) } }
    if (screens[id] || !s) { all('.screen.on button, .screen.on h1, .screen.on h2, .screen.on .relic, .laid-name, .ending-row, .omen-label', 8); return out }
    for (const t of trays()) add(t, HARD * 2)
    all('.tray[data-tray], .tray.twin .tray-up, .wheel, .pocket, .hire, .corner .round, .core-open, .summon.on, .hand.on .hand-text', HARD * 2)
    all('.plaque, .finale-tag.on, .doom, .core-tube, .aim.on', 6)
    all('.belt-labor, .purse-coins, .case.on', 2)
    const aim = game.aim
    if (game.hand && aim && 'plot' in aim) add(union([cell(hill, s, aim.plot), hill.place({ at: 'building', plot: aim.plot })]), HARD * 2)
    // На холме игрок выбирает место, поэтому урок ждёт в стороне. Рамка всё равно показывает, о чём он.
    add(ground(hill, s), 7)
    return out
  }

  /** Сколько поколений урок провисел впустую. Он уступает место тем, кого игрок ещё не видел, и возвращается после них. */
  const late = new Map<string, number>(), rank = (id: string) => late.get(id) ?? 0
  /** Уроки, которые висели в этом поколении. */
  const hung = new Set<string>()
  let turn = ''
  function yieldTurn() {
    const s = game.state, now = s ? `${s.config.seed}/${s.epoch}/${s.generation}` : ''
    if (now === turn) return
    turn = now
    for (const id of hung) if (!guide.has(id)) late.set(id, rank(id) + 1)
    hung.clear()
  }
  function look() {
    choose()
    // Предметы стола выезжают вместе со своим уроком.
    o.arrange()
  }
  function choose() {
    guide.enabled = settings.hints
    yieldTurn()
    // Подсказка стоит у здания, а инструмент лежит в кармане: карман светится.
    queueMicrotask(() => root.querySelector('[data-deed="fortify"]')?.classList.toggle('wanted', guide.active === 'fortify' && !holds('fortify')))
    if (guide.active && (!settings.hints || !due(guide.active))) guide.drop()
    if (!settings.hints) return
    // Звезда уже есть, хоть в подарок: рассказывать о ней поздно.
    if (game.state?.plots.some((p) => p.building?.star)) guide.pass('star')
    const step = LINE.filter((g) => !guide.has(g.id) && due(g.id)).sort((a, b) => rank(a.id) - rank(b.id))[0], marks = step && cues[step.id]?.marks
    if (guide.active) {
      // Урок уже висел впустую, а у другого наступил повод: например, в руке здание, которому поможет руина.
      if (!step || rank(step.id) >= rank(guide.active)) return
      guide.drop()
    }
    if (step) hung.add(step.id)
    if (step) guide.add({ id: step.id, text: step.id === 'fortify' ? danger(game.state!) ?? step.text : step.text, until: step.until, at: () => where(step.id), marks: marks && (() => (game.state ? marks(game.state) : [])), avoid: () => avoid(step.id), side: SIDE[step.id], face: art(`keeper/${MOOD[step.id] ?? 'talk'}`) })
  }
  game.on('did', (action) => {
    guide.did(action)
    // Игрок справился сам, раньше урока: объяснять уже нечего.
    guide.pass(...LINE.filter((g) => g.until === action && !AGAIN.has(g.id)).map((g) => g.id))
    setTimeout(look, 320)
  })
  /** Забег закончен: игрок видел всё до этой эпохи. Урок о легенде ждёт первой легенды. */
  const through = (epoch: number) => guide.pass(...Object.keys(EPOCH).filter((id) => EPOCH[id]! <= epoch && (id !== 'legend' || game.profile.seen.legends.length > 0)))
  game.on('finished', ({ won }) => through(won ? 5 : game.state?.epoch ?? 1))
  if (game.profile.runs > 0) through(Object.values(game.profile.hills).some((x) => x.won) ? 5 : 1)
  game.on('change', look)
  onSettings(look)
  // Экраны открываются без события игры, поэтому за ними следим по дереву.
  new MutationObserver(() => look()).observe(root, { childList: true })
  return { look, taught: (id: string) => guide.has(id) || guide.active === id, passed: (id: string) => guide.has(id), reset() { guide.drop(); guide.reset(); set({ hints: true }) } }
}
