import './sample.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { core } from '../src/core/index.ts'
import type { Command, GameEvent, GameState, Refusal } from '../src/core/types.ts'
import { town } from './town.ts'

const run = (s: GameState, ...list: Command[]) => list.reduce((x, c) => core.apply(x, c).state, s)
const types = (list: readonly GameEvent[]) => list.map((e) => e.type)
const refuse = (s: GameState, c: Command, why: Refusal | null) => assert.equal(core.check(s, c), why, JSON.stringify(c))
const put = (plot: number, tray = 0): Command => ({ type: 'build', tray, plot })
const tray = (id: string, gift: GameState['trays'][number]['gift'] = null) => [{ id, gift }]

test('пример счёта из GDD даёт 53', () => {
  const s = town({ hill: 'knoll', epoch: 3, walls: ['back'], at: { 0: ['totem', 'temple*', '^cathedral*'] } }), [r] = core.city(s)
  assert.deepEqual([r!.base, r!.power, r!.percent, r!.once], [12, 20, 266, 53])
})

// ───────── Постройка ─────────

test('постройка: одно здание за поколение, лотки пустеют', () => {
  const s = run(town({ at: {}, trays: tray('totem') }), put(8))
  assert.equal(s.plots[8]!.building!.id, 'totem')
  assert.deepEqual(s.trays, [])
  refuse(s, put(9), 'alreadyBuilt')
  refuse(s, { type: 'refresh' }, 'alreadyBuilt')
})
test('улучшение: звезда, рост, укрепление и номер остаются', () => {
  const s = town({ at: { 8: ['^totem+5!'] }, trays: tray('totem') }), next = core.apply(s, put(8)), b = next.state.plots[8]!.building!
  assert.deepEqual(b, { ...s.plots[8]!.building!, star: true })
  assert.deepEqual(types(next.events), ['upgraded'])
})
test('такое же здание без звезды улучшается, даже если умеет погребать, а со звездой погребается', () => {
  assert.equal(run(town({ at: { 8: ['^barrow'] }, trays: tray('barrow') }), put(8)).plots[8]!.ruins.length, 0)
  const s = run(town({ at: { 8: ['^barrow*'] }, trays: tray('barrow') }), put(8))
  assert.deepEqual([s.plots[8]!.ruins.length, s.plots[8]!.ruins[0]!.star, s.plots[8]!.building!.star], [1, true, false])
})
test('занятый участок: отказ, погребение и проклятый дом', () => {
  refuse(town({ at: { 8: ['^totem'] }, trays: tray('campfire') }), put(8), 'plotTaken')
  refuse(town({ at: { 8: ['^totem*'] }, trays: tray('totem') }), put(8), 'hasStar')
  refuse(town({ at: { 8: ['^totem?'] }, trays: tray('campfire') }), put(8), null)
  const s = run(town({ at: { 8: ['campfire', '^totem*+4'] }, trays: tray('barrow') }), put(8)), { uid: _, ...top } = s.plots[8]!.ruins[1]!
  assert.deepEqual(top, { id: 'totem', star: true, grown: 4 })
})
test('погребённое здание с капсулой оставляет звезду', () => {
  const s = run(town({ at: { 8: ['^totem'] }, trays: tray('barrow'), generation: 8 }), { type: 'capsule', plot: 8 }, put(8))
  assert.equal(s.plots[8]!.ruins[0]!.star, true)
})
test('дары приходят вместе со зданием', () => {
  assert.equal(run(town({ at: {}, coins: 1, trays: tray('totem', { kind: 'coins', n: 2 }) }), put(8)).coins, 3)
  assert.equal(run(town({ at: {}, labor: 2, trays: tray('totem', { kind: 'labor', n: 1 }) }), put(8)).labor, 3)
  assert.equal(run(town({ at: {}, trays: tray('totem', { kind: 'star', n: 1 }) }), put(8)).plots[8]!.building!.star, true)
})
test('порядок постройки: дар, погребение, здание, руины, соседи, находки, легенды', () => {
  const s = town({ at: { 8: ['potteryPit', 'blastFurnace', '^mammothHouse'], 7: ['potteryPit', '^potteryPit'] }, finds: ['bellows', 'masterRule', 'bronzeHammer'], trays: tray('graveyard', { kind: 'coins', n: 2 }) })
  const { events } = core.apply(s, put(8))
  assert.deepEqual(events.map((e) => (e.type === 'grew' ? `grew ${e.from.at} ${e.plot}` : e.type)), ['coinsChanged', 'gloryGained', 'buried', 'built', 'grew ruin 8', 'grew ruin 7', 'grew building 7', 'grew set 8'])
})
test('рост от соседа не запускает новый рост', () => {
  const s = run(town({ at: { 7: ['^potteryPit'], 9: ['^potteryPit'] }, trays: tray('potteryPit') }), put(8))
  assert.deepEqual([7, 8, 9].map((p) => s.plots[p]!.building!.grown), [3, 0, 3])
})
test('легенда складывается и распадается с сообщением', () => {
  const a = core.apply(town({ at: { 8: ['totem', 'temple'] }, trays: tray('stoneCircle') }), put(8))
  assert.deepEqual(a.events.filter((e) => e.type === 'legendFormed').map((e) => 'id' in e && e.id), ['holyPlace', 'familyNest'])
  assert.deepEqual(a.state.legends[8], ['holyPlace', 'familyNest'])
  const b = core.apply(a.state, { type: 'move', from: 8, to: 20 })
  assert.equal(b.events.filter((e) => e.type === 'legendBroken').length, 2)
  assert.deepEqual(b.state.legends, {})
})
test('керн подсказывает, чего не хватает легенде', () => {
  assert.deepEqual(core.hints(town({ at: { 8: ['totem', '^temple'] } }), 8).find((h) => h.id === 'holyPlace'), { id: 'holyPlace', have: 2, need: 3 })
  assert.equal(core.hints(town({ at: { 8: ['totem', 'temple', '^stoneCircle'] } }), 8).some((h) => h.id === 'holyPlace'), false)
})

test('здание приносит славу не больше шести раз за поколение', () => {
  const [r] = core.city(town({ at: { 8: ['bellFoundry', 'bellFoundry', '^stoneCircle'] }, generation: 8 }))
  // Круг камней три раза и два колокола по два: вместе с первым разом вышло бы восемь.
  assert.deepEqual([r!.times, r!.glory], [6, r!.once * 6])
})

// ───────── Труд, монеты, находки ─────────

test('раскоп: только свободный участок, верхняя руина исчезает, выбор растёт с возрастом', () => {
  const s = town({ at: { 8: ['totem', 'castle'], 9: ['totem', '^totem'] }, epoch: 4 })
  refuse(s, { type: 'dig', plot: 9 }, 'buildingAbove')
  refuse(s, { type: 'dig', plot: 0 }, 'noRuin')
  refuse({ ...s, labor: 0 }, { type: 'dig', plot: 8 }, 'noLabor')
  const a = run(s, { type: 'dig', plot: 8 })
  assert.deepEqual([a.plots[8]!.ruins.length, a.dug, a.labor, a.choice!.options.length], [1, 1, 1, 1])
  refuse(a, { type: 'endGeneration' }, 'chooseFindFirst')
  const b = run(a, { type: 'takeFind', index: 0 }, { type: 'dig', plot: 8 })
  assert.equal(b.choice!.options.length, 3)
  assert.equal(new Set(b.seenFinds).size, 4)
  assert.equal(b.finds.length, 1)
})
test('амфоры платят за возраст, гробница даёт ещё один выбор', () => {
  assert.equal(run(town({ at: { 8: ['amphoraStore'] }, epoch: 4 }), { type: 'dig', plot: 8 }).coins, 10)
  const s = run(town({ at: { 8: ['pyramid'] }, epoch: 3 }), { type: 'dig', plot: 8 })
  assert.equal(s.choice!.more, 2)
  const t = run(s, { type: 'takeFind', index: 0 })
  assert.deepEqual([t.choice!.options.length, t.choice!.from, t.choice!.more], [2, 'effect', 0])
})
test('здания города откликаются на любой раскоп, повторов от этого нет', () => {
  const s = town({ at: { 8: ['totem', 'totem'], 0: ['^testDigger'], 1: ['totem', '^testDigger*'] }, epoch: 2 }), { state, events } = core.apply(s, { type: 'dig', plot: 8 })
  assert.deepEqual([state.plots[0]!.building!.grown, state.plots[1]!.building!.grown], [4, 8])
  assert.equal(events.filter((e) => e.type === 'grew').length, 2)
})
test('находки кончились: раскоп даёт 3 монеты', () => {
  const s = run(town({ at: { 8: ['totem'] }, epoch: 2, config: { finds: [] } }), { type: 'dig', plot: 8 })
  assert.deepEqual([s.choice, s.coins], [null, 3])
})
test('полная витрина просит продать находку', () => {
  const s = run(town({ at: { 8: ['totem'] }, epoch: 2, finds: ['trowel', 'purse'], seenFinds: ['trowel'] }), { type: 'dig', plot: 8 })
  refuse(s, { type: 'takeFind', index: 0 }, 'showcaseFull')
  const t = run(s, { type: 'takeFind', index: 0, replace: 0 })
  assert.deepEqual([t.finds, t.coins], [[s.choice!.options[0], 'purse'], 2])
  assert.deepEqual(run(s, { type: 'takeFind', index: null }).coins, 3)
})
test('продажа находки по редкости, набор собирается', () => {
  assert.equal(run(town({ at: {}, finds: ['compass'] }), { type: 'sellFind', slot: 0 }).coins, 5)
  const s = { ...town({ at: { 8: ['totem'] }, epoch: 3, finds: ['bellows', 'masterRule'] }), choice: { options: ['bronzeHammer'], from: 'dig' as const, more: 0 } }
  assert.deepEqual(types(core.apply(s, { type: 'takeFind', index: 0 }).events), ['findTaken', 'setCompleted'])
})
test('перенос везёт рост, звезду, станцию и укрепление и не считается постройкой', () => {
  const s = town({ at: { 8: ['^totem*+4!'], 7: ['^potteryPit'], 20: ['blastFurnace'] } }), t = run(s, { type: 'move', from: 8, to: 20 })
  assert.deepEqual(t.plots[20]!.building, s.plots[8]!.building)
  assert.equal(t.plots[8]!.building, null)
  refuse(s, { type: 'move', from: 8, to: 7 }, 'plotTaken')
  refuse(s, { type: 'move', from: 8, to: 8 }, 'samePlace')
  refuse(s, { type: 'move', from: 1, to: 2 }, 'plotEmpty')
})
test('бесплатные раскоп и перенос: один за поколение', () => {
  const s = town({ at: { 8: ['totem', 'totem'], 1: ['^totem'] }, epoch: 2, finds: ['trowel'], config: { exhibits: ['porters'] } })
  assert.deepEqual([core.laborCost(s, 'dig'), core.laborCost(s, 'move'), core.laborCost(s, 'refresh')], [0, 0, 1])
  const t = run(s, { type: 'dig', plot: 8 }, { type: 'takeFind', index: null }, { type: 'move', from: 1, to: 2 })
  assert.deepEqual([t.labor, core.laborCost(t, 'dig'), core.laborCost(t, 'move')], [2, 1, 1])
})
test('обновление кладёт новые лотки, взятое в мешок не возвращается', () => {
  const s = town({ at: {} }), full = core.createRun(s.config).state, t = run(full, { type: 'refresh' })
  assert.equal(full.bag.length, 25 - 3)
  assert.equal(t.bag.length, 25 - 6)
  assert.equal(new Set(t.trays.map((x) => x.id)).size, 3)
})
test('укрепление и капсула: два последних поколения', () => {
  const s = town({ at: { 8: ['^totem'], 9: ['^campfire*'] }, generation: 6, labor: 9, doom: { id: 'fire' } }), late = { ...s, generation: 7 }
  refuse(s, { type: 'fortify', plot: 8 }, 'tooEarly')
  refuse(s, { type: 'capsule', plot: 8 }, 'tooEarly')
  refuse({ ...late, config: { ...s.config, features: [] } }, { type: 'capsule', plot: 8 }, 'locked')
  const t = run(late, { type: 'fortify', plot: 8 }, { type: 'capsule', plot: 8 })
  refuse(t, { type: 'fortify', plot: 8 }, 'alreadyDone')
  refuse(t, { type: 'capsule', plot: 9 }, 'alreadyDone')
  refuse(late, { type: 'capsule', plot: 9 }, null)
  refuse({ ...late, doom: { id: 'eruption' } }, { type: 'capsule', plot: 9 }, 'hasStar')
})
test('дело эпохи: только в своей эпохе и один раз', () => {
  const s = town({ at: { 8: ['totem', '^totem'] }, labor: 9 })
  for (const [epoch, c] of [[3, { type: 'wall', side: 'left' }], [4, { type: 'station', plot: 8 }], [5, { type: 'shaft', plot: 8 }]] as const) {
    refuse({ ...s, epoch }, c, null)
    refuse(run({ ...s, epoch }, c), c, 'alreadyDone')
    refuse({ ...s, epoch: 1 }, c, 'wrongEra')
  }
})
test('наём дорожает на монету, остаток труда даёт монету', () => {
  const s = run(town({ at: {}, coins: 8 }), { type: 'hire' }, { type: 'hire' })
  assert.deepEqual([s.coins, s.labor, core.hirePrice(s)], [1, 4, 5])
  refuse(s, { type: 'hire' }, 'noCoins')
  const t = run(s, { type: 'endGeneration' })
  assert.deepEqual([t.coins, t.labor, core.hirePrice(t)], [2, 2, 3])
  assert.equal(run({ ...s, labor: 0 }, { type: 'endGeneration' }).coins, 1)
})
test('без лавки монет нет, без даров лотки пусты', () => {
  const s = core.createRun({ ...town({ at: {} }).config, features: [] }).state
  assert.equal(s.coins, 0)
  assert.equal(s.trays.some((t) => t.gift), false)
  refuse({ ...s, coins: 9 }, { type: 'hire' }, 'locked')
  assert.equal(run(s, { type: 'endGeneration' }).coins, 0)
})
test('лишние труд и лоток приходят со следующего поколения', () => {
  const s = town({ at: { 1: ['^oracle'] }, trays: tray('tabletLibrary') }), t = run(s, put(8))
  assert.equal(t.labor, 2)
  const next = run(t, { type: 'endGeneration' })
  assert.deepEqual([next.labor, next.trays.length], [3, 4])
})

// ───────── Конец поколения ─────────

test('порядок конца поколения: монета, находки, участки, набег, подсчёт, новое поколение', () => {
  const s = town({ at: { 8: ['flintWorkshop', '^forge'], 0: ['^castle'], 23: ['^forge'] }, land: { 8: 'vein' }, finds: ['purse', 'bellows'], epoch: 3, generation: 3, raids: [{ generation: 3, sides: ['front'] }] })
  const { events, state } = core.apply(s, { type: 'endGeneration' })
  assert.deepEqual(events.map((e) => ('from' in e && e.from && typeof e.from === 'object' ? `${e.type} ${e.from.at}` : e.type)), [
    'generationEnded', 'coinsChanged', 'coinsChanged find', 'grew find', 'grew find', 'grew terrain', 'grew ruin', 'grew building', 'grew building',
    'raided', 'scored', 'scored', 'cityScored', 'generationStarted', 'laborGained', 'offered',
  ])
  assert.equal(state.plots[8]!.building!.grown, 1 + 1 + 1 + 2)
})
test('набег грабит сторону без стены, укрепление и стена спасают', () => {
  const s = town({ at: { 0: ['^totem'], 5: ['^totem'], 23: ['^totem'] }, epoch: 3, generation: 3, raids: [{ generation: 3, sides: ['back'] }], land: { 5: 'cave' } })
  const raid = (x: GameState) => core.apply(x, { type: 'endGeneration' }).events.find((e) => e.type === 'raided')!
  assert.deepEqual(raid(s).robbed, [0])
  assert.deepEqual([raid({ ...s, walls: ['back'] }).robbed, raid({ ...s, walls: ['back'] }).held], [[], true])
  assert.equal(run(s, { type: 'endGeneration' }).glory, core.forecast(s, { type: 'endGeneration' }).before)
  assert.deepEqual(core.city(s).map((r) => [r.plot, r.robbed ?? false, r.glory > 0]), [[0, true, false], [5, false, true], [23, false, true]])
})
test('итог эпохи помнит, сколько славы добавили прежние города', () => {
  const plan = { hill: 'knoll', epoch: 3 as const, generation: 8, doom: { id: 'fire' as const } }
  const glory = (at: Record<number, string[]>) => { const { events, state } = core.apply(town({ ...plan, at }), { type: 'endGeneration' }); return { city: events.find((e) => e.type === 'cityScored')!.n, heritage: state.history.at(-1)!.heritage } }
  const old = glory({ 5: ['totem', 'temple', '^cathedral'], 6: ['^castle'] }), bare = glory({ 5: ['^cathedral'], 6: ['^castle'] })
  assert.ok(old.heritage > 0)
  assert.deepEqual([old.heritage, bare.heritage], [old.city - bare.city, 0])
})
test('финал виден заранее: укрепление спасает здание, и его слава приходит ещё раз', () => {
  const s = town({ hill: 'knoll', at: { 5: ['^totem'] }, epoch: 3, generation: 8, doom: { id: 'fire' } }), once = core.city(s)[0]!.once
  assert.deepEqual(core.aftermath(s), { glory: 0, fates: { 5: 'lost' } })
  assert.deepEqual(core.aftermath(s, { type: 'fortify', plot: 5 }), { glory: once, fates: { 5: 'ruin' } })
  assert.deepEqual(core.aftermath({ ...s, epoch: 2 }, { type: 'fortify', plot: 5 }), { glory: 0, fates: { 5: 'ruin' } })
})
test('набеги приходят в каждом третьем поколении Средневековья', () => {
  const s = run({ ...town({ at: {} }), phase: 'shop', epoch: 3 }, { type: 'leaveShop' })
  assert.deepEqual(s.raids.map((r) => [r.generation, r.sides.length]), [[3, 1], [6, 1]])
  const hard = town({ at: {}, config: { step: 3 } })
  assert.equal(run({ ...hard, phase: 'shop', epoch: 3 }, { type: 'leaveShop' }).raids[0]!.sides.length, 2)
  assert.deepEqual(run({ ...hard, phase: 'shop', epoch: 2 }, { type: 'leaveShop' }).raids, [])
})
test('призыв: только после цели, 3 монеты за пропущенное поколение, круг камней не считает его последним', () => {
  const s = town({ at: { 8: ['^stoneCircle'] }, generation: 5, goal: 10, labor: 0 })
  refuse(s, { type: 'summon' }, 'goalNotReached')
  const { events } = core.apply({ ...s, glory: 10 }, { type: 'summon' })
  assert.equal(events.find((e) => e.type === 'coinsChanged' && e.reason === 'summon' && e.n)?.type, 'coinsChanged')
  assert.deepEqual(events.filter((e) => e.type === 'coinsChanged').map((e) => [e.reason, e.n])[0], ['summon', 9])
  assert.equal(events.filter((e) => e.type === 'scored').length, 1)
  assert.equal(events.find((e) => e.type === 'doomStruck')!.early, true)
})
