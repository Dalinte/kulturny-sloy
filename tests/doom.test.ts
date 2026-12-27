import './sample.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { core } from '../src/core/index.ts'
import type { DoomPlan, GameState } from '../src/core/types.ts'
import { town } from './town.ts'

type Plan = Parameters<typeof town>[0]
/** Последнее поколение, труда нет: остаётся только катастрофа. */
const strike = (doom: DoomPlan, plan: Plan) => core.apply(town({ generation: 8, labor: 0, epoch: 3, ...plan, doom }), { type: 'endGeneration' })
const ruin = (s: GameState, p: number) => s.plots[p]!.ruins.map((r) => r.id + (r.star ? '*' : ''))

test('пожар: дерево теряет звезду или гибнет, глина обжигается, остаётся зола', () => {
  const { state: s, events } = strike({ id: 'fire' }, { at: { 0: ['^totem'], 2: ['^totem*'], 4: ['^potteryPit'], 12: ['^flintWorkshop'], 14: ['^potteryPit*'] } })
  assert.deepEqual([0, 2, 4, 12, 14].map((p) => ruin(s, p)), [[], ['totem'], ['potteryPit*'], ['flintWorkshop'], ['potteryPit*']])
  assert.deepEqual(s.plots.flatMap((p, i) => (p.ash ? [i] : [])), [0])
  assert.equal(s.history[0]!.lost, 1)
  assert.equal(events.filter((e) => e.type === 'ashed').length, 1)
})
test('зола прибавляет 30% и исчезает с новой катастрофой', () => {
  const s = town({ at: { 0: ['^flintWorkshop'] }, generation: 8, doom: { id: 'eruption' } }), ashy = { ...s, plots: s.plots.map((p, i) => (i === 0 ? { ...p, ash: true } : p)) }
  assert.equal(core.city(ashy)[0]!.percent, 130)
  assert.equal(core.apply(ashy, { type: 'endGeneration' }).state.plots[0]!.ash, false)
})
test('извержение: металл теряет, дерево и кость получают', () => {
  const { state: s } = strike({ id: 'eruption' }, { at: { 0: ['^totem'], 2: ['^barrow'], 4: ['^foundry'], 12: ['^foundry*'] } })
  assert.deepEqual([0, 2, 4, 12].map((p) => ruin(s, p)), [['totem*'], ['barrow*'], [], ['foundry']])
})
test('укрепление отменяет потерю, но не добавляет звезду; капсула добавляет', () => {
  const { state: s } = strike({ id: 'fire' }, { at: { 0: ['^totem'], 2: ['^potteryPit'], 4: ['^flintWorkshop'] }, land: { 0: 'cave', 2: 'cave', 4: 'cave' } })
  assert.deepEqual([0, 2, 4].map((p) => ruin(s, p)), [['totem'], ['potteryPit*'], ['flintWorkshop']])
  const t = town({ at: { 0: ['^totem'], 4: ['^flintWorkshop'] }, generation: 8, doom: { id: 'fire' } })
  const end = (plot: number) => core.apply(core.apply(t, { type: 'capsule', plot }).state, { type: 'endGeneration' }).state
  assert.deepEqual([ruin(end(0), 0), ruin(end(4), 4)], [['totem'], ['flintWorkshop*']])
})
test('потоп: глина гибнет, лёгкие новые руины уплывают вправо, укреплённые остаются', () => {
  const { state: s, events } = strike({ id: 'flood' }, { at: { 0: ['^potteryPit'], 1: ['barrow', '^totem'], 2: ['^barrow'], 3: ['^flintWorkshop'], 5: ['^totem'], 12: ['^totem'], 13: ['^flintWorkshop'] }, land: { 12: 'cave' } })
  assert.deepEqual([0, 1, 2, 3, 5, 12, 13].map((p) => ruin(s, p)), [[], ['barrow'], ['totem'], ['flintWorkshop', 'barrow'], [], ['totem'], ['flintWorkshop']])
  assert.deepEqual(events.filter((e) => e.type === 'ruinLost').map((e) => [e.plot, e.reason]), [[5, 'swept']])
  assert.equal(s.history[0]!.lost, 2)
})
test('нашествие: край без стены и золото теряют звезду, половина монет пропадает, приходит чужая традиция', () => {
  const { state: s, events } = strike({ id: 'invasion' }, { coins: 9, epoch: 3, walls: ['left'], at: { 6: ['^flintWorkshop'], 0: ['^flintWorkshop'], 23: ['^flintWorkshop*'], 8: ['^oracle'], 9: ['^flintWorkshop'] } })
  assert.deepEqual([6, 0, 23, 8, 9].map((p) => ruin(s, p)), [['flintWorkshop'], [], ['flintWorkshop'], [], ['flintWorkshop']])
  assert.equal(events.find((e) => e.type === 'coinsChanged' && e.reason === 'loot' && e.total === 4) !== undefined, true)
  const { tradition } = events.find((e) => e.type === 'foreignersCame')!
  assert.ok(['merchants', 'undertakers'].includes(tradition))
  assert.equal(s.foreign.length, 2)
  const next = core.apply(core.apply({ ...s, omens: [{ doom: { id: 'fire' }, gift: { kind: 'coins', n: 6 } }] }, { type: 'chooseOmen', index: 0 }).state, { type: 'leaveShop' }).state
  assert.equal(next.bag.length + next.trays.length, 25 + 6)
})
test('землетрясение: камень трескается, столбцы у трещины складываются по эпохам', () => {
  const { state: s, events } = strike({ id: 'quake', crack: 1 }, { at: { 0: ['totem'], 1: ['totem', 'arena'], 2: ['campfire', 'castle'], 7: ['^flintWorkshop'], 13: ['^totem'] } })
  assert.deepEqual([0, 1, 2, 7, 13, 14].map((p) => ruin(s, p)), [['totem'], [], ['campfire', 'totem', 'arena', 'castle'], [], [], ['totem']])
  assert.equal(events.filter((e) => e.type === 'folded').length, 2)
})
test('чума: дома стоят проклятыми, слой не образуется', () => {
  const { state: s, events } = strike({ id: 'plague' }, { at: { 0: ['^totem*+3!'], 8: ['^mammothHouse'] } })
  assert.deepEqual([s.plots[0]!.ruins.length, s.plots[0]!.building!.cursed, s.plots[0]!.building!.station, s.plots[0]!.building!.grown], [0, true, false, 3])
  assert.equal(events.some((e) => e.type === 'layerSettled' || e.type === 'buried' || e.type === 'gloryGained'), false)
})
test('чумы не бывает в последней эпохе', () => {
  for (let i = 0; i < 20; i++) {
    const { state } = strike({ id: 'fire' }, { at: { 8: ['^totem'] }, epoch: 4, config: { seed: `чума-${i}`, dooms: ['plague', 'eruption'] } })
    assert.deepEqual(state.omens!.map((o) => o.doom.id), ['eruption'])
  }
})
test('нашествие не приходит раньше Средневековья: стен ещё нет', () => {
  const next = (epoch: 1 | 2, i: number) => strike({ id: 'fire' }, { at: { 8: ['^totem'] }, epoch, config: { seed: `стены-${i}`, dooms: ['invasion', 'eruption'] } }).state.omens!.map((o) => o.doom.id).sort()
  for (let i = 0; i < 20; i++) assert.deepEqual([next(1, i), next(2, i)], [['eruption'], ['eruption', 'invasion']])
  for (let i = 0; i < 20; i++) assert.equal(core.createRun({ ...town({ at: {} }).config, seed: `старт-${i}`, dooms: ['invasion', 'fire'] }).state.doom.id, 'fire')
})
test('метеорит: исчезает всё, даже укреплённое, остаётся кратер', () => {
  const { state: s, events } = strike({ id: 'meteor', plot: 8 }, { at: { 8: ['totem', 'arena', '^castle'], 7: ['^totem'] }, land: { 8: 'cave' }, shafts: [8] })
  assert.deepEqual(s.plots[8], { terrain: 'crater', ash: false, shaft: false, ruins: [], building: null })
  assert.deepEqual(ruin(s, 7), ['totem'])
  assert.deepEqual(events.filter((e) => e.type === 'ruinLost' || e.type === 'buildingLost').length, 3)
})
test('дома становятся руинами одновременно и откликаются друг на друга', () => {
  const { state: s, events } = strike({ id: 'eruption' }, { at: { 0: ['^mammothHouse*'], 8: ['^graveyard'], 14: ['^funeralHome'], 20: ['^foundry'] }, finds: ['graveBoat'], epoch: 3 })
  // Три дома уцелели, литейная погибла и руиной не стала.
  assert.equal(s.plots[8]!.ruins[0]!.grown, 4 * 2)
  assert.deepEqual(events.filter((e) => e.type === 'coinsChanged' && e.reason === 'effect').map((e) => 'n' in e && e.n), [2, 2])
  assert.deepEqual(events.filter((e) => e.type === 'gloryGained').map((e) => e.n).sort((a, b) => a - b), [12, 12, 12, 20])
})
test('стены, станции и шахты исчезают', () => {
  const { state: s } = strike({ id: 'eruption' }, { at: { 8: ['totem', '^totem!'] }, walls: ['left'], shafts: [8] })
  assert.deepEqual([s.walls, s.plots.some((p) => p.shaft)], [[], false])
})
test('финал: новые руины приносят славу без повторов, потом срабатывают руины Века атома', () => {
  const plan: Plan = { epoch: 5, epochs: 5, at: { 8: ['^stoneCircle'], 20: ['^cryoVault'], 22: ['cryoVault', '^bunker'] }, raids: [] }
  const { state: s, events } = strike({ id: 'fire' }, plan), scored = events.filter((e) => e.type === 'scored' && e.time === 1).reduce((n, e) => n + ('n' in e ? e.n : 0), 0)
  const last = events.filter((e) => e.type === 'finaleScored')
  assert.equal(last.slice(0, 3).reduce((n, e) => n + e.n, 0), scored)
  assert.deepEqual(last.slice(3).map((e) => [e.plot, e.layer, e.n]), [[20, 0, 20], [22, 0, 40]])
  assert.equal(s.phase, 'won')
  assert.equal(events.at(-1)!.type, 'runEnded')
})
test('финал помнит легенды города, который только что стоял', () => {
  const { events } = strike({ id: 'fire' }, { epoch: 5, at: { 8: ['^spaceport'], 0: ['totem', 'totem', '^stoneCircle'] } })
  // Святое место, родовое гнездо у круга и нетронутая земля у космодрома.
  assert.equal(events.filter((e) => e.type === 'finaleScored').at(-1)!.n, 25 * 3)
})
test('поражение: слава ниже цели', () => {
  const { state, events } = strike({ id: 'fire' }, { at: { 8: ['^totem'] }, goal: 9999 })
  assert.equal(state.phase, 'lost')
  assert.equal(events.at(-1)!.type, 'runEnded')
})
