import { ASH_BONUS, LEGENDS, TIMES_MAX, WALL_POWER } from '../content/index.ts'
import type { Breakdown, Check, Count, Effect, Filter, LegendHint, Part, Ref } from './types.ts'
import { DEF, FIND, LAND, LEGEND, SET, def, empties, left, neighbors, onSide, sets, type Item, type World } from './world.ts'

// Счёт: метки, счётчики, постоянные прибавки и расчёт здания. Ничего не меняет.

const SIDES = ['back', 'right', 'front', 'left'] as const

/** Владелец эффекта. plot -1 у находки, пока она ни на кого не смотрит. item это здание или руина владельца. */
export interface Owner { from: Ref; plot: number; item: Item | null; star: boolean; ruin: boolean; times: number }

function passes(w: World, x: Item, f: Filter | undefined, top: Item | null, plot: number): boolean {
  if (!f) return true
  const d = def(x)
  if (f.occupation && d.occupation !== f.occupation) return false
  if (f.material && d.material !== f.material) return false
  if (f.tradition && d.tradition !== f.tradition) return false
  if (f.starred && !x.star) return false
  if (f.grown !== undefined && x.grown < f.grown) return false
  if (f.alone !== undefined && f.alone !== (neighbors(w, plot).length === 0)) return false
  if (f.bare && w.s.plots[plot]?.ruins.length) return false
  if (f.same) { const mine = top && def(top)[f.same]; if (!mine || mine !== d[f.same]) return false }
  return true
}

type Scope = Extract<Count, { of: unknown }>['of']
/** Обходит предметы счётчика. */
function visit(w: World, of: Scope, p: number, see: (x: Item, plot: number) => void) {
  const { plots, width } = w.s, here = plots[p], top = here?.building
  if (of === 'hill') { plots.forEach((q, i) => { for (const r of q.ruins) see(r, i) }); return }
  if (of === 'city') { plots.forEach((q, i) => { if (q.building) see(q.building, i) }); return }
  if (!here) return
  if (of === 'ruins' || of === 'column') for (const r of here.ruins) see(r, p)
  if ((of === 'top' || of === 'column') && top) see(top, p)
  if (of === 'neighbors') for (const q of neighbors(w, p)) see(plots[q]!.building!, q)
  if (of === 'row') for (let q = p - (p % width), end = q + width; q < end; q++) if (q !== p && plots[q]!.building) see(plots[q]!.building!, q)
}

export function count(w: World, c: Count, p: number, item: Item | null): number {
  const s = w.s
  if ('stat' in c) switch (c.stat) {
    case 'coins': return s.coins
    case 'finds': return s.finds.length
    case 'dug': return s.dug
    case 'epoch': return s.epoch
    case 'left': return left(w)
    case 'grown': return item?.grown ?? 0
    case 'base': { const b = s.plots[p]?.building; return b ? def(b).power * (b.star ? 2 : 1) : 0 }
    case 'age': return item ? s.epoch - def(item).era : 0
    case 'empty': return p < 0 ? 0 : empties(w, p)
    case 'legends': return legendCount(w)
    case 'stations': return s.plots.filter((q) => q.building?.station).length
    case 'walls': return s.walls.length
    case 'edge': return p < 0 ? 0 : SIDES.filter((side) => onSide(s, p, side)).length
    case 'raid': return s.raids.some((r) => r.generation === s.generation) ? 1 : 0
  }
  const top = s.plots[p]?.building ?? null, seen: unknown[] = []
  let n = 0
  visit(w, c.of, p, (x, q) => {
    if (!passes(w, x, c.is, top, q)) return
    if (c.distinct) { const tag = def(x)[c.distinct]; if (!seen.includes(tag)) { seen.push(tag); n++ } }
    else n += c.sum ? x.grown : 1
  })
  return n
}

export const holds = (w: World, list: readonly Check[] | undefined, p: number, item: Item | null) => {
  for (const k of list ?? []) { const v = count(w, k.count, p, item); if (v < (k.min ?? -Infinity) || v > (k.max ?? Infinity)) return false }
  return true
}

const SCALED = new Set<Effect['do']>(['power', 'bonus', 'grow', 'glory', 'coins'])
export function amount(w: World, e: Effect, p: number, item: Item | null, star: boolean): number {
  const n = e.per ? e.n * Math.min(e.max ?? Infinity, Math.floor(count(w, e.per, p, item) / (e.each ?? 1))) : e.n
  return star && !e.fixed && SCALED.has(e.do) ? n * 2 : n
}

/** Здания, которые получат действие. Шахта раздаёт соседям то, что руина даёт зданию сверху. */
export function targets(w: World, e: Effect, o: Owner): number[] {
  const { plots, width } = w.s, to = e.to ?? 'top', p = o.plot, top = plots[p]?.building ?? null
  let list: number[] = []
  if (to === 'city') plots.forEach((q, i) => { if (q.building) list.push(i) })
  else if (to === 'row') { for (let q = p - (p % width), end = q + width; q < end; q++) if (q !== p && plots[q]!.building) list.push(q) }
  else if (to === 'neighbors') list = [...neighbors(w, p)]
  else if (to === 'top' && top) list = o.ruin && plots[p]!.shaft ? [p, ...neighbors(w, p)] : [p]
  return e.only ? list.filter((q) => passes(w, plots[q]!.building!, e.only, top, q)) : list
}

// ───────── Легенды ─────────

const openLegends = (w: World) => { const list = w.s.config.legends; return list ? LEGENDS.filter((l) => list.includes(l.id)) : LEGENDS }
export const legendsAt = (w: World, p: number): readonly string[] => (w.memo.legends[p] ??= w.s.plots[p]!.building ? openLegends(w).filter((l) => holds(w, l.if, p, null)).map((l) => l.id) : [])
export const allLegends = (w: World) => w.s.plots.reduce((n, _, p) => n + legendsAt(w, p).length, 0)
const legendCount = (w: World) => w.frozenLegends ?? allLegends(w)
/** Легенды, до которых собрана половина или больше. */
export function hints(w: World, p: number): LegendHint[] {
  if (!w.s.plots[p]) return []
  return openLegends(w).flatMap((l) => {
    const main = l.if.find((c) => c.min !== undefined && 'of' in c.count)
    if (!main || !l.if.every((c) => c === main || holds(w, [c], p, null))) return []
    const have = count(w, main.count, p, null), need = main.min!
    return have < need && have * 2 >= need ? [{ id: l.id, have, need }] : []
  })
}

// ───────── Источники ─────────

/** Сколько раз ещё действует каждая руина столбца. Повтор дают здание, рельеф, легенды и находки, но не сами руины. */
export function echoes(w: World, p: number): number[] {
  const plot = w.s.plots[p]!, out = plot.ruins.map(() => 0), b = plot.building
  if (!b || !out.length) return out
  const add = (list: readonly Effect[], item: Item | null) => {
    for (const e of list) if (e.do === 'echo' && holds(w, e.if, p, item)) out.forEach((_, i) => { if (e.to === 'ruins' || i === out.length - 1) out[i]! += e.n })
  }
  add(def(b).effects, b)
  if (plot.terrain) add(LAND.get(plot.terrain)!.effects, null)
  for (const f of w.s.finds) add(FIND.get(f)!.effects, null)
  return out
}

/** Всё, что действует на участке, в порядке правил: рельеф, руины снизу вверх, легенды, здание. */
export function sources(w: World, p: number, see: (o: Owner, effects: readonly Effect[]) => void) {
  const plot = w.s.plots[p]!, b = plot.building
  if (!b) return
  if (plot.terrain) see({ from: { at: 'terrain', plot: p }, plot: p, item: null, star: false, ruin: false, times: 1 }, LAND.get(plot.terrain)!.effects)
  if (plot.ruins.length) { const again = echoes(w, p); plot.ruins.forEach((r, layer) => see(ruinOwner(p, layer, r, 1 + again[layer]!), def(r).ruin.effects)) }
  for (const id of legendsAt(w, p)) see({ from: { at: 'legend', plot: p, id }, plot: p, item: null, star: false, ruin: false, times: 1 }, LEGEND.get(id)!.effects)
  see(buildingOwner(p, b), def(b).effects)
}
export const buildingOwner = (p: number, b: Item): Owner => ({ from: { at: 'building', plot: p }, plot: p, item: b, star: b.star, ruin: false, times: 1 })
export const ruinOwner = (p: number, layer: number, r: Item, times: number): Owner => ({ from: { at: 'ruin', plot: p, layer }, plot: p, item: r, star: r.star, ruin: true, times })
/** Находки слева направо, потом собранные наборы. */
export function collection(w: World, plot: number, see: (o: Owner, effects: readonly Effect[]) => void) {
  w.s.finds.forEach((f, slot) => see({ from: { at: 'find', slot }, plot, item: null, star: false, ruin: false, times: 1 }, FIND.get(f)!.effects))
  for (const id of sets(w)) see({ from: { at: 'set', id }, plot, item: null, star: false, ruin: false, times: 1 }, SET.get(id)!.effects)
}

// ───────── Расчёт города ─────────

const STANDING = new Set<Effect['do']>(['power', 'bonus', 'repeat', 'fortify'])

/** Расчёт всех зданий по номерам участков. */
export function city(w: World): Breakdown[] {
  const { plots, walls } = w.s
  const rows = plots.map((q) => (q.building ? { parts: [] as Part[], power: 0, bonus: 0, repeat: 0, fortified: q.building.fortified } : null))
  const give = (q: number, verb: Effect['do'], n: number, from: Ref) => {
    const r = rows[q]!
    if (verb === 'fortify') { r.fortified = true; return }
    if (!n) return
    r[verb as Part['verb']] += n
    r.parts.push({ from, verb: verb as Part['verb'], n })
  }
  rows.forEach((row, p) => {
    if (!row) return
    sources(w, p, (o, effects) => {
      for (const e of effects) {
        if (e.on || !STANDING.has(e.do) || !holds(w, e.if, p, o.item)) continue
        const n = amount(w, e, p, o.item, o.star) * o.times
        for (const q of targets(w, e, o)) give(q, e.do, n, o.from)
      }
    })
    if (plots[p]!.ash) give(p, 'bonus', ASH_BONUS, { at: 'ash', plot: p })
    for (const side of walls) if (onSide(w.s, p, side)) give(p, 'power', WALL_POWER, { at: 'wall', side })
  })
  // Находка считает от того здания, на которое действует.
  collection(w, -1, (o, effects) => {
    for (const e of effects) {
      if (e.on || !STANDING.has(e.do)) continue
      for (const q of targets(w, e, o)) if (holds(w, e.if, q, null)) give(q, e.do, amount(w, e, q, null, false), o.from)
    }
  })
  return rows.flatMap((r, plot) => {
    if (!r) return []
    const b = plots[plot]!.building!, base = DEF.get(b.id)!.power * (b.star ? 2 : 1)
    const power = Math.max(0, base + b.grown + r.power), percent = Math.max(0, 100 + r.bonus)
    let times = Math.max(0, Math.min(TIMES_MAX, 1 + r.repeat))
    if (b.cursed) { r.parts.push({ from: { at: 'curse', plot }, verb: 'repeat', n: -times }); times = 0 }
    const once = Math.round((power * percent) / 100)
    return [{ plot, base, grown: b.grown, parts: r.parts, power, percent, times, once, glory: once * times, fortified: r.fortified }]
  })
}
