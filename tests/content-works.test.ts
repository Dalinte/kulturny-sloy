import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BUILDINGS, FINDS, FIND_SETS, LEGENDS, TERRAIN } from '../src/content/index.ts'
import { core } from '../src/core/index.ts'
import { int, makeRng, pick, rand } from '../src/core/rng.ts'
import type { Command, Effect, Era, GameState, Plot, TerrainId } from '../src/core/types.ts'
import { town } from './town.ts'

// Каждый эффект каждой строки обязан хоть где-то менять итог. Ищем такой город: выключаем эффект и сравниваем.

type Row = { effects: readonly Effect[] }
type Seat = (s: { plots: Plot[]; finds: string[]; epoch: number; own: string }, r: ReturnType<typeof makeRng>) => void
const HERE = 8, ids = BUILDINGS.map((b) => b.id), sample = town({ at: {} })
const LONELY = 0.3

function randomTown(seed: number, seat: Seat): GameState {
  const r = makeRng(String(seed), 'город'), epoch = int(r, 1, 5) as Era, lonely = rand(r) < LONELY, common = pick(r, ['', 'faith', 'craft', 'trade', 'food', 'war', 'lore', 'crown', 'bone', 'stone', 'metal'])
  const liked = BUILDINGS.filter((b) => !common || b.occupation === common || b.material === common).map((b) => b.id)
  let uid = 1
  const item = () => ({ uid: uid++, id: pick(r, rand(r) < 0.6 ? liked : ids), star: rand(r) < 0.4, grown: rand(r) < 0.5 ? 0 : int(r, 1, 25) })
  const plots = sample.plots.map((_, p): Plot => ({
    terrain: null, ash: false, shaft: rand(r) < 0.1, ruins: Array.from({ length: p === HERE ? int(r, 0, 5) : int(r, 0, 2) }, item),
    building: rand(r) < (lonely ? 0.1 : 0.7) ? { ...item(), fortified: false, capsule: false, station: rand(r) < 0.1, cursed: false } : null,
  }))
  const s = { plots, finds: FINDS.filter(() => rand(r) < 0.06).map((f) => f.id), epoch: epoch as number, own: 'totem' }
  seat(s, r)
  return {
    ...sample, ...s, epoch: s.epoch as Era, epochs: 5, generation: pick(r, [3, 5, 8]), coins: int(r, 0, 60), nextUid: 1000, dug: int(r, 0, 6), labor: 1, goal: 0,
    doom: { id: pick(r, ['fire', 'eruption', 'flood', 'invasion', 'quake'] as const), crack: 1 }, raids: [{ generation: 5, sides: ['back', 'left'] }],
    trays: [{ id: pick(r, liked), gift: null }, { id: 'barrow', gift: null }, { id: s.own, gift: null }], walls: rand(r) < 0.5 ? ['left'] : [],
  }
}
/** Всё, что может случиться дальше: конец поколения, постройка здесь и рядом, улучшение, раскоп, обновление, лавка. */
const PROBES: readonly Command[] = [{ type: 'endGeneration' }, { type: 'build', tray: 0, plot: HERE }, { type: 'build', tray: 1, plot: HERE }, { type: 'build', tray: 0, plot: 7 }, { type: 'build', tray: 2, plot: HERE }, { type: 'dig', plot: HERE }, { type: 'dig', plot: 14 }, { type: 'refresh' }, { type: 'refreshShop' }]
const outcome = (s: GameState, c: Command) => { const { state } = core.apply(s, c); return JSON.stringify([core.city(state), state]) }

function proves(row: Row, i: number, seat: Seat): boolean {
  const all = row.effects, off = all.filter((_, k) => k !== i), set = (list: readonly Effect[]) => { (row as { effects: readonly Effect[] }).effects = list }
  try {
    for (let seed = 0; seed < 400; seed++) {
      const built = randomTown(seed, seat)
      for (const c of PROBES) {
        const s = c.type === 'refreshShop' ? { ...built, phase: 'shop' as const, shop: { items: [], refreshPrice: 2, refreshed: 1, restored: 0 } } : built
        set(all)
        if (core.check(s, c)) continue
        const a = outcome(s, c)
        set(off)
        // Без «Чёрного савана» или компаса сама постройка может стать недоступной: это тоже перемена.
        if (core.check(s, c) || a !== outcome(s, c)) return true
      }
    }
    return false
  } finally { set(all) }
}
const rows: [string, Row, Seat][] = [
  ...BUILDINGS.map((b): [string, Row, Seat] => [`здание ${b.name}`, b, (s, r) => { s.own = b.id; s.plots[HERE] = { ...s.plots[HERE]!, building: { uid: 900, id: b.id, star: false, grown: int(r, 0, 20), fortified: false, capsule: false, station: false, cursed: false } } }]),
  ...BUILDINGS.map((b): [string, Row, Seat] => [`руина ${b.ruin.name}`, b.ruin, (s, r) => {
    const at = s.plots[HERE]!
    s.plots[HERE] = { ...at, building: b.ruin.effects.some((e) => e.on === 'dig') ? null : at.building, ruins: [...at.ruins, { uid: 900, id: b.id, star: false, grown: int(r, 0, 20) }] }
    if (b.era === 5) s.epoch = 5
  }]),
  ...FINDS.map((f): [string, Row, Seat] => [`находка ${f.name}`, f, (s) => { s.finds = [f.id] }]),
  ...FIND_SETS.map((x): [string, Row, Seat] => [`набор ${x.name}`, x, (s) => { s.finds = FINDS.filter((f) => f.set === x.id).map((f) => f.id) }]),
  ...LEGENDS.map((l): [string, Row, Seat] => [`легенда ${l.name}`, l, () => {}]),
  ...TERRAIN.map((t): [string, Row, Seat] => [`рельеф ${t.name}`, t, (s) => { s.plots[HERE] = { ...s.plots[HERE]!, terrain: t.id as TerrainId } }]),
]
test('каждый эффект содержимого где-то меняет итог', () => {
  const idle = rows.flatMap(([name, row, seat]) => row.effects.flatMap((e, i) => (proves(row, i, seat) ? [] : [`${name}: ${e.rule ?? e.do}`])))
  assert.deepEqual(idle, [])
})
