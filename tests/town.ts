import { BUILDINGS } from '../src/content/index.ts'
import { legendsAt } from '../src/core/count.ts'
import { core } from '../src/core/index.ts'
import type { Building, GameState, Plot, Ruin, RunConfig, Side, TerrainId } from '../src/core/types.ts'
import { open } from '../src/core/world.ts'

export const CONFIG: RunConfig = {
  seed: 'проверка', hill: 'ore', step: 0, traditions: ['priests', 'smiths'], features: ['gifts', 'shop', 'omens', 'restore', 'projects', 'capsule'],
  dooms: ['fire', 'eruption', 'flood', 'invasion', 'quake', 'plague', 'meteor'], finds: ['stoneVenus', 'bellows', 'ancestorSkull', 'trowel', 'mosaic', 'amber'], exhibits: [],
}
interface Plan extends Partial<Omit<GameState, 'config' | 'plots'>> {
  hill?: string
  walls?: readonly Side[]
  /** Столбец снизу вверх: 'totem' руина, '^temple' здание сверху, '*' звезда, '+7' рост, '!' станция. */
  at: Record<number, readonly string[]>
  land?: Record<number, TerrainId>
  shafts?: readonly number[]
  config?: Partial<RunConfig>
}
/** Готовый город для проверки одного правила. Рельефа нет, если его не попросили. */
export function town({ hill = 'ore', at, land = {}, shafts = [], config, ...rest }: Plan): GameState {
  const base = core.createRun({ ...CONFIG, hill, ...config }).state
  let uid = 100
  const plots = base.plots.map((_, p): Plot => {
    const ruins: Ruin[] = []
    let building: Building | null = null
    for (const word of at[p] ?? []) {
      const id = /[a-zA-Z]+/.exec(word)![0], star = word.includes('*'), grown = Number(/\+(\d+)/.exec(word)?.[1] ?? 0)
      if (!BUILDINGS.some((b) => b.id === id)) throw new Error(`Нет здания ${id}`)
      if (word.startsWith('^')) building = { uid: uid++, id, star, grown, fortified: false, capsule: false, station: word.includes('!'), cursed: word.includes('?') }
      else ruins.push({ uid: uid++, id, star, grown })
    }
    return { terrain: land[p] ?? null, ash: false, shaft: shafts.includes(p), ruins, building }
  })
  const state: GameState = { ...base, coins: 0, trays: [], glory: 0, goal: 1, raids: [], nextUid: uid, ...rest, plots }, w = open(state, false)
  return { ...state, legends: Object.fromEntries(plots.map((_, p) => [p, legendsAt(w, p)] as const).filter(([, list]) => list.length)) }
}
