// Голова бота: по состоянию выбирает следующую команду. Прогоняет ботов tools/bots.ts, примеры пишет tools/fixtures.ts.
// Ходят они обычными командами ядра, а варианты оценивают на рабочих копиях без журнала.
import { BUILDINGS, DOOMS, EXHIBITS, FIND_SETS, FINDS, TRADITIONS } from '../src/content/index.ts'
import { check } from '../src/core/check.ts'
import { city } from '../src/core/count.ts'
import { fate } from '../src/core/doom.ts'
import { build, way } from '../src/core/fire.ts'
import { core, perform } from '../src/core/index.ts'
import { makeRng, pick, rand, type RngState } from '../src/core/rng.ts'
import { closeGeneration } from '../src/core/run.ts'
import type { Command, DoomId, GameState, Ruin, RunConfig, TraditionId } from '../src/core/types.ts'
import { FIND, SIDES, def, empties, left, neighbors, onSide, open, rule, touch, type World } from '../src/core/world.ts'

export type Level = 'novice' | 'simple' | 'strong' | 'master'
export const LEVELS: Record<Level, string> = { novice: 'Новичок', simple: 'Простой, видит один ход', strong: 'Сильный, видит эпоху и руины', master: 'Мастер, держит стратегию' }
type Pair = readonly [TraditionId, TraditionId]
/** Все пары открытых традиций: шесть в первой волне, двадцать восемь во второй. */
export const PAIRS: readonly Pair[] = TRADITIONS.flatMap((a, i) => TRADITIONS.slice(i + 1).map((b): Pair => [a.id, b.id]))

/** Память бота между ходами. */
export interface Mind { level: Level; r: RngState; sample: GameState | null; mean: number; moved: number; /** Расхититель: раскапывает всё, что может. */ digger: boolean }

const total = (w: World) => city(w).reduce((n, r) => n + r.glory, 0)
const cost = [0, 30, 90, 270, 950, 3500]
/** Чего стоит монета в славе этой эпохи. Труд стоит в полтора раза дороже. */
const coin = (s: { epoch: number; epochs: number; coins: number }) => (s.epoch === s.epochs ? 0.02 : 0.12) * cost[s.epoch]! * (s.coins < 25 ? 1 : s.coins < 50 ? 0.4 : 0.05)
const locals = (s: GameState, era: number) => BUILDINGS.filter((b) => b.era === era && (b.tradition === null || s.config.traditions.includes(b.tradition)))
const tried = (state: GameState, c: Command) => { const w = open(state, false); perform(w, c); return w }
const best = <T>(list: readonly T[], value: (x: T) => number): { x: T; v: number } | null => {
  let top: { x: T; v: number } | null = null
  for (const x of list) { const v = value(x); if (!top || v > top.v) top = { x, v } }
  return top
}
const plots = (s: GameState) => s.plots.map((_, p) => p)

// ───────── Взгляд вперёд ─────────

/** Остаток эпохи: каждое поколение встаёт случайное здание поближе к городу. Числа одинаковы для всех вариантов. */
function rollout(from: World, seed: number, samples = 2): number {
  const ids = locals(from.s as unknown as GameState, from.s.epoch).map((b) => b.id)
  let sum = 0
  for (let k = 0; k < samples; k++) {
    const w = open(from.s as unknown as GameState, false), s = w.s, start = s.glory
    let x = (seed * 31 + k * 977) >>> 0
    const next = () => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return x / 4294967296 }
    for (;;) {
      closeGeneration(w)
      if (left(w) <= 0) break
      s.generation++
      touch(w)
      const id = ids[Math.floor(next() * ids.length)]!, luck = next()
      const free = s.plots.map((p, i) => ({ i, v: p.building ? -9 : Math.min(3, p.ruins.length) + neighbors(w, i).length * 1.1 })).filter((q) => q.v > -9).sort((a, b) => b.v - a.v)
      if (free.length) build(w, id, null, free[Math.floor(luck * Math.min(4, free.length))]!.i)
    }
    sum += s.glory - start + (s.coins - from.s.coins) * coin(from.s)
  }
  return sum / samples
}

const known = new Map<string, number>()
/** Средняя слава за поколение, которую этот столбец даст случайному зданию эпохи без соседей. */
function solo(state: GameState, p: number, ruins: readonly Ruin[], era: number): number {
  const key = [state.config.hill, era, state.config.traditions.join(), state.plots[p]!.terrain, ruins.map((r) => r.id + (r.star ? '*' : '') + (r.id === 'forge' ? r.grown : '')).join('+'), state.finds.join(), state.coins >> 2].join('|')
  const hit = known.get(key)
  if (hit !== undefined) return hit
  const ids = locals(state, era), bare = state.plots.map((q, i) => ({ terrain: q.terrain, ash: false, shaft: false, ruins: i === p ? ruins : [], building: null }))
  let sum = 0
  for (const b of ids) {
    const w = open({ ...state, epoch: era as GameState['epoch'], generation: 1, glory: 0, labor: 0, walls: [], raids: [], legends: {}, plots: bare }, false)
    w.s.plots[p]!.building = { uid: 0, id: b.id, star: false, grown: 0, fortified: false, capsule: false, station: false, cursed: false }
    for (let g = 0; g < 4; g++) { closeGeneration(w); w.s.generation += 2; touch(w) }
    sum += w.s.glory / 4
  }
  if (known.size > 150000) known.clear()
  known.set(key, sum / ids.length)
  return sum / ids.length
}

/** Чего стоит для потомков руина, которая останется от здания на этом участке. */
function legacy(w: World, p: number, fortified: boolean, capsule = w.s.plots[p]!.building!.capsule): number {
  const s = w.s, state = s as unknown as GameState, b = s.plots[p]!.building!, star = fate(w, p, fortified, capsule)
  if (s.epoch === s.epochs || star < 0 || s.doom.plot === p) return 0
  let q = p
  if (s.doom.id === 'flood' && !fortified && ['wood', 'bone'].includes(def(b).material)) { if (p % s.width === s.width - 1) return 0; q = p + 1 }
  if (s.doom.id === 'quake' && p % s.width === s.doom.crack) q = p + 1
  const base = state.plots[q]!.ruins, era = s.epoch + 1
  return (solo(state, q, [...base, { uid: 0, id: b.id, star: star > 0, grown: b.grown }], era) - solo(state, q, base, era)) * rule(w, 'generations') * 0.55 * (1 + 0.45 * (s.epochs - s.epoch - 1))
}

// ───────── Решения ─────────

const RULE_VALUE: Record<string, number> = { labor: 0.12, trays: 0.1, generations: 0.2, freeDigs: 0.08, growth: 0.1, overbuild: 0.05, diagonal: 0.05, freeRefreshes: 0.05, findChoice: 0.04 }
/** Насколько находка усилит город: прирост на образце, правила оценены на глаз. */
function findValue(state: GameState, mind: Mind, finds: readonly string[], f: string): number {
  const town = state.plots.filter((p) => p.building).length > 2 || !mind.sample ? state : mind.sample
  const glory = (list: readonly string[]) => total(open({ ...town, finds: list, coins: state.coins, dug: state.dug }, false)), base = glory(finds)
  let v = (glory([...finds, f]) - base) / Math.max(1, base)
  for (const e of FIND.get(f)!.effects) {
    if (e.do === 'rule') v += (RULE_VALUE[e.rule!] ?? 0) * Math.sign(e.n)
    if (e.on === 'gen') v += e.do === 'grow' ? 0.12 * Math.min(1, town.plots.filter((p) => p.building && def(p.building).occupation === 'craft').length / 3) : 0.06
    if (e.do === 'glory') v += 0.06
    if (e.do === 'star') v += 0.1
  }
  const set = FIND_SETS.find((x) => x.id === FIND.get(f)!.set)
  if (set) v += 0.04 * FINDS.filter((x) => x.set === set.id && finds.includes(x.id)).length
  return v
}
const weakest = (state: GameState, mind: Mind) => best(state.finds.map((_, i) => i), (i) => -findValue(state, mind, state.finds.filter((_, j) => j !== i), state.finds[i]!))

function chooseFind(state: GameState, mind: Mind): Command {
  const { options } = state.choice!, full = state.finds.length >= core.slots(state)
  if (mind.level === 'novice') return full ? { type: 'takeFind', index: null } : { type: 'takeFind', index: options.indexOf(pick(mind.r, options)) }
  const top = best(options, (f) => findValue(state, mind, state.finds, f))!, index = options.indexOf(top.x)
  if (!full) return { type: 'takeFind', index }
  const worst = weakest(state, mind)!
  return -worst.v < top.v ? { type: 'takeFind', index, replace: worst.x } : { type: 'takeFind', index: null }
}

/** Какая катастрофа меньше навредит зданиям новой эпохи. */
function taste(state: GameState, d: DoomId): number {
  const ids = locals(state, state.epoch), stars = DOOMS.find((x) => x.id === d)!.stars
  return ids.reduce((n, b) => n + (stars[b.material] ?? 0), 0) / ids.length + (({ invasion: -0.8, quake: 0.2, plague: 0.1, meteor: 0.1 } as Record<string, number>)[d] ?? 0)
}

function shopping(state: GameState, mind: Mind): Command {
  const shop = state.shop!, rich = state.config.traditions.includes('merchants') ? 30 : 0, novice = mind.level === 'novice'
  const free = state.finds.length < core.slots(state)
  for (const [item, x] of shop.items.entries()) {
    if (x.kind !== 'find' || x.sold || state.coins < x.price) continue
    if (novice) { if (free && rand(mind.r) < 0.6) return { type: 'buy', item }; continue }
    const town = mind.sample ?? state, glory = (coins: number) => total(open({ ...town, finds: state.finds, coins }, false)), now = glory(state.coins)
    const v = findValue(state, mind, state.finds, x.id) + (glory(state.coins - x.price) - now) / Math.max(1, now)
    const worst = free ? null : weakest(state, mind)
    if (v > 0.05 - (worst?.v ?? 0)) return worst ? { type: 'sellFind', slot: worst.x } : { type: 'buy', item }
  }
  const item = shop.items.findIndex((x) => x.kind === 'restore'), repair = shop.items[item]
  if (repair && !novice && shop.restored < 4 && state.coins >= repair.price + rich) {
    const top = best(plots(state).filter((p) => state.plots[p]!.ruins.length && !state.plots[p]!.ruins.at(-1)!.star), (p) => { const { ruins } = state.plots[p]!; return solo(state, p, [...ruins.slice(0, -1), { ...ruins.at(-1)!, star: true }], state.epoch) - solo(state, p, ruins, state.epoch) })
    if (top && top.v > 0) return { type: 'buy', item, plot: top.x }
  }
  return { type: 'leaveShop' }
}

/** Стратегия мастера: насколько этот ход в духе традиции, от 0 до 4. before это город до хода, w после. */
type Creed = (w: World, p: number, id: string, before: GameState) => number
const tag = (id: string) => BUILDINGS.find((b) => b.id === id)!
/** Главный столбец: чем больше в нём своего, тем лучше. */
const column = (mine: (id: string) => boolean): Creed => (_w, p, id, before) => { const deep = before.plots[p]!.ruins.filter((r) => mine(r.id)).length; return mine(id) && (before.epoch === 1 || deep) ? 1 + deep * 0.75 : 0 }
const stars = (list: World['s']['plots']) => list.filter((p) => p.building?.star).length
const CREED: Record<TraditionId, Creed> = {
  priests: column((id) => tag(id).occupation === 'faith'),
  smiths: column((id) => tag(id).occupation === 'craft'),
  merchants: column((id) => tag(id).occupation === 'trade'),
  undertakers: column((id) => tag(id).material === 'bone'),
  // Раздать звёзды и встать рядом с ними.
  builders: (w, p, _id, before) => stars(w.s.plots) - stars(before.plots as World['s']['plots']) + neighbors(w, p).filter((q) => w.s.plots[q]!.building!.star).length * 0.5,
  // Чистая земля и простор вокруг.
  farmers: (w, p) => (w.s.plots[p]!.ruins.length ? 0 : 1.5) + (empties(w, p) >= 2 ? 0.5 : 0),
  warriors: (w, p, id) => (tag(id).occupation === 'war' ? 1 + SIDES.filter((side) => onSide(w.s, p, side)).length : 0),
  sages: (_w, _p, id) => (tag(id).occupation === 'lore' ? 1.5 : 0),
}

type Place = Extract<Command, { type: 'build' }>
export function chooseBuild(state: GameState, mind: Mind): { x: Place; v: number } | null {
  const w = open(state, false), n = left(w) + 1
  const all = state.trays.flatMap((t, tray) => plots(state).filter((p) => way(w, t.id, state.plots[p]!)).map((plot): Place => ({ type: 'build', tray, plot })))
  const worth = (a: World) => a.s.glory - state.glory + (a.s.coins - state.coins + (a.s.labor - state.labor) * 1.5) * coin(state)
  const quick = (list: Place[]) => list.map((x) => { const a = tried(state, x); return { x, v: total(a) * n + worth(a) } }).sort((a, b) => b.v - a.v)
  if (mind.level === 'novice') return all.length ? quick(Array.from({ length: 6 }, () => pick(mind.r, all)))[0]! : null
  const list = quick(all)
  if (mind.level === 'simple' || !list.length) return list[0] ?? null
  const short = state.trays.flatMap((_, t) => list.filter((q) => q.x.tray === t).slice(0, 8))
  for (const q of short) {
    const a = tried(state, q.x), p = q.x.plot, id = state.trays[q.x.tray]!.id
    const today = rollout(a, state.epoch * 100 + state.generation, mind.level === 'master' ? 4 : 2) + worth(a)
    // Потомки не дождутся наследства, если город не дотянет до цели.
    q.v = today + legacy(a, p, false) - 3 * Math.max(0, state.goal * 1.1 - state.glory - today)
    if (state.epoch === state.epochs) { const r = city(a).find((x) => x.plot === p)!; q.v += r.once * Math.min(1, Math.max(0, fate(a, p, r.fortified) + 1)) }
    if (mind.level === 'master') for (const t of state.config.traditions) q.v += Math.abs(q.v) * 0.05 * Math.min(4, CREED[t](a, p, id, state))
  }
  return best(short, (q) => q.v)!.x
}

/** Верхняя руина, которую не жалко. */
function digging(state: GameState, mind: Mind): Command | null {
  const free = state.freeUsed.digs < core.rule(state, 'freeDigs')
  // Мудрецы копают каждое поколение, расхитители копают всё.
  const daily = mind.level === 'master' && state.config.traditions.includes('sages') && mind.moved === 0
  if ((mind.digger || daily) && state.epoch > 1 && (free || state.labor > 0)) {
    const list = plots(state).filter((p) => !state.plots[p]!.building && state.plots[p]!.ruins.length)
    return list.length ? { type: 'dig', plot: best(list, (p) => { const { ruins } = state.plots[p]!; return solo(state, p, ruins.slice(0, -1), state.epoch) - solo(state, p, ruins, state.epoch) })!.x } : null
  }
  if (state.epoch === 1 || (!free && (state.labor <= 0 || state.finds.length >= core.slots(state) || mind.moved > 0))) return null
  const list = plots(state).filter((p) => !state.plots[p]!.building && state.plots[p]!.ruins.length)
  if (!list.length) return null
  if (mind.level === 'novice') return rand(mind.r) < 0.6 ? { type: 'dig', plot: pick(mind.r, list) } : null
  const top = best(list, (p) => { const { ruins } = state.plots[p]!; return solo(state, p, ruins.slice(0, -1), state.epoch) - solo(state, p, ruins, state.epoch) + (state.epoch - def(ruins.at(-1)!).era) * 0.5 })!
  return -top.v > (state.finds.length < core.slots(state) ? 6 * state.epoch : 0.5) ? null : { type: 'dig', plot: top.x }
}

/** Дела за труд после постройки. */
function working(state: GameState, mind: Mind): Command | null {
  const w = open(state, false), n = left(w) + 1, base = total(w), rich = state.config.traditions.includes('merchants')
  if (state.labor <= 0) {
    if (mind.level === 'novice') return null
    const keep = state.epoch === state.epochs && !rich ? 0 : rich ? 24 : 8
    if (state.coins < core.hirePrice(state) + keep || check(w, { type: 'hire' })) return null
  }
  const rows = city(w), able = open({ ...state, labor: Math.max(1, state.labor) }, false)
  const list: { c: Command; v: number }[] = []
  const consider = (c: Command, value: () => number) => { if (!check(able, c)) list.push({ c, v: value() }) }
  const gain = (c: Command) => (total(tried({ ...state, labor: 1 }, c)) - base) * n
  for (const side of SIDES) consider({ type: 'wall', side }, () => gain({ type: 'wall', side }) + state.raids.filter((r) => r.generation >= state.generation && r.sides.includes(side)).length * rows.filter((r) => onSide(state, r.plot, side)).reduce((a, r) => a + r.glory, 0))
  for (const { plot, fortified, once } of rows) {
    consider({ type: 'station', plot }, () => gain({ type: 'station', plot }) + (state.plots.some((p) => p.building?.station) ? 0 : 7))
    consider({ type: 'shaft', plot }, () => gain({ type: 'shaft', plot }))
    consider({ type: 'fortify', plot }, () => (state.epoch === state.epochs ? (fate(w, plot, fortified) < 0 ? once : 0) : legacy(w, plot, true) - legacy(w, plot, false)))
    if (left(w) === 0) consider({ type: 'capsule', plot }, () => legacy(w, plot, fortified, true) - legacy(w, plot, fortified, false))
    if (mind.level !== 'novice' && mind.moved < 1 && n > 2) for (const to of plots(state)) if (!state.plots[to]!.building && (state.plots[to]!.ruins.length || neighbors(w, to).length > 1)) {
      const c: Command = { type: 'move', from: plot, to }
      consider(c, () => { const v = gain(c); return v > base * n * 0.12 ? v * 0.8 : 0 })
    }
  }
  const top = best(list, (x) => x.v)
  if (!top || top.v <= 0.5 * coin(state) + 1) return null
  return state.labor > 0 ? top.x.c : { type: 'hire' }
}

/** Следующая команда бота. */
export function next(state: GameState, mind: Mind): Command {
  if (state.choice) return chooseFind(state, mind)
  if (state.phase === 'omen') return { type: 'chooseOmen', index: mind.level === 'novice' ? 0 : best(state.omens!.map((_, i) => i), (i) => taste(state, state.omens![i]!.doom.id))!.x }
  if (state.phase === 'shop') return shopping(state, mind)
  if (!state.built) {
    const dig = digging(state, mind)
    if (dig) { mind.moved++; return dig }
    const top = chooseBuild(state, mind)
    if (top) {
      if (mind.level !== 'novice' && state.labor > 0 && mind.mean > 0 && top.v < mind.mean * 0.8 && core.rule(state, 'generations') - state.generation > 1 && mind.moved < 9) { mind.moved = 9; return { type: 'refresh' } }
      mind.mean = mind.mean ? mind.mean * 0.6 + top.v * 0.4 : top.v
      mind.moved = 0
      return top.x
    }
  }
  if (mind.level !== 'novice' || rand(mind.r) < 0.4) {
    const work = working(state, mind)
    if (work) { if (work.type === 'move') mind.moved++; return work }
  }
  if (core.rule(state, 'generations') - state.generation <= 0) { mind.sample = state; mind.mean = 0 }
  mind.moved = 0
  return { type: 'endGeneration' }
}
export const newMind = (seed: string, level: Level, digger = false): Mind => ({ level, r: makeRng(seed, 'bot'), sample: null, mean: 0, moved: 0, digger })

/** Профиль, в котором куплено всё. */
export const fullConfig = (seed: string, hill: string, traditions: Pair, step = 0): RunConfig => ({
  seed, hill, step, traditions, features: ['gifts', 'shop', 'omens', 'restore', 'projects', 'capsule'], dooms: DOOMS.map((d) => d.id), finds: FINDS.map((f) => f.id), exhibits: EXHIBITS.filter((x) => x.effects).map((x) => x.id),
})
