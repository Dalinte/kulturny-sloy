import { FIND_WEIGHT, PRICES } from '../content/index.ts'
import type { Effect, FindChoice, GameEvent, Gift, Plot, Ref, Ruin } from './types.ts'
import { weightedMany } from './rng.ts'
import { amount, buildingOwner, collection, echoes, holds, legendsAt, ruinOwner, sources, targets, type Owner } from './count.ts'
import { FIND, LEGEND, def, emit, hasShop, neighbors, newBuilding, rule, sets, slots, touch, type Mut, type World } from './world.ts'

// Срабатывания: всё, что меняет город по событию. Одно срабатывание не запускает другое, поэтому бесконечных цепочек нет.

type CoinReason = Extract<GameEvent, { type: 'coinsChanged' }>['reason']
type Trigger = NonNullable<Effect['on']>

/** Монеты не уходят ниже нуля. Пока лавка закрыта, их в игре нет совсем. */
export function addCoins(w: World, n: number, reason: CoinReason, from: Ref | null = null) {
  if (!hasShop(w)) return
  const d = Math.max(-w.s.coins, n)
  if (!d) return
  w.s.coins += d
  if (d > 0) w.s.stats.coins += d
  emit(w, { type: 'coinsChanged', n: d, total: w.s.coins, from, reason })
}
export function addLabor(w: World, n: number, from: Ref | null = null) {
  if (n <= 0) return
  w.s.labor += n
  emit(w, { type: 'laborGained', n, total: w.s.labor, from })
}
export function addGlory(w: World, n: number, from: Ref) {
  if (!n) return
  w.s.glory += n
  emit(w, { type: 'gloryGained', n, total: w.s.glory, from })
}

/** Предлагает находки. Показанные второй раз не придут. Кончились все: false. */
export function offerFinds(w: World, n: number, from: FindChoice['from'], more = 0): boolean {
  const s = w.s
  const options = weightedMany(s.rng.find as [number, number, number, number], s.config.finds.filter((f) => !s.seenFinds.includes(f)), n, (f) => FIND_WEIGHT[FIND.get(f)!.rarity])
  if (!options.length) return false
  s.seenFinds.push(...options)
  s.choice = { options, from, more }
  emit(w, { type: 'findOffered', options: [...options], from })
  return true
}

/** Выполняет эффекты владельца с этим поводом. */
function run(w: World, on: Trigger, o: Owner, effects: readonly Effect[]) {
  for (const e of effects) {
    if (e.on !== on || !holds(w, e.if, o.plot, o.item)) continue
    for (let k = 0; k < o.times; k++) {
      const n = amount(w, e, o.plot, o.item, o.star)
      if (e.do === 'coins') addCoins(w, n, 'effect', o.from)
      else if (e.do === 'glory') addGlory(w, n, o.from)
      else if (e.do === 'labor') addLabor(w, n, o.from)
      else if (e.do === 'find') { if (w.s.choice) w.s.choice.more = Math.max(w.s.choice.more, n); else offerFinds(w, n, 'effect') }
      else act(w, e.do, n, targets(w, e, o), o.from)
    }
  }
}
function act(w: World, verb: Effect['do'], n: number, plots: number[], from: Ref) {
  const at = (p: number) => w.s.plots[p]!.building!
  if (verb === 'station') {
    const fresh = plots.filter((p) => !at(p).station)
    for (const p of fresh) at(p).station = true
    if (fresh.length) { touch(w); emit(w, { type: 'stationed', plots: fresh }) }
    return
  }
  for (const p of plots) {
    const b = at(p)
    if (verb === 'grow' && n > 0) {
      const add = n + rule(w, 'growth')
      b.grown += add
      emit(w, { type: 'grew', plot: p, n: add, grown: b.grown, from })
    }
    if (verb === 'star' && !b.star) { b.star = true; touch(w); emit(w, { type: 'starred', target: { at: 'building', plot: p }, from }) }
  }
}

/** Утро: находки слева направо, затем по участкам рельеф, руины, легенды и здание. */
export function morning(w: World) {
  collection(w, -1, (o, effects) => run(w, 'gen', o, effects))
  for (let p = 0; p < w.s.plots.length; p++) sources(w, p, (o, effects) => run(w, 'gen', o, effects))
}

/** Здание срабатывает перед тем, как стать руиной: сначала само, потом остальной город, потом находки. */
export function lastWords(w: World, p: number) {
  const { plots } = w.s, b = plots[p]!.building!
  run(w, 'buried', buildingOwner(p, b), def(b).effects)
  plots.forEach((q, i) => { if (q.building && i !== p) run(w, 'burial', buildingOwner(i, q.building), def(q.building).effects) })
  collection(w, p, (o, effects) => run(w, 'burial', o, effects))
}
export function settle(w: World, p: number, star: boolean, reason: 'overbuilt' | 'doom'): Ruin {
  const plot = w.s.plots[p]!, b = plot.building!, ruin: Ruin = { uid: b.uid, id: b.id, star, grown: b.grown }
  plot.ruins = [...plot.ruins, ruin]
  plot.building = null
  w.s.stats.buried++
  touch(w)
  emit(w, { type: 'buried', plot: p, ruin, layer: plot.ruins.length - 1, reason })
  return ruin
}

/** Сверяет собранные легенды и сообщает, какие сложились и какие распались. */
export function syncLegends(w: World, quiet = false) {
  const s = w.s, now: Record<number, string[]> = {}
  s.plots.forEach((_, p) => {
    const list = legendsAt(w, p), was = s.legends[p] ?? []
    if (list.length) now[p] = [...list]
    if (quiet) return
    for (const id of was) if (!list.includes(id)) emit(w, { type: 'legendBroken', plot: p, id })
    for (const id of list) if (!was.includes(id)) {
      const first = !s.stats.legends.includes(id)
      if (first) s.stats.legends.push(id)
      emit(w, { type: 'legendFormed', plot: p, id, first })
    }
  })
  s.legends = now
}

export type Way = 'new' | 'upgrade' | 'bury'
/** Как это здание встанет на участок. null: место занято. */
export function way(w: World, id: string, plot: Plot | Mut<Plot>): Way | null {
  const b = plot.building
  if (!b) return 'new'
  if (b.id === id && !b.star) return 'upgrade'
  return b.cursed || def({ id, star: false, grown: 0 }).buries || rule(w, 'overbuild') > 0 ? 'bury' : null
}

/** Постройка из лотка. Порядок из GDD, раздел 2. */
export function build(w: World, id: string, gift: Gift | null, p: number) {
  const s = w.s, plot = s.plots[p]!, how = way(w, id, plot)!, star = gift?.kind === 'star'
  if (gift?.kind === 'coins') addCoins(w, gift.n, 'gift')
  if (gift?.kind === 'labor') addLabor(w, gift.n)
  if (how === 'bury') { lastWords(w, p); settle(w, p, plot.building!.star || plot.building!.capsule, 'overbuilt') }
  if (how === 'upgrade') { plot.building!.star = true; s.stats.upgraded++; emit(w, { type: 'upgraded', plot: p }) }
  else { plot.building = newBuilding(w, id, star); s.stats.built++; emit(w, { type: 'built', plot: p, building: { ...plot.building }, gift }) }
  touch(w)

  const here = (q: number, on: Trigger) => {
    const x = s.plots[q]!, again = echoes(w, q), b = x.building!
    const ruins = () => x.ruins.forEach((r, layer) => run(w, on, ruinOwner(q, layer, r, 1 + again[layer]!), def(r).ruin.effects))
    const top = () => run(w, on, buildingOwner(q, b), def(b).effects)
    return { ruins, top }
  }
  here(p, 'place').top()
  here(p, 'above').ruins()
  for (const q of [...neighbors(w, p)]) { const x = here(q, 'beside'); x.ruins(); x.top() }
  collection(w, p, (o, effects) => run(w, 'place', o, effects))
  syncLegends(w)
  for (const id of legendsAt(w, p)) run(w, 'place', { from: { at: 'legend', plot: p, id }, plot: p, item: null, star: false, ruin: false, times: 1 }, LEGEND.get(id)!.effects)
}

/** Раскоп: верхняя руина исчезает, срабатывает и отдаёт находку. */
export function digUp(w: World, p: number, choice: number, emptyCoins: number) {
  const s = w.s, plot = s.plots[p]!, layer = plot.ruins.length - 1, ruin = plot.ruins[layer]!
  s.dug++
  emit(w, { type: 'dug', plot: p, ruin })
  if (!offerFinds(w, choice, 'dig')) addCoins(w, emptyCoins, 'effect')
  run(w, 'dig', ruinOwner(p, layer, ruin, 1), def(ruin).ruin.effects)
  plot.ruins = plot.ruins.slice(0, -1)
  touch(w)
  // Здания города радуются любой раскопанной руине.
  s.plots.forEach((q, i) => { if (q.building) run(w, 'dig', buildingOwner(i, q.building), def(q.building).effects) })
  collection(w, p, (o, effects) => run(w, 'dig', o, effects))
}

/** Ставит находку в витрину. replace: место, где стоит находка на продажу. */
export function takeFind(w: World, id: string, replace?: number) {
  const s = w.s, before = sets(w), full = s.finds.length >= slots(w)
  let slot = s.finds.length
  if (full) { slot = replace!; sellFind(w, slot, id) } else s.finds.push(id)
  touch(w)
  emit(w, { type: 'findTaken', id, slot })
  for (const x of sets(w)) if (!before.includes(x)) emit(w, { type: 'setCompleted', id: x })
}
export function sellFind(w: World, slot: number, instead?: string) {
  const s = w.s, id = s.finds[slot]!, coins = PRICES.sell[FIND.get(id)!.rarity]
  s.finds.splice(slot, 1, ...(instead ? [instead] : []))
  touch(w)
  emit(w, { type: 'findSold', id, coins })
  addCoins(w, coins, 'sale')
}

