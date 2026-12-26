// Доигрывает эпоху жадно: постройка и труд с самым большим доходом этого хода. Печатает команды для play.ts и пять лучших вариантов хода.
//   node tools/steps/tester/think.ts сохранение 'первый ход; второй ход' [до поколения]
import { readFileSync } from 'node:fs'
import { core } from '../../../src/core/index.ts'
import type { Command, GameState } from '../../../src/core/types.ts'
import { parse } from './sim.ts'
const [, , file, fixed = '', until = '8'] = process.argv
const word = (c: any) => c.type === 'build' ? `b ${c.tray + 1} ${c.plot}` : c.type === 'fortify' ? `fort ${c.plot}` : c.type === 'move' ? `move ${c.from} ${c.to}` : c.type === 'capsule' ? `cap ${c.plot}` : `${c.type} ${c.side ?? c.plot ?? ''}`
const worth = (s: GameState) => { const f: any = core.forecast(s, { type: 'endGeneration' }); return s.glory + core.city(s).reduce((a, b) => a + b.glory, 0) + (s.epoch === s.epochs && s.generation === 8 ? f.finale?.after ?? f.finale ?? 0 : 0) }
let s: GameState = JSON.parse(readFileSync(`.shots/tester/saves/${file}.json`, 'utf8'))
const given = fixed.split(';').map((x) => x.trim()).filter(Boolean)
const all: string[] = []
while (s.phase === 'build' && s.generation <= +until) {
  const line: string[] = [], hand = given.shift()
  if (hand) for (const x of hand.split(',')) { const c = parse(x); if (core.check(s, c)) { console.log('ОТКАЗ', x); break } s = core.apply(s, c).state; line.push(x.trim()) }
  else {
    const builds = s.trays.flatMap((t, tray) => s.plots.flatMap((_, plot) => { const c: Command = { type: 'build', tray, plot }; if (core.check(s, c)) return []; const n = core.apply(s, c).state; return [{ c, n, v: worth(n) - worth(s), name: `${t.id} на ${plot}` }] })).sort((a, b) => b.v - a.v)
    const perTray = s.trays.map((t, i) => builds.find((b) => (b.c as any).tray === i)).filter(Boolean)
    console.log(`  ${s.epoch}.${s.generation} лучшие по лоткам: ${perTray.map((b) => `${b!.name} +${b!.v}`).join(' · ')}; второе место того же лотка: +${builds.filter((b) => (b.c as any).tray === (builds[0]!.c as any).tray)[1]?.v}`)
    if (builds[0]) { s = builds[0].n; line.push(word(builds[0].c)) }
    for (let k = 0; k < (process.env.LAZY ? 0 : 8) && s.labor > 0 && !s.choice; k++) {
      const base = worth(s), sides = (['left', 'right', 'front', 'back'] as const).map((side) => ({ type: 'wall', side }) as Command), moves = process.env.MOVE ? s.plots.flatMap((p, from) => p.building ? s.plots.map((_, to) => ({ type: 'move', from, to }) as Command) : []) : [], tools = [...sides, ...moves, ...s.plots.flatMap((_, plot) => ([{ type: 'station', plot }, { type: 'shaft', plot }, { type: 'fortify', plot }, { type: 'capsule', plot }] as Command[]))].filter((c) => !core.check(s, c)).map((c) => ({ c, n: core.apply(s, c).state })).map((x) => ({ ...x, v: worth(x.n) - base })).sort((a, b) => b.v - a.v)
      if (!tools[0] || tools[0].v <= 0) break
      s = tools[0].n; line.push(word(tools[0].c)); console.log(`     труд: ${word(tools[0].c)} +${tools[0].v}`)
    }
  }
  const f: any = core.forecast(s, { type: 'endGeneration' }), was = s, income = core.city(s).reduce((a, b) => a + b.glory, 0)
  s = core.apply(s, { type: 'endGeneration' }).state
  all.push(line.join(', ')); console.log(`${was.epoch}.${was.generation}: ${line.join(', ')} | слава ${was.glory}, доход ${income}, финал ${JSON.stringify(f.finale)} → ${s.epoch === was.epoch && s.phase === 'build' ? s.glory : JSON.stringify(s.history.at(-1))}`)
}
console.log('ХОДЫ', all.join(', end, '))
