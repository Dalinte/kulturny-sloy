import test from 'node:test'
import assert from 'node:assert/strict'
import { BUILDINGS, DOOMS, EXHIBITS, FINDS, FIND_SETS, FIRST_RUN, GUIDE, HALLS, HILLS, LEGENDS, STEPS, TERMS, TERRAIN, TRADITIONS, WAVE, describe } from '../src/content/index.ts'
import type { Effect } from '../src/core/types.ts'

type Row = { where: string; text: string; effects: readonly Effect[] }
const rows: Row[] = [
  ...BUILDINGS.flatMap((b) => [{ where: b.name, text: b.text, effects: b.effects }, { where: b.ruin.name, text: b.ruin.text, effects: b.ruin.effects }]),
  ...[...FINDS, ...FIND_SETS, ...LEGENDS, ...TERRAIN].map((x) => ({ where: x.name, text: x.text, effects: x.effects })),
  ...STEPS.map((s) => ({ where: s.name, text: s.text, effects: s.effects })),
]
const INSTANT = new Set(['grow', 'glory', 'coins', 'labor', 'star', 'find', 'station'])
const unique = (ids: string[]) => assert.equal(new Set(ids).size, ids.length, 'повтор кода')

test(`волна ${WAVE} полная`, () => {
  for (const era of [1, 2, 3, 4, 5]) {
    const list = BUILDINGS.filter((b) => b.era === era)
    assert.equal(list.filter((b) => !b.tradition).length, 3)
    for (const t of TRADITIONS) assert.equal(list.filter((b) => b.tradition === t.id).length, 2, t.id)
    assert.equal(list.length, 3 + TRADITIONS.length * 2)
  }
  const second = WAVE >= 2
  assert.deepEqual([TRADITIONS.length, FINDS.length, LEGENDS.length, DOOMS.length, HILLS.length, STEPS.length], second ? [8, 36, 14, 7, 5, 5] : [4, 24, 10, 7, 3, 5])
})

test('коды не повторяются, ссылки ведут куда надо', () => {
  for (const list of [BUILDINGS, FINDS, FIND_SETS, LEGENDS, DOOMS, TERRAIN, HILLS, EXHIBITS]) unique(list.map((x) => x.id))
  unique([...BUILDINGS.flatMap((b) => [b.name, b.ruin.name]), ...FINDS.map((f) => f.name)])
  const exhibit = new Set(EXHIBITS.map((x) => x.id)), hall = new Set(HALLS.map((h) => h.id))
  for (const x of EXHIBITS) { assert.ok(hall.has(x.hall)); for (const a of x.after) assert.ok(exhibit.has(a), `${x.id} ждёт ${a}`) }
  for (const f of FINDS) {
    const by = EXHIBITS.filter((x) => x.opens?.finds?.includes(f.id)).map((x) => x.id)
    assert.deepEqual(by, f.from ? [f.from] : [], f.id)
  }
  for (const d of DOOMS) assert.deepEqual(EXHIBITS.filter((x) => x.opens?.doom === d.id).map((x) => x.id), d.from ? [d.from] : [], d.id)
  for (const s of FIND_SETS) assert.equal(FINDS.filter((f) => f.set === s.id).length, 3, s.id)
  for (const h of HILLS) assert.equal(h.goals.length, h.epochs, h.id)
  for (const id of FIRST_RUN.script!.offers.flat()) assert.ok(BUILDINGS.some((b) => b.id === id && b.era === 1), id)
  for (const id of FIRST_RUN.finds) assert.ok(FINDS.some((f) => f.id === id && !f.from), id)
  unique(GUIDE.map((g) => g.id))
})

test('эффекты собраны правильно', () => {
  for (const { where, effects } of rows) for (const e of effects) {
    if (e.do === 'rule') { assert.ok(e.rule && !e.on, where); continue }
    assert.equal(INSTANT.has(e.do), e.on !== undefined, `${where}: ${e.do} и on`)
    if (e.do === 'echo') assert.ok(e.to === 'ruins' || e.to === 'topRuin', where)
  }
  // Руины последней эпохи работают в финале, остальные до него.
  for (const b of BUILDINGS) assert.equal(b.ruin.effects.every((e) => e.on === 'finale'), b.era === 5, b.id)
})

test('тексты короткие, числа и термины подставляются', () => {
  const texts = [...rows.map((r) => ({ where: r.where, text: describe(r.text, r.effects) })), ...GUIDE.map((g) => ({ where: g.id, text: g.text })), ...DOOMS.flatMap((d) => [{ where: d.name, text: d.text }, { where: d.name, text: d.upside }])]
  for (const { where, text } of texts) {
    assert.doesNotMatch(text, /[{}]|undefined|NaN/, where)
    assert.doesNotMatch(text, /—/, `${where}: тире`)
    for (const m of text.matchAll(/\[\[([^\]|]+)/g)) assert.ok(TERMS[m[1]!], `${where}: нет термина «${m[1]}»`)
    assert.ok(text.replace(/\[\[[^\]|]+\|([^\]]+)\]\]/g, '$1').length <= 125, `${where}: ${text.length} знаков`)
  }
})

test('прямых прибавок без условий не больше пятой части', () => {
  const all = BUILDINGS.flatMap((b) => [b.effects, b.ruin.effects])
  const flat = all.filter((list) => list.every((e) => ['power', 'bonus'].includes(e.do) && !e.on && !e.if && !e.per && !e.only && (e.to ?? 'top') === 'top'))
  assert.ok(flat.length <= all.length / 5, `прямых прибавок ${flat.length} из ${all.length}`)
})
