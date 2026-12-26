// Готовит сохранения для проверки поздней игры: ранние эпохи проходит бот, нужные места выбираются из его забегов.
//   nice node tools/steps/tester/seeds.ts        пишет .shots/tester/saves/*.json
import { writeFileSync } from 'node:fs'
import { core } from '../../../src/core/index.ts'
import type { DoomId, GameState, RunConfig } from '../../../src/core/types.ts'
import { fullConfig, newMind, next, type Level } from '../../brain.ts'

const save = (name: string, s: GameState) => { writeFileSync(`.shots/tester/saves/${name}.json`, JSON.stringify(s)); console.log(name, 'эпоха', s.epoch, 'поколение', s.generation, s.phase, s.glory + '/' + s.goal, 'монет', s.coins, s.doom.id, JSON.stringify(s.raids), 'стены', s.walls.join()) }
/** Проходит забег и отдаёт каждое состояние; take вернёт имя, если его надо сохранить. */
function walk(cfg: RunConfig, level: Level, take: (s: GameState) => string | null, skipWalls = false) {
  const mind = newMind(cfg.seed, level)
  let s = core.createRun(cfg).state
  for (let i = 0; i < 400 && s.phase !== 'won' && s.phase !== 'lost'; i++) {
    const name = take(s)
    if (name) save(name, s)
    let c = next(s, mind)
    if (skipWalls && c.type === 'wall') c = s.built ? { type: 'endGeneration' } : next({ ...s, labor: 0, coins: 0 }, mind)
    s = core.apply(s, c).state
  }
  console.log('  ', cfg.seed, cfg.traditions.join('+'), 'ступень', cfg.step, s.phase, s.history.map((h) => `${h.glory}/${h.goal}`).join(' '))
  return s
}
const start = (era: number, name: string) => (s: GameState) => (s.epoch === era && s.phase === 'build' && s.generation === 1 && !s.built && s.labor > 0 && !done.has(name) ? (done.add(name), name) : null)
const done = new Set<string>()
const once = (name: string, ok: boolean) => (ok && !done.has(name) ? (done.add(name), name) : null)

// Свой забег: строители и мудрецы, воины и землепашцы. С четвёртой эпохи играю сам.
walk(fullConfig('поздняя-1', 'ore', ['builders', 'sages']), 'strong', (s) => start(4, 'late-a')(s) ?? start(5, 'late-a5')(s))
walk(fullConfig('поздняя-2', 'ore', ['farmers', 'warriors']), 'strong', (s) => start(4, 'late-b')(s) ?? start(5, 'late-b5')(s))
walk(fullConfig('ступень-5', 'ore', ['priests', 'warriors'], 5), 'master', (s) => start(3, 'step5')(s))
// Каждая катастрофа перед последним ходом, набег у открытого края.
for (const doom of ['quake', 'meteor', 'plague', 'invasion', 'flood'] as DoomId[]) {
  const cfg = { ...fullConfig('беда-' + doom, 'ore', ['builders', 'warriors']), dooms: [doom] }
  walk(cfg, 'strong', (s) => once('doom-' + doom, s.phase === 'build' && s.epoch === 3 && s.generation === 8 && s.built), true)
}
for (let i = 0; i < 6 && !done.has('raid'); i++) walk(fullConfig('набег-' + i, 'ore', ['farmers', 'warriors']), 'simple', (s) =>
  once('raid', s.phase === 'build' && s.built && core.city(s).filter((b) => b.robbed).length >= 2), true)
