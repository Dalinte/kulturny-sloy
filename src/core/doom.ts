import { BUILDINGS } from '../content/index.ts'
import type { Breakdown, TraditionId } from './types.ts'
import { pick } from './rng.ts'
import { amount, city, legendsAt, ruinOwner } from './count.ts'
import { addCoins, lastWords, settle } from './fire.ts'
import { DOOM, SIDES, def, emit, onSide, touch, type World } from './world.ts'

// Катастрофа: порядок шагов описан в GDD, раздел 6.

/** Звезда после катастрофы: меньше нуля это гибель, ноль руина без звезды, единица и больше руина со звездой. */
export function fate(w: World, p: number, fortified: boolean, capsule = w.s.plots[p]!.building!.capsule): number {
  const d = DOOM.get(w.s.doom.id)!, b = w.s.plots[p]!.building!
  const bare = d.twist === 'loot' && SIDES.some((side) => onSide(w.s, p, side) && !w.s.walls.includes(side))
  const material = bare ? -1 : d.stars[def(b).material] ?? 0
  return (b.star ? 1 : 0) + (fortified ? Math.max(0, material) : material) + (capsule ? 1 : 0)
}

/** last это расчёт последнего поколения: по нему здания приносят славу в финале. Возвращает число потерянных зданий и руин. */
export function strike(w: World, last: readonly Breakdown[], early: boolean): number {
  const s = w.s, d = DOOM.get(s.doom.id)!, finale = s.epoch === s.epochs, once = new Map(last.map((r) => [r.plot, r.times ? r.once : 0]))
  let lost = 0
  w.frozenLegends = s.plots.reduce((n, _, p) => n + legendsAt(w, p).length, 0)
  emit(w, { type: 'doomStruck', doom: { ...s.doom }, early })

  if (d.twist === 'loot') addCoins(w, Math.floor(s.coins / 2) - s.coins, 'loot')
  if (d.twist === 'crater') {
    const p = s.doom.plot!, plot = s.plots[p]!
    if (plot.building) { emit(w, { type: 'buildingLost', plot: p, uid: plot.building.uid, reason: 'crater' }); lost++ }
    for (const r of [...plot.ruins].reverse()) emit(w, { type: 'ruinLost', plot: p, uid: r.uid, reason: 'crater' })
    s.plots[p] = { terrain: 'crater', ash: false, shaft: false, ruins: [], building: null }
    touch(w)
    emit(w, { type: 'cratered', plot: p })
  }

  const safe = new Map(city(w).map((r) => [r.plot, r.fortified])), standing = [...safe.keys()], fresh = new Map<number, number>()
  if (d.twist === 'curse') {
    for (const p of standing) Object.assign(s.plots[p]!.building!, { cursed: true, fortified: false, station: false })
    if (standing.length) emit(w, { type: 'cursed', plots: standing })
    for (const x of s.plots) x.ash = false
  } else {
    const stars = new Map(standing.map((p) => [p, fate(w, p, safe.get(p)!)]))
    for (const x of s.plots) x.ash = false
    for (const [p, star] of stars) if (star < 0) {
      const plot = s.plots[p]!
      emit(w, { type: 'buildingLost', plot: p, uid: plot.building!.uid, reason: 'doom' })
      plot.building = null
      lost++
      if (d.twist === 'ash') { plot.ash = true; emit(w, { type: 'ashed', plot: p }) }
    }
    touch(w)
    const alive = standing.filter((p) => stars.get(p)! >= 0)
    // Дома гибнут одновременно: каждый успевает откликнуться на остальные, пока весь город ещё стоит.
    for (const p of alive) lastWords(w, p)
    for (const p of alive) fresh.set(settle(w, p, stars.get(p)! > 0, 'doom').uid, once.get(p) ?? 0)
    if (d.twist === 'drift') lost += drift(w, new Set(alive.filter((p) => !safe.get(p))), fresh)
  }
  if (d.twist === 'fold') fold(w, s.doom.crack!)

  for (const x of s.plots) x.shaft = false
  s.walls = []
  touch(w)
  if (fresh.size) emit(w, { type: 'layerSettled', era: s.epoch })
  if (finale) score(w, fresh)
  w.frozenLegends = null
  return lost
}

/** Лёгкие новые руины сдвигаются на участок вправо. Справа налево, чтобы ни одна не уплыла дважды. */
function drift(w: World, loose: ReadonlySet<number>, fresh: ReadonlyMap<number, number>): number {
  const { plots, width } = w.s
  let swept = 0
  for (let p = plots.length - 1; p >= 0; p--) {
    const r = plots[p]!.ruins.at(-1)
    if (!loose.has(p) || !r || !fresh.has(r.uid) || !['wood', 'bone'].includes(def(r).material)) continue
    plots[p]!.ruins = plots[p]!.ruins.slice(0, -1)
    if (p % width === width - 1) { swept++; emit(w, { type: 'ruinLost', plot: p, uid: r.uid, reason: 'swept' }); continue }
    plots[p + 1]!.ruins = [...plots[p + 1]!.ruins, r]
    emit(w, { type: 'drifted', uid: r.uid, from: p, to: p + 1 })
  }
  return swept
}

/** Участки слева от трещины отдают руины участкам справа. Общий столбец лежит по эпохам. */
function fold(w: World, crack: number) {
  const { plots, width } = w.s
  for (let p = crack; p < plots.length; p += width) {
    const a = plots[p]!, b = plots[p + 1]!
    if (!a.ruins.length) continue
    emit(w, { type: 'folded', from: p, to: p + 1, uids: a.ruins.map((r) => r.uid) })
    b.ruins = [...b.ruins, ...a.ruins].sort((x, y) => def(x).era - def(y).era)
    a.ruins = []
  }
}

/** Финал: новые руины ещё раз приносят славу, потом срабатывают руины с действием в финале. */
function score(w: World, fresh: ReadonlyMap<number, number>) {
  const s = w.s
  const gain = (plot: number, layer: number, n: number) => { if (n > 0) { s.glory += n; emit(w, { type: 'finaleScored', plot, layer, n, total: s.glory }) } }
  s.plots.forEach((x, p) => x.ruins.forEach((r, layer) => gain(p, layer, fresh.get(r.uid) ?? 0)))
  s.plots.forEach((x, p) => x.ruins.forEach((r, layer) => {
    const o = ruinOwner(p, layer, r, 1)
    for (const e of def(r).ruin.effects) if (e.on === 'finale') gain(p, layer, amount(w, e, p, o.item, o.star))
  }))
}

/** Нашествие приводит в новую эпоху случайную чужую традицию, даже закрытую. */
export function welcomeForeigners(w: World) {
  const s = w.s, next = BUILDINGS.filter((b) => b.era === s.epoch + 1 && b.tradition && !s.config.traditions.includes(b.tradition))
  const tribes = [...new Set(next.map((b) => b.tradition as TraditionId))]
  if (!tribes.length) return
  const tradition = pick(s.rng.doom as [number, number, number, number], tribes)
  s.foreign.push(...next.filter((b) => b.tradition === tradition).map((b) => b.id))
  emit(w, { type: 'foreignersCame', tradition })
}
