import { DIG_CHOICE_MAX, DIG_EMPTY_COINS } from '../content/index.ts'
import type { Aftermath, Applied, Breakdown, Command, Core, Fate, Forecast, GameState, LegendId } from './types.ts'
import { check, freeKey, hirePrice, laborCost, type Action } from './check.ts'
import { city, hints } from './count.ts'
import { strike } from './doom.ts'
import { addCoins, addLabor, build, digUp, offerFinds, sellFind, syncLegends, takeFind } from './fire.ts'
import { chooseOmen, closeGeneration, emptyRun, endGeneration, nextDoom, offer, planRaids, reprice, startEpoch, stock } from './run.ts'
import { def, emit, open, rule, slots, timeline, touch, type World } from './world.ts'

type Of<T extends Command['type']> = Extract<Command, { type: T }>
type Moves = { [T in Command['type']]: (w: World, c: Of<T>) => void }

function spend(w: World, action: Action) {
  const n = laborCost(w, action), key = freeKey(action)
  if (key) w.s.freeUsed[key]++
  if (!n) return
  w.s.labor -= n
  emit(w, { type: 'laborSpent', n, left: w.s.labor })
}

/** Что делает каждая команда. Проверки уже прошли. */
const MOVES: Moves = {
  build(w, c) {
    const { id, gift } = w.s.trays[c.tray]!
    w.s.built = true
    w.s.trays = []
    build(w, id, gift, c.plot)
  },
  dig(w, c) {
    spend(w, 'dig')
    const ruin = w.s.plots[c.plot]!.ruins.at(-1)!, age = w.s.epoch - def(ruin).era
    digUp(w, c.plot, Math.max(1, Math.min(DIG_CHOICE_MAX, age)) + rule(w, 'findChoice'), DIG_EMPTY_COINS)
  },
  takeFind(w, c) {
    const { options, more } = w.s.choice!
    w.s.choice = null
    if (c.index === null) addCoins(w, DIG_EMPTY_COINS, 'sale')
    else takeFind(w, options[c.index]!, c.replace)
    if (more && !offerFinds(w, more, 'effect')) addCoins(w, DIG_EMPTY_COINS, 'effect')
  },
  sellFind: (w, c) => sellFind(w, c.slot),
  move(w, c) {
    spend(w, 'move')
    const { plots } = w.s
    plots[c.to]!.building = plots[c.from]!.building
    plots[c.from]!.building = null
    w.s.stats.moved++
    touch(w)
    emit(w, { type: 'moved', from: c.from, to: c.to })
  },
  refresh(w) { spend(w, 'refresh'); offer(w, 'refresh') },
  fortify(w, c) { spend(w, 'fortify'); w.s.plots[c.plot]!.building!.fortified = true; emit(w, { type: 'fortified', plot: c.plot }) },
  capsule(w, c) { spend(w, 'capsule'); w.s.capsuled = true; w.s.plots[c.plot]!.building!.capsule = true; emit(w, { type: 'capsuled', plot: c.plot }) },
  hire(w) {
    const coins = hirePrice(w)
    addCoins(w, -coins, 'hire')
    w.s.hired++
    emit(w, { type: 'hired', coins })
    addLabor(w, 1)
  },
  wall(w, c) { spend(w, 'wall'); w.s.walls.push(c.side); emit(w, { type: 'walled', side: c.side }) },
  station(w, c) { spend(w, 'station'); w.s.plots[c.plot]!.building!.station = true; touch(w); emit(w, { type: 'stationed', plots: [c.plot] }) },
  shaft(w, c) { spend(w, 'shaft'); w.s.plots[c.plot]!.shaft = true; touch(w); emit(w, { type: 'shafted', plot: c.plot }) },
  endGeneration: (w) => endGeneration(w, false),
  summon: (w) => endGeneration(w, true),
  chooseOmen: (w, c) => chooseOmen(w, c.index),
  buy(w, c) {
    const shop = w.s.shop!, x = shop.items[c.item]!
    addCoins(w, -x.price, 'purchase')
    if (x.kind === 'restore') {
      const plot = w.s.plots[c.plot!]!, layer = plot.ruins.length - 1
      plot.ruins = plot.ruins.map((r, i) => (i === layer ? { ...r, star: true } : r))
      shop.restored++
      touch(w)
      emit(w, { type: 'starred', target: { at: 'ruin', plot: c.plot!, layer }, from: null })
    } else {
      x.sold = true
      if (x.kind === 'find') { w.s.seenFinds.push(x.id); takeFind(w, x.id) } else { w.s.foreign.push(x.id); w.s.projects.push(x.id) }
    }
  },
  refreshShop(w) {
    const shop = w.s.shop!
    addCoins(w, -shop.refreshPrice, 'purchase')
    shop.refreshed++
    stock(w)
    emit(w, { type: 'shopOpened', shop: { ...shop, items: shop.items.map((x) => ({ ...x })) } })
  },
  leaveShop: startEpoch,
}

/** Выполняет команду в рабочей копии. Проверку делает тот, кто вызвал. */
export function perform(w: World, c: Command) {
  ;(MOVES[c.type] as (w: World, c: Command) => void)(w, c)
  if (w.s.phase === 'build') { planRaids(w); syncLegends(w) }
  if (w.s.shop) reprice(w)
}
const done = (w: World): Applied => ({ state: w.s as unknown as GameState, ...timeline(w.log!) })

/** Чем кончится поколение, если больше ничего не делать. Считается один раз на состояние: мышь спрашивает прогноз часто. doom считаем, только когда спросят. */
interface Evening { glory: number; w: World; rows: readonly Breakdown[]; doom: Aftermath | null }
const evenings = new WeakMap<object, Evening>()
export function evening(state: GameState): Evening {
  let e = evenings.get(state)
  if (!e) {
    const w = open(state, false), { rows, robbed } = closeGeneration(w)
    e = { glory: w.s.glory - state.glory, w, rows: rows.map((r) => (robbed.includes(r.plot) ? { ...r, glory: 0, robbed: true } : r)), doom: null }
    evenings.set(state, e)
  }
  return e
}

/** Команды, которые ничего не меняют в этом поколении или открывают случайное: их итог до клика не показываем. */
const BLIND = new Set<Command['type']>(['endGeneration', 'summon', 'refresh', 'chooseOmen', 'refreshShop', 'leaveShop'])

function forecast(state: GameState, command: Command): Forecast {
  if (state.phase !== 'build') return { before: 0, after: 0, glory: 0, coins: 0, changes: [], legends: [], parts: [] }
  const now = evening(state)
  if (BLIND.has(command.type)) return { before: now.glory, after: now.glory, glory: 0, coins: 0, changes: [], legends: [], parts: [] }
  const w = open(state, false)
  perform(w, command)
  const next = w.s as unknown as GameState, then = evening(next)
  const [was, will] = [now, then].map((e) => new Map(e.rows.map((r) => [r.plot, r.glory]))) as [Map<number, number>, Map<number, number>]
  const changes = state.plots.flatMap((_, plot) => { const before = was.get(plot) ?? 0, after = will.get(plot) ?? 0; return before === after ? [] : [{ plot, before, after }] })
  const legends = state.plots.flatMap((_, plot) => {
    const a: readonly LegendId[] = state.legends[plot] ?? [], b: readonly LegendId[] = next.legends[plot] ?? []
    return [...b.filter((id) => !a.includes(id)).map((id) => ({ plot, id, formed: true })), ...a.filter((id) => !b.includes(id)).map((id) => ({ plot, id, formed: false }))]
  })
  const target = 'to' in command ? command.to : 'plot' in command ? command.plot : undefined
  return { before: now.glory, after: then.glory, glory: next.glory - state.glory, coins: next.coins - state.coins, changes, legends, parts: then.rows.find((r) => r.plot === target)?.parts ?? [] }
}

function aftermath(state: GameState, command?: Command): Aftermath {
  if (state.phase !== 'build') return { glory: 0, fates: {} }
  let s = state
  if (command) { const w = open(state, false); perform(w, command); s = w.s as unknown as GameState }
  const e = evening(s)
  if (e.doom) return e.doom
  // Катастрофу проигрываем на копии с журналом: из него видно, что стало с каждым домом.
  const w = open(e.w.s as unknown as GameState), fates: Record<number, Fate> = {}
  strike(w, e.rows, false)
  for (const x of w.log!) {
    if (x.type === 'buildingLost') fates[x.plot] = 'lost'
    if (x.type === 'buried' && x.reason === 'doom') fates[x.plot] = x.ruin.star ? 'star' : 'ruin'
    // Лёгкую руину у правого края уносит потоп.
    if (x.type === 'ruinLost' && x.reason === 'swept') fates[x.plot] = 'lost'
    if (x.type === 'cursed') for (const p of x.plots) fates[p] = 'cursed'
  }
  return (e.doom = { glory: w.s.glory - e.w.s.glory, fates })
}

const look = (state: GameState) => open(state, false)

export const core: Core = {
  createRun(config) {
    const w = open(emptyRun(config))
    w.s.coins = rule(w, 'startCoins')
    w.s.doom = nextDoom(w)
    startEpoch(w)
    return done(w)
  },
  check: (state, command) => check(look(state), command),
  apply(state, command) {
    const w = open(state), reason = check(w, command)
    if (reason) throw new Error(`Команда ${command.type} недоступна: ${reason}`)
    perform(w, command)
    return done(w)
  },
  forecast,
  aftermath,
  city: (state) => (state.phase === 'build' ? evening(state).rows : city(look(state))),
  hints: (state, plot) => hints(look(state), plot),
  rule: (state, key) => rule(look(state), key),
  laborCost: (state, action) => laborCost(look(state), action),
  hirePrice: (state) => hirePrice(look(state)),
  slots: (state) => slots(look(state)),
}
