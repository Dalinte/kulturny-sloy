import assert from 'node:assert/strict'
import { DOOMS, EXHIBITS, FINDS, HILLS, TRADITIONS } from '../src/content/index.ts'
import { core } from '../src/core/index.ts'
import { int, makeRng, pick, rand, type RngState } from '../src/core/rng.ts'
import type { Applied, Command, GameState, RunConfig, Side } from '../src/core/types.ts'

// Случайные законные забеги: ход выбирает не бот, а кубик, поэтому встречаются и нелепые города.

const OPEN = TRADITIONS.map((t) => t.id)
const freeze = <T>(x: T): T => { if (x && typeof x === 'object' && !Object.isFrozen(x)) { Object.freeze(x); Object.values(x).forEach(freeze) } return x }

function config(seed: string, r: RngState): RunConfig {
  const a = int(r, 0, OPEN.length - 1), b = (a + int(r, 1, OPEN.length - 1)) % OPEN.length
  return {
    seed, hill: pick(r, HILLS).id, step: int(r, 0, 5), traditions: [OPEN[a]!, OPEN[b]!], features: ['gifts', 'shop', 'omens', 'restore', 'projects', 'capsule'].filter(() => rand(r) < 0.85) as RunConfig['features'],
    dooms: DOOMS.map((d) => d.id), finds: FINDS.map((f) => f.id), exhibits: EXHIBITS.filter((x) => x.effects && rand(r) < 0.5).map((x) => x.id),
    // Цель в один процент: до последней эпохи доходит почти каждый забег.
    script: { goal: 1, dooms: [], offers: [] },
  }
}
const SIDES: readonly Side[] = ['back', 'right', 'front', 'left']
const KINDS = ['build', 'build', 'build', 'build', 'dig', 'dig', 'move', 'refresh', 'fortify', 'capsule', 'hire', 'wall', 'station', 'shaft', 'sellFind', 'summon'] as const

function guess(s: GameState, r: RngState): Command {
  const plot = int(r, 0, s.plots.length - 1)
  if (s.choice) return { type: 'takeFind', index: rand(r) < 0.1 ? null : int(r, 0, s.choice.options.length - 1), ...(s.finds.length >= core.slots(s) && { replace: int(r, 0, s.finds.length - 1) }) }
  if (s.phase === 'omen') return { type: 'chooseOmen', index: int(r, 0, s.omens!.length - 1) }
  if (s.phase === 'shop') return rand(r) < 0.6 ? { type: 'buy', item: int(r, 0, s.shop!.items.length), plot } : rand(r) < 0.3 ? { type: 'refreshShop' } : { type: 'leaveShop' }
  const type = pick(r, KINDS)
  if (type === 'build') return { type, plot, tray: int(r, 0, 3) }
  if (type === 'move') return { type, from: plot, to: int(r, 0, s.plots.length - 1) }
  if (type === 'sellFind') return { type, slot: int(r, 0, 5) }
  if (type === 'wall') return { type, side: pick(r, SIDES) }
  if (type === 'refresh' || type === 'hire') return { type }
  if (type === 'summon') return rand(r) < 0.1 ? { type } : { type: 'endGeneration' }
  return { type, plot }
}

/** Целые конечные числа, разные номера предметов, счётчики в своих границах. */
function sound(s: GameState) {
  const uids = s.plots.flatMap((p) => [...p.ruins.map((x) => x.uid), ...(p.building ? [p.building.uid] : [])])
  assert.equal(new Set(uids).size, uids.length, 'номер предмета повторился')
  assert.ok(uids.every((u) => u < s.nextUid))
  JSON.stringify(s, (key, v) => { if (typeof v === 'number') assert.ok(Number.isSafeInteger(v), `${key}: ${v}`); assert.notEqual(v, undefined, key); return v })
  assert.ok(s.coins >= 0 && s.labor >= 0 && s.glory >= 0)
  assert.ok(s.finds.length <= core.slots(s))
  assert.equal(new Set(s.finds).size, s.finds.length)
  assert.equal(new Set(s.trays.map((t) => t.id)).size, s.trays.length)
}

/** Журнал сам приводит числа экрана к новому состоянию: по нему живут счётчики, пока идёт показ. */
function honest(before: GameState, { state, events, duration }: Applied) {
  let coins = before.coins, labor = before.labor, glory = before.glory, t = 0
  for (const e of events) {
    assert.ok(e.t >= t, 'время идёт назад')
    t = e.t
    if (e.type === 'coinsChanged') { coins += e.n; assert.equal(e.total, coins) }
    if (e.type === 'laborSpent') { labor -= e.n; assert.equal(e.left, labor) }
    if (e.type === 'generationStarted') labor = 0
    if (e.type === 'laborGained') { labor += e.n; assert.equal(e.total, labor) }
    if (e.type === 'epochStarted') glory = 0
    if (e.type === 'scored' || e.type === 'gloryGained' || e.type === 'finaleScored') { glory += e.n; assert.equal(e.total, glory) }
  }
  assert.ok(duration >= t)
  assert.deepEqual([coins, glory], [state.coins, state.glory])
  if (state.phase === 'build') assert.equal(labor, state.labor)
}

/** Прогноз против настоящего хода: сразу после команды поколение кончается. */
function truthful(s: GameState, c: Command) {
  const f = core.forecast(s, c), after = core.apply(s, c).state
  if (f.before === f.after && ['endGeneration', 'summon', 'refresh', 'takeFind'].includes(c.type)) return false
  assert.deepEqual([f.glory, f.coins], [after.glory - s.glory, after.coins - s.coins])
  if (after.choice) return false
  const evening = core.apply(after, { type: 'endGeneration' }).events, end = evening.findIndex((e) => e.type === 'cityScored')
  const glory = (from: number, to?: number) => evening.slice(from, to).reduce((n, e) => n + (e.type === 'scored' || e.type === 'gloryGained' || e.type === 'finaleScored' ? e.n : 0), 0)
  assert.equal(f.after, glory(0, end), JSON.stringify(c))
  // Расчёт города и слава катастрофы сходятся с тем, что покажет журнал.
  const scored = new Map<number, number>()
  for (const e of evening.slice(0, end)) if (e.type === 'scored' && e.n > 0) scored.set(e.plot, (scored.get(e.plot) ?? 0) + e.n)
  assert.deepEqual(core.city(after).filter((r) => r.glory > 0).map((r) => [r.plot, r.glory]), [...scored])
  const over = evening.findIndex((e) => e.type === 'epochEnded')
  if (over >= 0) {
    // Судьба домов: погибшие, руины со звездой и без, проклятые дома чумы.
    const fates: Record<number, string> = {}
    for (const e of evening.slice(end, over)) {
      if (e.type === 'buildingLost') fates[e.plot] = 'lost'
      if (e.type === 'buried' && e.reason === 'doom') fates[e.plot] = e.ruin.star ? 'star' : 'ruin'
      if (e.type === 'ruinLost' && e.reason === 'swept') fates[e.plot] = 'lost'
      if (e.type === 'cursed') for (const p of e.plots) fates[p] = 'cursed'
    }
    const want = { glory: glory(end, over), fates }
    assert.deepEqual([core.aftermath(after), core.aftermath(s, c)], [want, want])
    assert.deepEqual(Object.keys(fates), after.plots.flatMap((p, i) => (p.building ? [String(i)] : [])))
  }
  return true
}

/** Один забег. Возвращает команды и итог. */
export function wander(seed: string): { commands: Command[]; state: GameState; forecasts: number; epochs: number } {
  const r = makeRng(seed, 'кубик'), commands: Command[] = []
  let state = core.createRun(config(seed, r)).state, forecasts = 0
  for (let step = 0; state.phase !== 'won' && state.phase !== 'lost'; step++) {
    assert.ok(step < 4000, 'забег не кончается')
    let c: Command = guess(state, r)
    // Кубик долго не попадает в разрешённое: завершаем поколение.
    for (let k = 0; core.check(state, c); k++) c = k > 12 ? (state.phase === 'shop' ? { type: 'leaveShop' } : { type: 'endGeneration' }) : guess(state, r)
    if (rand(r) < 0.12) state = JSON.parse(JSON.stringify(state)) as GameState
    freeze(state)
    if (state.phase === 'build' && !state.choice && rand(r) < 0.2 && truthful(state, c)) forecasts++
    const applied = core.apply(state, c)
    honest(state, applied)
    sound(applied.state)
    commands.push(c)
    state = applied.state
  }
  return { commands, state, forecasts, epochs: state.history.length }
}

/** Повторяет забег по командам. */
export function replay(seed: string, commands: readonly Command[]): GameState {
  return commands.reduce((s, c) => core.apply(s, c).state, core.createRun(config(seed, makeRng(seed, 'кубик'))).state)
}
/** Сто забегов: файлы тестов делят их между собой и идут одновременно. */
export function hundred(from: number) {
  let forecasts = 0, full = 0
  for (let i = from; i < from + 100; i++) {
    const seed = `прогулка-${i}`, a = wander(seed)
    forecasts += a.forecasts
    if (a.state.phase === 'won') full++
    if (i % 10 === 0) assert.deepEqual(replay(seed, a.commands), a.state)
  }
  assert.ok(forecasts > 300, `сверено прогнозов: ${forecasts}`)
  assert.ok(full > 60, `до конца дошло ${full}`)
}
