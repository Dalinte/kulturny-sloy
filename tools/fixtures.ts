// Записывает примеры для сцены и интерфейса: node tools/fixtures.ts → tests/fixtures/*.json
// Боты играют забеги, а из каждого хода остаётся самый богатый пример нужного вида.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { DOOMS } from '../src/content/index.ts'
import { core } from '../src/core/index.ts'
import type { Applied, Command, DoomId, GameEvent, GameState } from '../src/core/types.ts'
import { PAIRS, fullConfig, newMind, next, type Level } from './brain.ts'

const DIR = new URL('../tests/fixtures/', import.meta.url).pathname
type Score = number | false

const houses = (s: GameState) => s.plots.filter((p) => p.building).length
const depth = (s: GameState) => Math.max(...s.plots.map((p) => p.ruins.length))
const layers = (s: GameState) => s.plots.reduce((n, p) => n + p.ruins.length, 0)
/** Разнообразие города: здания, руины, звёзды, легенды, находки. */
const wealth = (s: GameState) => houses(s) * 3 + layers(s) + depth(s) * 2 + s.finds.length * 2 + Object.keys(s.legends).length * 4 + s.plots.filter((p) => p.building?.star).length * 2
const at = (hill: string, epoch: number, generation: number, more: (s: GameState) => Score = () => 0) => (s: GameState): Score => {
  if (s.config.hill !== hill || s.epoch !== epoch || s.generation !== generation || s.phase !== 'build' || s.built || s.choice) return false
  const x = more(s)
  return x === false ? false : wealth(s) + x
}
const STATES: Record<string, (s: GameState) => Score> = {
  'stone-4': at('river', 1, 4),
  'antiquity-3': at('river', 2, 3),
  'medieval-5': at('ore', 3, 5, (s) => s.walls.length > 0 && s.raids.some((r) => r.generation > 5) && s.walls.length * 3),
  'steam-6': at('ore', 4, 6, (s) => { const n = s.plots.filter((p) => p.building?.station).length; return n >= 3 && n * 3 }),
  'atom-7': at('ore', 5, 7, (s) => s.plots.some((p) => p.shaft && p.building) && s.finds.length >= core.slots(s) && depth(s) * 4),
  find: (s) => s.phase === 'build' && s.choice !== null && houses(s) >= 4 && s.choice.options.length * 20 + wealth(s),
  omen: (s) => s.phase === 'omen' && s.epoch === 4 && s.omens!.length * 10 + layers(s),
  shop: (s) => s.phase === 'shop' && s.epoch === 4 && s.shop!.items.length * 10 + layers(s) + s.coins / 4,
  won: (s) => s.phase === 'won' && wealth(s),
  lost: (s) => s.phase === 'lost' && wealth(s),
}

const count = (a: Applied, f: (e: GameEvent) => boolean) => a.events.filter(f).length
const from = (e: GameEvent) => ('from' in e && e.from && typeof e.from === 'object' ? e.from.at : null)
const built = (a: Applied) => count(a, (e) => e.type === 'built') === 1
const buried = (a: Applied) => count(a, (e) => e.type === 'buried' && e.reason === 'overbuilt')
/** Лучей от руин к новому зданию. */
const beams = (b: GameState, c: Command) => core.forecast(b, c).parts.filter((p) => p.from.at === 'ruin').length
const JOURNALS: Record<string, (b: GameState, c: Command, a: Applied) => Score> = {
  build: (b, c, a) => c.type === 'build' && built(a) && !buried(a) && beams(b, c) > 1 && beams(b, c) * 4 + count(a, (e) => from(e) === 'ruin') * 30 - count(a, (e) => e.type === 'legendFormed') * 10,
  bury: (b, c, a) => c.type === 'build' && buried(a) > 0 && beams(b, c) * 2 + a.events.length * 3,
  upgrade: (b, c, a) => c.type === 'build' && !built(a) && beams(b, c) * 2 + a.events.length,
  legend: (b, c, a) => c.type === 'build' && [1, 2].includes(count(a, (e) => e.type === 'legendFormed')) && beams(b, c) * 2 + a.events.length,
  generation: (b, c, a) => c.type === 'endGeneration' && a.state.generation === b.generation + 1 && !a.events.some((e) => e.type === 'raided') && a.events.some((e) => e.type === 'grew') && a.events.some((e) => e.type === 'coinsChanged' && e.reason === 'effect') && a.events.some((e) => e.type === 'scored' && e.time > 1) && 60 - Math.abs(a.events.length - 40),
  raid: (b, _c, a) => b.generation < 8 && a.events.some((e) => e.type === 'raided') && a.events.reduce((n, e) => n + (e.type === 'raided' ? e.robbed.length * 50 : 0), 0) + a.events.length,
  dig: (b, c, a) => c.type === 'dig' && a.events.length * 5 + wealth(b),
  finale: (b, _c, a) => a.events.some((e) => e.type === 'runEnded') && b.epoch === 5 && a.state.phase === 'won' && count(a, (e) => e.type === 'finaleScored') * 2 + wealth(b),
  ...Object.fromEntries(DOOMS.map((d) => [`doom-${d.id}`, (b: GameState, _c: Command, a: Applied): Score => {
    if (b.epoch === b.epochs || !a.events.some((e) => e.type === 'doomStruck' && e.doom.id === d.id) || !a.events.some((e) => e.type === 'epochEnded' && e.passed)) return false
    return new Set(a.events.map((e) => e.type)).size * 6 + count(a, (e) => ['drifted', 'folded', 'ashed', 'buildingLost', 'ruinLost', 'starred'].includes(e.type)) * 2 + b.epoch * 4 + houses(b)
  }])),
}

const top = new Map<string, { score: number; data: unknown }>()
const offer = (name: string, score: Score, data: () => unknown) => { if (score !== false && score > (top.get(name)?.score ?? -1)) top.set(name, { score, data: data() }) }

function record(seed: string, hill: string, pair: number, level: Level, dooms?: DoomId[]) {
  const config = { ...fullConfig(seed, hill, PAIRS[pair]!), ...(dooms && { dooms }) }, mind = newMind(seed, level)
  let state = core.createRun(config).state
  for (;;) {
    for (const [name, f] of Object.entries(STATES)) offer(`state-${name}`, f(state), () => state)
    if (state.phase === 'won' || state.phase === 'lost') return
    const before = state, command = next(state, mind), applied = core.apply(state, command)
    for (const [name, f] of Object.entries(JOURNALS)) offer(`journal-${name}`, f(before, command, applied), () => ({ before, command, applied }))
    // Боты не забывают про стены, поэтому ограбление записываем с тем же городом без стен.
    if (command.type === 'endGeneration' && state.walls.length) { const open = { ...state, walls: [] }, raid = core.apply(open, command); offer('journal-raid', JOURNALS.raid!(open, command, raid), () => ({ before: open, command, applied: raid })) }
    state = applied.state
  }
}

for (let i = 0; i < 6; i++) record(`образец-${i}`, 'ore', i, 'strong')
for (let i = 0; i < 6; i++) record(`образец-${i}`, 'ore', i, 'simple')
for (let i = 0; i < 4; i++) record(`образец-${i}`, 'river', i, 'strong')
for (let i = 0; i < 4; i++) record(`образец-${i}`, 'river', i, 'novice')
for (const [i, d] of DOOMS.entries()) for (const k of [0, 1]) record(`катастрофа-${k}`, 'ore', (i + k * 3) % 6, 'simple', [d.id])

const missing = [...Object.keys(STATES).map((x) => `state-${x}`), ...Object.keys(JOURNALS).map((x) => `journal-${x}`)].filter((x) => !top.has(x))
if (missing.length) throw new Error(`Не нашлось: ${missing.join(', ')}`)
rmSync(DIR, { recursive: true, force: true })
mkdirSync(DIR, { recursive: true })
for (const [name, { score, data }] of [...top].sort(([a], [b]) => a.localeCompare(b))) {
  const text = JSON.stringify(data)
  writeFileSync(`${DIR}${name}.json`, text + '\n')
  console.log(name.padEnd(22), String(Math.round(score)).padStart(4), `${(text.length / 1024).toFixed(1)} КБ`)
}
