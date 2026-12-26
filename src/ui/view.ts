import { ERAS } from '../content/index.ts'
import type { Game } from '../app/contract.ts'
import type { DoomPlan, Era, FindId, GameEvent, GameState, Raid, Side, Tray } from '../core/types.ts'

// То, что показывают предметы стола. Пока журнал идёт, числа приходят из событий: новое состояние
// уже посчитано, но игрок его ещё не видел. Журнал кончился: всё снова берётся из состояния.
export interface View {
  epoch: Era
  epochs: Era
  generation: number
  generations: number
  glory: number
  goal: number
  coins: number
  labor: number
  built: boolean
  trays: readonly Tray[]
  finds: readonly FindId[]
  slots: number
  doom: DoomPlan
  raids: readonly Raid[]
  walls: readonly Side[]
  hired: number
}

/** Мест в витрине: номер эпохи с поправками, но не меньше одного. Так же считает ядро. */
export const slotsOf = (game: Game, s: GameState) => Math.max(1, s.epoch + game.core.rule(s, 'slots'))

export function viewOf(game: Game, s: GameState): View {
  return {
    epoch: s.epoch, epochs: s.epochs, generation: s.generation, generations: game.core.rule(s, 'generations'),
    glory: s.glory, goal: s.goal, coins: s.coins, labor: s.labor, built: s.built, trays: s.trays, finds: s.finds,
    slots: slotsOf(game, s), doom: s.doom, raids: s.raids, walls: s.walls, hired: s.hired,
  }
}

/** Меняет показанные числа по событию. Возвращает true, если что-то изменилось. */
export function patch(v: View, e: GameEvent): boolean {
  switch (e.type) {
    case 'built': case 'upgraded': v.built = true; v.trays = []; return true
    case 'laborSpent': v.labor = e.left; return true
    case 'laborGained': v.labor = e.total; return true
    case 'coinsChanged': v.coins = e.total; return true
    case 'hired': v.hired++; return true
    case 'gloryGained': case 'scored': case 'cityScored': case 'finaleScored': v.glory = e.total; return true
    case 'offered': v.trays = e.trays; v.built = false; return true
    case 'walled': v.walls = [...v.walls, e.side]; return true
    case 'findTaken': v.finds = Object.assign([...v.finds], { [e.slot]: e.id }); return true
    case 'findSold': v.finds = v.finds.filter((x) => x !== e.id); return true
    case 'generationStarted': v.generation = e.generation; v.generations = e.generation + e.left; v.built = false; v.hired = 0; v.trays = []; v.labor = 0; return true
    case 'epochStarted': Object.assign(v, { epoch: e.epoch, goal: e.goal, glory: 0, doom: e.doom, raids: e.raids, walls: [], generation: 1 }); return true
    default: return false
  }
}

export const eraName = (n: Era) => ERAS[n - 1]!.name
