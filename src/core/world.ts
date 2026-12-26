import { BUILDINGS, DOOMS, EXHIBITS, FINDS, FIND_SETS, HILLS, LEGENDS, PACE, RULES, STEPS, TERRAIN } from '../content/index.ts'
import type { Building, BuildingDef, Effect, GameEvent, GameState, RuleKey, Side } from './types.ts'

// Рабочая копия забега: команда меняет её на месте, наружу уходит новое состояние. Входное состояние не меняется никогда.

export type Mut<T> = { -readonly [K in keyof T]: Mut<T[K]> }
export type Draft = Mut<GameState>
/** Здание или руина: то, что считают эффекты. */
export type Item = Pick<Building, 'id' | 'star' | 'grown'>

const index = <T extends { id: string }>(list: readonly T[]) => new Map<string, T>(list.map((x) => [x.id, x]))
export const DEF = index(BUILDINGS), FIND = index(FINDS), SET = index(FIND_SETS), LEGEND = index(LEGENDS), LAND = index(TERRAIN), DOOM = index(DOOMS), HILL = index(HILLS), EXHIBIT = index(EXHIBITS)
export const SIDES: readonly Side[] = ['back', 'right', 'front', 'left']
export const def = (x: Item): BuildingDef => DEF.get(x.id)!

type Bare = GameEvent extends infer E ? (E extends GameEvent ? Omit<E, 't'> : never) : never
export interface World {
  s: Draft
  /** null: расчёт без журнала, для прогноза и ботов. */
  log: Bare[] | null
  /** Всё, что выводится из состояния. Сбрасывает touch. */
  memo: { rules: Partial<Record<RuleKey, number>>; near: (number[] | undefined)[]; legends: (string[] | undefined)[]; sets: string[] | null }
  /** Число легенд на миг катастрофы: в финале городов уже нет, а легенды ещё считаются. */
  frozenLegends: number | null
}

const fresh = (): World['memo'] => ({ rules: {}, near: [], legends: [], sets: null })
/** Руины не меняются на месте: их список всегда заменяют новым. Поэтому сами руины не копируются. */
export function open(state: GameState, log = true): World {
  const s = {
    ...state,
    plots: state.plots.map((p) => ({ ...p, building: p.building && { ...p.building } })),
    rng: Object.fromEntries(Object.entries(state.rng).map(([k, r]) => [k, [...r]])),
    history: [...state.history], freeUsed: { ...state.freeUsed }, bag: [...state.bag], raids: [...state.raids], walls: [...state.walls],
    finds: [...state.finds], seenFinds: [...state.seenFinds], choice: state.choice && { ...state.choice }, foreign: [...state.foreign], projects: [...state.projects],
    shop: state.shop && { ...state.shop, items: state.shop.items.map((x) => ({ ...x })) }, stats: { ...state.stats, legends: [...state.stats.legends] },
  } as unknown as Draft
  return { s, log: log ? [] : null, memo: fresh(), frozenLegends: null }
}
/** Обязательно после любой перемены в зданиях, руинах, рельефе, станциях, находках и поколении. */
export const touch = (w: World) => { w.memo = fresh() }
export const emit = (w: World, e: Bare) => { w.log?.push(e) }

// ───────── Правила забега ─────────

export const setsOf = (finds: readonly string[]) => FIND_SETS.filter((s) => FINDS.every((f) => f.set !== s.id || finds.includes(f.id))).map((s) => s.id)
export const sets = (w: World) => (w.memo.sets ??= setsOf(w.s.finds))

export function rule(w: World, key: RuleKey): number {
  const known = w.memo.rules[key]
  if (known !== undefined) return known
  const s = w.s, has = (f: string) => (s.config.features as readonly string[]).includes(f)
  let v = key === 'generations' ? HILL.get(s.config.hill)!.generations : RULES[key]
  const add = (list: readonly Effect[] | undefined) => { for (const e of list ?? []) if (e.do === 'rule' && e.rule === key) v += e.n }
  for (const x of s.config.exhibits) add(EXHIBIT.get(x)?.effects)
  for (const x of STEPS) if (x.step <= s.config.step) add(x.effects)
  for (const f of s.finds) add(FIND.get(f)!.effects)
  for (const x of sets(w)) add(SET.get(x)!.effects)
  for (const p of s.plots) if (p.building) add(def(p.building).effects)
  if (key === 'giftChance' && !has('gifts')) v = 0
  if ((key === 'laborCoins' || key === 'startCoins') && !has('shop')) v = 0
  v = Math.max(key === 'generations' || key === 'trays' ? 1 : key === 'slots' ? -9 : 0, v)
  return (w.memo.rules[key] = v)
}
export const left = (w: World) => Math.max(0, rule(w, 'generations') - w.s.generation)
/** Даже на пятой ступени одно место в витрине есть всегда. */
export const slots = (w: World) => Math.max(1, w.s.epoch + rule(w, 'slots'))
export const hasShop = (w: World) => w.s.config.features.includes('shop')

// ───────── Холм ─────────

const grids = new Map<string, readonly (readonly number[])[]>()
function grid(W: number, H: number, diagonal: boolean) {
  const key = `${W}x${H}${diagonal}`
  let g = grids.get(key)
  if (!g) {
    g = Array.from({ length: W * H }, (_, p) => {
      const out: number[] = []
      for (let q = 0; q < W * H; q++) {
        const dx = Math.abs((q % W) - (p % W)), dy = Math.abs(Math.floor(q / W) - Math.floor(p / W))
        if (diagonal ? Math.max(dx, dy) === 1 : dx + dy === 1) out.push(q)
      }
      return out
    })
    grids.set(key, g)
  }
  return g
}
const beside = (w: World, p: number) => grid(w.s.width, w.s.height, rule(w, 'diagonal') > 0)[p]!
const isolated = (w: World, p: number) => { const t = w.s.plots[p]!.terrain; return t !== null && LAND.get(t)!.isolated === true }

/** Соседи здания на участке p по номерам: вплотную и через станции. Обрыв не соседствует вплотную, но станция достаёт и до него. */
export function neighbors(w: World, p: number): readonly number[] {
  const known = w.memo.near[p]
  if (known) return known
  const { plots } = w.s, out = isolated(w, p) ? [] : beside(w, p).filter((q) => plots[q]!.building && !isolated(w, q))
  if (plots[p]!.building?.station) {
    plots.forEach((x, q) => { if (q !== p && x.building?.station && !out.includes(q)) out.push(q) })
    out.sort((a, b) => a - b)
  }
  return (w.memo.near[p] = out)
}
export const empties = (w: World, p: number) => (isolated(w, p) ? beside(w, p).length : beside(w, p).filter((q) => !w.s.plots[q]!.building).length)
export const onSide = (s: { width: number; height: number }, p: number, side: Side) => {
  const x = p % s.width, y = Math.floor(p / s.width)
  return side === 'back' ? y === 0 : side === 'front' ? y === s.height - 1 : side === 'left' ? x === 0 : x === s.width - 1
}

export const newBuilding = (w: World, id: string, star: boolean): Mut<Building> => ({ uid: w.s.nextUid++, id, star, grown: 0, fortified: false, capsule: false, station: false, cursed: false })

// ───────── Темп журнала ─────────

type Kind = GameEvent['type']
const EFFECT = new Set<Kind>(['grew', 'starred', 'gloryGained', 'coinsChanged', 'laborGained', 'legendFormed', 'legendBroken', 'stationed', 'setCompleted', 'findSold'])
const STEP: Partial<Record<Kind, number>> = {
  built: PACE.build, upgraded: PACE.build, moved: PACE.build, fortified: PACE.build, capsuled: PACE.build, walled: PACE.build, shafted: PACE.build, dug: PACE.build,
  buried: PACE.bury, buildingLost: PACE.bury, ruinLost: PACE.bury, drifted: PACE.bury, folded: PACE.bury, ashed: PACE.bury,
  cityScored: PACE.city, raided: PACE.raid, doomStruck: PACE.doom, layerSettled: PACE.settle, cursed: PACE.settle, cratered: PACE.settle, foreignersCame: PACE.effect, finaleScored: PACE.finale,
}
/** Ставит событиям время. Длинное поколение считается вдвое быстрее, чтобы игрок не ждал. */
export function timeline(log: readonly Bare[]): { events: GameEvent[]; duration: number } {
  const quick = (e: Bare) => e.type === 'scored' || EFFECT.has(e.type)
  const rate = log.filter(quick).length > 20 ? 0.5 : 1
  let ms = 0
  const events = log.map((e) => {
    const t = ms / 1000
    ms += 1000 * (e.type === 'scored' ? (e.time > 1 ? PACE.repeat : PACE.score) * rate : EFFECT.has(e.type) ? PACE.effect * rate : STEP[e.type] ?? 0)
    ms = Math.round(ms)
    return { ...e, t } as GameEvent
  })
  return { events, duration: ms / 1000 }
}
