import './sample.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FIRST_RUN } from '../src/content/index.ts'
import { core } from '../src/core/index.ts'
import type { Command, DoomPlan, GameState, Gift, Refusal } from '../src/core/types.ts'
import { CONFIG, town } from './town.ts'

const run = (s: GameState, ...list: Command[]) => list.reduce((x, c) => core.apply(x, c).state, s)
const refuse = (s: GameState, c: Command, why: Refusal | null) => assert.equal(core.check(s, c), why, JSON.stringify(c))
const leave: Command = { type: 'leaveShop' }
const omen = (gift: Gift, more = {}): GameState => ({ ...town({ at: { 8: ['totem'] }, epoch: 2, ...more }), phase: 'omen', omens: [{ doom: { id: 'flood' }, gift }] })
const choose: Command = { type: 'chooseOmen', index: 0 }

test('начало забега: эпоха, цель, рельеф, монеты, лотки', () => {
  const { state: s, events } = core.createRun(CONFIG)
  assert.deepEqual([s.epoch, s.generation, s.goal, s.coins, s.labor, s.trays.length, s.plots.length], [1, 1, 160, 3, 2, 3, 24])
  assert.deepEqual(s.plots.flatMap((p) => p.terrain ?? []).sort(), ['bog', 'cave', 'cliff', 'spring', 'vein', 'vein'])
  assert.deepEqual(events.map((e) => e.type), ['epochStarted', 'generationStarted', 'laborGained', 'offered'])
  assert.deepEqual(core.createRun({ ...CONFIG, hill: 'river' }).state.plots.slice(15).map((p) => p.terrain), Array(5).fill('shore'))
})
test('первый забег идёт по сценарию', () => {
  let s = core.createRun({ ...FIRST_RUN, seed: 'урок' }).state
  assert.deepEqual([s.goal, s.doom.id], [Math.round((80 * FIRST_RUN.script!.goal) / 100), 'eruption'])
  for (const offer of FIRST_RUN.script!.offers) { assert.deepEqual(s.trays.map((t) => t.id), offer); s = run(s, { type: 'endGeneration' }) }
  const next = core.apply({ ...s, generation: 6, glory: 999 }, { type: 'endGeneration' })
  assert.deepEqual([next.state.phase, next.state.epoch, next.state.doom.id], ['build', 2, 'fire'])
})
test('монеты за эпоху: 4 и по одной за каждые 20% сверх цели, не больше пяти', () => {
  const end = (glory: number) => core.apply(town({ at: {}, generation: 8, labor: 0, goal: 100, glory }), { type: 'endGeneration' }).state.coins
  assert.deepEqual([100, 119, 120, 199, 200, 900].map(end), [4, 4, 5, 8, 9, 9])
})
test('развилка: два разных предзнаменования с дарами', () => {
  const s = core.apply(town({ at: {}, generation: 8, goal: 0 }), { type: 'endGeneration' }).state
  assert.deepEqual([s.phase, s.epoch, s.omens!.length], ['omen', 2, 2])
  assert.notEqual(s.omens![0]!.doom.id, s.omens![1]!.doom.id)
  assert.notDeepEqual(s.omens![0]!.gift, s.omens![1]!.gift)
  const hard = core.apply(town({ at: {}, generation: 8, goal: 0, config: { step: 4 } }), { type: 'endGeneration' }).state
  assert.equal(hard.omens!.length, 1)
})
test('дары предзнаменований', () => {
  assert.equal(run(omen({ kind: 'coins', n: 6 }), choose).coins, 6)
  assert.equal(run(omen({ kind: 'labor', n: 3 }), choose, leave).labor, 5)
  const star = run(omen({ kind: 'star', n: 1 }), choose, leave)
  assert.deepEqual(star.trays.map((t) => t.gift), Array(3).fill({ kind: 'star', n: 1 }))
  assert.equal(star.omenGift, null)
  const find = run(omen({ kind: 'find', n: 2 }), choose)
  assert.deepEqual([find.choice!.options.length, find.choice!.from, find.phase, find.doom.id], [2, 'omen', 'shop', 'flood'])
  refuse(find, leave, 'chooseFindFirst')
})
const shop = (more = {}) => run(omen({ kind: 'labor', n: 3 }, { coins: 50, ...more }), choose)
test('лавка: находки по редкости, проект, реставрация, обновление', () => {
  const s = shop(), items = s.shop!.items
  assert.deepEqual(items.map((x) => x.kind), ['find', 'find', 'find', 'project', 'restore'])
  const a = run(s, { type: 'buy', item: 0 })
  assert.deepEqual([a.finds.length, a.coins], [1, 50 - items[0]!.price])
  refuse(a, { type: 'buy', item: 0 }, 'sold')
  refuse({ ...s, coins: 0 }, { type: 'buy', item: 0 }, 'noCoins')
  refuse({ ...s, finds: ['purse', 'scales'] }, { type: 'buy', item: 0 }, 'showcaseFull')
  refuse({ ...s, finds: ['purse', 'scales'] }, { type: 'sellFind', slot: 1 }, null)
  const b = run(s, { type: 'buy', item: 4, plot: 8 })
  assert.deepEqual([b.plots[8]!.ruins[0]!.star, b.coins, b.shop!.items[4]!.price], [true, 46, 6])
  refuse(b, { type: 'buy', item: 4, plot: 8 }, 'hasStar')
  refuse(s, { type: 'buy', item: 4, plot: 0 }, 'noRuin')
  const c = run(s, { type: 'refreshShop' })
  assert.deepEqual([c.coins, c.shop!.refreshPrice], [48, 3])
})
test('чужой проект сразу занимает лоток, ещё два лежат в мешке', () => {
  const s = shop(), item = s.shop!.items[3]!
  assert.equal(item.kind, 'project')
  const id = 'id' in item ? item.id : '', t = run(s, { type: 'buy', item: 3 }, leave)
  assert.equal(t.trays[0]!.id, id)
  assert.equal(t.bag.filter((x) => x === id).length, 2)
  assert.deepEqual([t.foreign, t.projects], [[], []])
})
test('проекты приходят только из открытых традиций', () => {
  const s = shop({ config: { known: ['priests', 'smiths', 'merchants'] } }), item = s.shop!.items[3]!
  assert.ok('id' in item && ['market', 'amphoraStore'].includes(item.id))
})
test('цены: ступень прибавляет четверть, набор казны делит пополам', () => {
  const s = shop({ config: { step: 3 } })
  assert.equal(s.shop!.items[3]!.price, 4)
  assert.equal(shop({ finds: ['purse', 'guildSeal', 'scales'] }).shop!.items[4]!.price, 2)
})
test('ступени складываются', () => {
  const at = (step: number) => core.createRun({ ...CONFIG, step }).state, r = (step: number, key: Parameters<typeof core.rule>[1]) => core.rule(at(step), key)
  assert.deepEqual([at(1).goal, at(5).goal], [170, 208])
  assert.deepEqual([r(1, 'giftChance'), r(2, 'giftChance'), r(2, 'laborCoins')], [35, 17, 0])
  assert.deepEqual([core.slots({ ...at(5), epoch: 4 }), core.slots(at(5)), core.slots({ ...at(4), epoch: 4 })], [3, 1, 4])
})
test('экспонаты меняют начало забега', () => {
  const s = core.createRun({ ...CONFIG, exhibits: ['patron', 'magnifier', 'storeroom', 'soothsayer', 'porters'] }).state
  assert.deepEqual([s.coins, core.rule(s, 'findChoice'), core.slots(s), core.rule(s, 'omens'), core.rule(s, 'freeMoves')], [8, 1, 2, 3, 1])
})
test('песочные часы продлевают эпоху, дымящийся камень укорачивает', () => {
  const s = town({ at: {}, generation: 8, epoch: 3, finds: ['hourglass'] }), t = run(s, { type: 'endGeneration' })
  assert.deepEqual([t.phase, t.generation], ['build', 9])
  assert.equal(run(town({ at: {}, generation: 7, goal: 0, finds: ['smokingStone'] }), { type: 'endGeneration' }).phase, 'omen')
  const early = run(town({ at: {}, epoch: 3, finds: ['hourglass'] }), { type: 'endGeneration' })
  assert.deepEqual(early.raids.map((r) => r.generation), [3, 6, 9])
})
test('удар и трещина известны заранее', () => {
  for (let i = 0; i < 30; i++) {
    const plan = (id: DoomPlan['id']) => core.createRun({ ...CONFIG, seed: `удар-${i}`, dooms: [id] }).state.doom
    assert.ok(plan('meteor').plot! >= 0 && plan('meteor').plot! < 24)
    assert.ok(plan('quake').crack! >= 0 && plan('quake').crack! < 5)
  }
})
