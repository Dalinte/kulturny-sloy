import { ERAS, FORTIFY_LEFT, HIRE } from '../content/index.ts'
import type { Command, EraWork, Refusal } from './types.ts'
import { city } from './count.ts'
import { fate } from './doom.ts'
import { way } from './fire.ts'
import { hasShop, left, rule, slots, type World } from './world.ts'

// Почему команда недоступна. Ничего не меняет.

export type Action = 'dig' | 'move' | 'refresh' | 'fortify' | 'capsule' | EraWork
const FREE = { dig: ['freeDigs', 'digs'], move: ['freeMoves', 'moves'], refresh: ['freeRefreshes', 'refreshes'] } as const
export const laborCost = (w: World, action: Action) => { const f = FREE[action as keyof typeof FREE]; return f && w.s.freeUsed[f[1]] < rule(w, f[0]) ? 0 : 1 }
export const freeKey = (action: Action) => FREE[action as keyof typeof FREE]?.[1]
export const hirePrice = (w: World) => HIRE.price + HIRE.step * w.s.hired

type Of<T extends Command['type']> = Extract<Command, { type: T }>
type Rules = { [T in Command['type']]: (w: World, c: Of<T>) => Refusal | null | false }

const labor = (w: World, a: Action): Refusal | false => laborCost(w, a) > w.s.labor && 'noLabor'
const late = (w: World): Refusal | false => left(w) > FORTIFY_LEFT && 'tooEarly'
const era = (w: World, work: EraWork): Refusal | false => ERAS[w.s.epoch - 1]!.work !== work && 'wrongEra'
const plot = (w: World, p: number) => w.s.plots[p]
const fortified = (w: World, p: number) => city(w).find((r) => r.plot === p)!.fortified

/** Правила команд. Первая причина из списка и есть ответ. */
const RULES: Rules = {
  build(w, c) {
    const tray = w.s.trays[c.tray], x = plot(w, c.plot)
    if (w.s.built) return 'alreadyBuilt'
    if (!tray || !x) return 'badIndex'
    if (way(w, tray.id, x)) return null
    return x.building!.id === tray.id ? 'hasStar' : 'plotTaken'
  },
  dig(w, c) { const x = plot(w, c.plot); return !x ? 'badIndex' : x.building ? 'buildingAbove' : !x.ruins.length ? 'noRuin' : labor(w, 'dig') },
  takeFind(w, c) {
    const { choice, finds } = w.s
    if (!choice) return 'wrongPhase'
    if (c.index === null) return null
    if (!choice.options[c.index]) return 'badIndex'
    return finds.length >= slots(w) && !finds[c.replace ?? -1] && 'showcaseFull'
  },
  sellFind: (w, c) => !w.s.finds[c.slot] && 'badIndex',
  move(w, c) { const a = plot(w, c.from), b = plot(w, c.to); return !a || !b ? 'badIndex' : c.from === c.to ? 'samePlace' : !a.building ? 'plotEmpty' : b.building ? 'plotTaken' : labor(w, 'move') },
  refresh: (w) => (w.s.built ? 'alreadyBuilt' : labor(w, 'refresh')),
  fortify(w, c) { const x = plot(w, c.plot); return !x ? 'badIndex' : !x.building ? 'plotEmpty' : late(w) || (fortified(w, c.plot) ? 'alreadyDone' : labor(w, 'fortify')) },
  capsule(w, c) {
    const x = plot(w, c.plot)
    if (!w.s.config.features.includes('capsule')) return 'locked'
    if (!x) return 'badIndex'
    if (!x.building) return 'plotEmpty'
    if (w.s.capsuled) return 'alreadyDone'
    // Звезда и так доживёт: капсула пропала бы зря.
    return late(w) || (x.building.star && fate(w, c.plot, fortified(w, c.plot), false) > 0 ? 'hasStar' : labor(w, 'capsule'))
  },
  hire: (w) => (!hasShop(w) ? 'locked' : w.s.coins < hirePrice(w) && 'noCoins'),
  wall: (w, c) => era(w, 'wall') || (w.s.walls.includes(c.side) ? 'alreadyDone' : labor(w, 'wall')),
  station(w, c) { const x = plot(w, c.plot); return era(w, 'station') || (!x ? 'badIndex' : !x.building ? 'plotEmpty' : x.building.station ? 'alreadyDone' : labor(w, 'station')) },
  shaft(w, c) { const x = plot(w, c.plot); return era(w, 'shaft') || (!x ? 'badIndex' : !x.ruins.length ? 'noRuin' : x.shaft ? 'alreadyDone' : labor(w, 'shaft')) },
  endGeneration: () => null,
  summon: (w) => w.s.glory < w.s.goal && 'goalNotReached',
  chooseOmen: (w, c) => !w.s.omens?.[c.index] && 'badIndex',
  buy(w, c) {
    const x = w.s.shop!.items[c.item]
    if (!x) return 'badIndex'
    if (x.kind === 'restore') { const top = plot(w, c.plot ?? -1)?.ruins.at(-1); if (c.plot === undefined || !plot(w, c.plot)) return 'badIndex'; if (!top) return 'noRuin'; if (top.star) return 'hasStar' }
    else if (x.sold) return 'sold'
    if (w.s.coins < x.price) return 'noCoins'
    return x.kind === 'find' && w.s.finds.length >= slots(w) && 'showcaseFull'
  },
  refreshShop: (w) => w.s.coins < w.s.shop!.refreshPrice && 'noCoins',
  leaveShop: () => null,
}
const PHASE: Partial<Record<Command['type'], readonly string[]>> = { takeFind: ['build', 'omen', 'shop'], sellFind: ['build', 'shop'], chooseOmen: ['omen'], buy: ['shop'], refreshShop: ['shop'], leaveShop: ['shop'] }

export function check(w: World, c: Command): Refusal | null {
  if (!(PHASE[c.type] ?? ['build']).includes(w.s.phase)) return 'wrongPhase'
  if (w.s.choice && c.type !== 'takeFind') return 'chooseFindFirst'
  return (RULES[c.type] as (w: World, c: Command) => Refusal | null | false)(w, c) || null
}
