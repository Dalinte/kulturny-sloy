// Обдумывает забег без браузера: те же правила и прогнозы, что видит игрок. Ходы потом повторяет play.ts мышью.
//   node tools/steps/tester/sim.ts сохранение 'b 1 14, end, dig 6, take 0, station 3, move 1 2, refresh, hire, fort 3, cap 3, omen 0, buy 0 5, leave' [новое-имя]
import { readFileSync, writeFileSync } from 'node:fs'
import { core } from '../../../src/core/index.ts'
import { BUILDINGS } from '../../../src/content/index.ts'
import type { Command, GameState } from '../../../src/core/types.ts'

export function parse(text: string): Command {
  const [v, a, b] = text.trim().split(/\s+/), n = Number(a), m = Number(b)
  switch (v) {
    case 'b': return { type: 'build', tray: n - 1, plot: m }
    case 'dig': return { type: 'dig', plot: n }
    case 'take': return { type: 'takeFind', index: a === 'no' ? null : n, ...(b ? { replace: m } : {}) }
    case 'move': return { type: 'move', from: n, to: m }
    case 'fort': return { type: 'fortify', plot: n }
    case 'cap': return { type: 'capsule', plot: n }
    case 'station': return { type: 'station', plot: n }
    case 'shaft': return { type: 'shaft', plot: n }
    case 'wall': return { type: 'wall', side: a as never }
    case 'omen': return { type: 'chooseOmen', index: n }
    case 'buy': return { type: 'buy', item: n, ...(b ? { plot: m } : {}) }
    case 'end': return { type: 'endGeneration' }
    case 'leave': return { type: 'leaveShop' }
    default: return { type: v } as Command
  }
}
if (process.argv[1]?.endsWith('sim.ts')) main()
function main() {
const [file, line = '', out] = process.argv.slice(2)
let s: GameState = JSON.parse(readFileSync(`.shots/tester/saves/${file}.json`, 'utf8'))
const def = (id: string) => BUILDINGS.find((b) => b.id === id)!
for (const x of line.split(',').map((t) => t.trim()).filter(Boolean)) {
  const c = parse(x), no = core.check(s, c)
  if (no) { console.log('ОТКАЗ', x, no); break }
  const was = s, plaque = core.city(s).reduce((a, b) => a + b.glory, 0)
  s = core.apply(s, c).state
  if (c.type === 'endGeneration') console.log(`ход ${was.epoch}.${was.generation}: табло ${plaque}, слава ${was.glory} → ${s.epoch === was.epoch ? s.glory : 'эпоха ' + JSON.stringify(s.history.at(-1))}`)
}
if (out) writeFileSync(`.shots/tester/saves/${out}.json`, JSON.stringify(s))
const city = core.city(s)
console.log(`эпоха ${s.epoch}.${s.generation} ${s.phase} слава ${s.glory}/${s.goal} доход ${city.reduce((a, b) => a + b.glory, 0)} монет ${s.coins} труд ${s.labor} беда ${JSON.stringify(s.doom)} находки ${s.finds.join(' ')} раскопано ${s.dug}`)
if (s.choice) console.log('ВЫБОР', s.choice.options.join(' '), 'витрина', s.finds.join(' '))
if (s.omens) console.log('РАЗВИЛКА', JSON.stringify(s.omens))
if (s.shop) console.log('ЛАВКА', JSON.stringify(s.shop))
s.plots.forEach((p, i) => { const c = city.find((x) => x.plot === i); if (p.building || p.ruins.length || (p as any).terrain) console.log(' ', i, (p as any).terrain ?? '', p.building ? `[${p.building.id}${p.building.star ? '*' : ''}${(p.building as any).station ? ' ст' : ''} рост ${p.building.grown} = ${c?.glory}]` : '-', p.ruins.map((r) => r.id + (r.star ? '*' : '')).join(' ')) })
if (s.phase === 'build' && !s.built) s.trays.forEach((t, i) => {
  const d = def(t.id), list = s.plots.flatMap((_, plot) => { const c: Command = { type: 'build', tray: i, plot }; if (core.check(s, c)) return []; const f = core.forecast(s, c); return [{ plot, v: f.after - f.before + f.glory, fin: (f as any).finale, l: f.legends.filter((x) => x.formed).map((x) => x.id) }] }).sort((a, b) => b.v - a.v)
  console.log(`${i + 1} ${d.name} (${d.id}, ${d.occupation}, ${d.material}, сила ${d.power}${t.gift ? ', дар ' + JSON.stringify(t.gift) : ''}): ${list.slice(0, 7).map((x) => `${x.plot}:+${x.v}${x.l.length ? '!' + x.l.join('/') : ''}`).join(' ')}`)
})
}
