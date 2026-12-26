// Прогон ботов: npm run bots печатает короткие таблицы за минуту, npm run bots -- --full пишет подробные в docs/BALANCE.md.
// Ещё ключи: --runs <множитель числа забегов>, --only <части названий строк через точку с запятой>, --save <файл>: забеги копятся в нём кусками, --limit <секунд на кусок>. Вторая волна: WAVE=2 npm run bots.
import { fork } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import * as CONTENT from '../src/content/index.ts'
import { BUILDINGS, FINDS, FIRST_RUN, HILLS, LEGENDS, TRADITIONS, WAVE } from '../src/content/index.ts'
import { core } from '../src/core/index.ts'
import type { Command, GameState, RunConfig } from '../src/core/types.ts'
import { LEVELS, PAIRS, fullConfig, newMind, next, type Level } from './brain.ts'

type Profile = 'lesson' | 'early' | 'middle' | 'full'
interface Row { name: string; hill: string; step: number; level: Level; profile: Profile; digger?: boolean; quick: number; full: number }
/** Что запомнили про один забег. */
interface Run {
  row: number; i: number; pair: number; won: boolean; glory: number[]; commands: number; coins: number[]; work: Record<string, number>; legends: string[]; dug: number
  offered: Record<string, number>; built: Record<string, number>; share: Record<string, number>; shown: string[]; taken: string[]; finale: number; best: string
}

// Чем обычно владеет игрок, когда приходит на холм: билетов к этому времени хватает примерно на такой музей.
const EARLY = ['doomFlood'], MIDDLE = ['hallMerchants', 'hallUndertakers', 'doomFlood', 'doomQuake', 'doomInvasion', 'fundRelics', 'fundTools', 'fundTreasury', 'restorer', 'patron']
function config(row: Row, seed: string, pair: number): RunConfig {
  if (row.profile === 'lesson') return { ...FIRST_RUN, seed }
  const all = fullConfig(seed, row.hill, PAIRS[pair]!, row.step)
  if (row.profile === 'full') return all
  const own = row.profile === 'early' ? EARLY : MIDDLE, late = row.profile === 'middle'
  return {
    ...all, features: late ? ['gifts', 'shop', 'omens', 'restore'] : ['gifts', 'shop', 'omens'], exhibits: late ? ['patron'] : [],
    dooms: ['fire', 'eruption', 'flood', ...(late ? ['quake', 'invasion'] as const : [])], finds: FINDS.filter((f) => !f.from || own.includes(f.from)).map((f) => f.id),
  }
}
/** На первом холме открыты только жрецы и кузнецы, на втором ещё купцы, дальше все. */
const pairs = (row: Row) => (row.profile === 'lesson' || row.profile === 'early' ? 1 : row.hill === 'river' && row.profile === 'middle' ? PAIRS.flatMap((p, i) => (p.every((t) => ['priests', 'smiths', 'merchants'].includes(t)) ? [i] : [])) : PAIRS.length)

const row = (name: string, hill: string, level: Level, profile: Profile, quick: number, full: number, more: Partial<Row> = {}): Row => ({ name, hill, level, profile, step: 0, quick, full, ...more })
const ladder = (hill: string, profile: Profile, quick: number[], full: number[]) => (Object.keys(LEVELS) as Level[]).map((level, i) => row(`${HILLS.find((h) => h.id === hill)!.name}, ${LEVELS[level]}`, hill, level, profile, quick[i]!, full[i]!))
export const ROWS: Row[] = [
  row('Учебный забег, Новичок', 'knoll', 'novice', 'lesson', 100, 150),
  ...ladder('knoll', 'early', [80, 50, 24, 20], [150, 60, 20, 20]),
  ...ladder('river', 'middle', [50, 30, 20, 18], [60, 72, 30, 30]),
  ...ladder('ore', 'full', [24, 30, 24, 20], WAVE >= 2 ? [40, 84, 112, 112] : [40, 72, 72, 72]),
  ...(WAVE >= 2 ? ['peat', 'ridge'].flatMap((hill) => ladder(hill, 'full', [0, 28, 0, 0], [0, 56, 28, 0])) : []),
  ...[1, 2, 3, 4].map((step) => row(`Рудная гора, ступень ${step}, ${LEVELS.master}`, 'ore', 'master', 'full', 0, 16, { step })),
  ...(['strong', 'master'] as const).map((level) => row(`Рудная гора, ступень 5, ${LEVELS[level]}`, 'ore', level, 'full', 18, level === 'master' ? 56 : 28, { step: 5 })),
  row('Расхитители', 'ore', 'strong', 'full', 12, WAVE >= 2 ? 56 : 36, { digger: true }),
]

export function play(index: number, i: number): Run {
  const r = ROWS[index]!, list = pairs(r), pair = Array.isArray(list) ? list[i % list.length]! : i % list, seed = `${r.hill}-${i}`
  const mind = newMind(seed, r.level, r.digger)
  let state = core.createRun(config(r, seed, pair)).state
  const out: Run = { row: index, i, pair, won: false, glory: [], commands: 0, coins: [], work: {}, legends: [], dug: 0, offered: {}, built: {}, share: {}, shown: [], taken: [], finale: 0, best: '' }
  const bump = (rec: Record<string, number>, key: string, n = 1) => { rec[key] = (rec[key] ?? 0) + n }
  while (state.phase !== 'won' && state.phase !== 'lost') {
    const command: Command = next(state, mind), before: GameState = state, applied = core.apply(state, command)
    state = applied.state
    out.commands++
    if (before.epoch === before.epochs && command.type === 'endGeneration') out.best = [...core.city(before)].sort((a, b) => b.glory - a.glory).slice(0, 3).map((x) => `${before.plots[x.plot]!.building!.id} ${x.power}×${x.percent}%×${x.times}`).join(', ') + ' | ' + before.finds.join(' ')
    if (command.type === 'build') { for (const t of before.trays) bump(out.offered, t.id); bump(out.built, before.trays[command.tray]!.id) }
    if (['dig', 'move', 'refresh', 'fortify', 'capsule', 'wall', 'station', 'shaft', 'hire'].includes(command.type)) bump(out.work, command.type)
    for (const e of applied.events) {
      if (e.type === 'findOffered') out.shown.push(...e.options)
      if (e.type === 'shopOpened') out.shown.push(...e.shop.items.flatMap((x) => (x.kind === 'find' ? [x.id] : [])))
      if (e.type === 'findTaken') out.taken.push(e.id)
      if (e.type === 'scored') bump(out.share, before.plots[e.plot]!.building!.id, e.n)
      if (e.type === 'finaleScored') out.finale += e.n
      if (e.type === 'epochEnded') { out.glory.push(e.record.glory); out.coins.push(before.coins) }
    }
  }
  // Доля в славе своей эпохи, в процентах.
  for (const id of Object.keys(out.share)) out.share[id] = (out.share[id]! / Math.max(1, out.glory[BUILDINGS.find((b) => b.id === id)!.era - 1]!)) * 100
  return { ...out, won: state.phase === 'won', legends: [...state.stats.legends], dug: state.dug }
}

// ───────── Процессы ─────────

const FORKS = 4
/** Раздаёт забеги четырём процессам по одному: длинные и короткие строки не ждут друг друга. */
export function runAll(jobs: [row: number, i: number][], until = Infinity, each: (out: Run[]) => void = () => {}): Promise<Run[]> {
  return new Promise((resolve, reject) => {
    const out: Run[] = []
    let given = 0, idle = 0
    for (let k = 0; k < Math.min(FORKS, jobs.length); k++) {
      const child = fork(import.meta.filename, ['worker'])
      const give = () => { const job = performance.now() < until ? jobs[given++] : undefined; if (job) child.send(job); else { child.disconnect(); if (++idle === Math.min(FORKS, jobs.length)) resolve(out) } }
      child.on('message', (x: Run) => { out.push(x); each(out); give() })
      child.on('exit', (code) => { if (code) reject(new Error(`процесс бота упал: ${code}`)) })
      give()
    }
  })
}

// ───────── Таблицы ─────────

const mean = (list: readonly number[]) => list.reduce((a, b) => a + b, 0) / Math.max(1, list.length)
const quantile = (list: readonly number[], q: number) => { const a = [...list].sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(a.length * q))]! : NaN }
const wins = (list: readonly Run[]) => (list.length ? `${Math.round((list.filter((r) => r.won).length / list.length) * 100)}%` : '')
const num = (n: number) => (Number.isNaN(n) ? '' : n >= 10000 ? `${Math.round(n / 1000)} тыс.` : String(Math.round(n)))
const table = (head: readonly string[], rows: readonly (readonly (string | number)[])[]) => [head, head.map(() => '---'), ...rows].map((r) => `| ${r.join(' | ')} |`).join('\n')
const NAMES: Record<string, string> = Object.fromEntries(TRADITIONS.map((t) => [t.id, t.name.toLowerCase()]))
const pairName = (p: number) => PAIRS[p]!.map((t) => NAMES[t]).join(' и ')
const WORK: Record<string, string> = { dig: 'раскоп', move: 'перенос', refresh: 'обновление', fortify: 'укрепление', capsule: 'капсула', wall: 'стена', station: 'станция', shaft: 'шахта', hire: 'наём' }

function report(runs: readonly Run[], full: boolean): string {
  const of = (test: (r: Row) => boolean) => runs.filter((r) => test(ROWS[r.row]!)), out: string[] = []
  const say = (title: string, body: string) => out.push(`### ${title}\n${body}`)
  const live = ROWS.map((r, i) => ({ r, list: runs.filter((x) => x.row === i) })).filter((x) => x.list.length)

  say('Победы и длина забега', table(['Строка', 'Забегов', 'Побед', 'Чаще всего проигрывает в эпохе', 'Команд в забеге'], live.map(({ r, list }) => {
    const lost = [1, 2, 3, 4, 5].map((e) => list.filter((x) => !x.won && x.glory.length === e).length), worst = Math.max(...lost)
    return [r.name, list.length, wins(list), worst ? `${lost.indexOf(worst) + 1} (${worst})` : 'не проигрывает', Math.round(quantile(list.filter((x) => x.won).map((x) => x.commands), 0.5)) || '']
  })))
  say('Слава по эпохам: четверть забегов ниже, середина, четверть выше', table(['Строка', '1', '2', '3', '4', '5'], live.map(({ r, list }) => [r.name, ...[0, 1, 2, 3, 4].map((e) => {
    const g = list.flatMap((x) => (x.glory[e] === undefined ? [] : [x.glory[e]!]))
    return g.length ? `${num(quantile(g, 0.25))} / ${num(quantile(g, 0.5))} / ${num(quantile(g, 0.75))}` : ''
  })])))

  const ore = of((r) => r.hill === 'ore' && r.step === 0 && !r.digger && (r.level === 'strong' || r.level === 'master')), last = (list: readonly Run[]) => num(quantile(list.flatMap((x) => x.glory[4] ?? []), 0.5))
  const diggers = of((r) => !!r.digger), hard = of((r) => r.step === 5)
  if (ore.length || diggers.length) say('Пары традиций на Рудной горе', table(['Пара', 'Побед сильного и мастера', 'Слава пятой эпохи', 'Побед на пятой ступени', 'Расхитители: побед', 'слава', 'раскопано руин'], PAIRS.map((_, p) => {
    const a = ore.filter((x) => x.pair === p), d = diggers.filter((x) => x.pair === p)
    return [pairName(p), wins(a), last(a), wins(hard.filter((x) => x.pair === p)), wins(d), last(d), d.length ? Math.round(mean(d.map((x) => x.dug))) : '']
  })))
  if (ore.length) {
    const e = [0, 1, 2, 3, 4]
    say('Труд и монеты, Рудная гора', [
      table(['Дело', ...Object.values(WORK)], [['Раз за забег', ...Object.keys(WORK).map((k) => mean(ore.map((x) => x.work[k] ?? 0)).toFixed(1))]]),
      table(['Монет в конце эпохи', '1', '2', '3', '4', '5'], [['С купцами', ...e.map((k) => num(mean(ore.filter((x) => pairName(x.pair).includes('купцы')).flatMap((x) => x.coins[k] ?? []))))], ['Без купцов', ...e.map((k) => num(mean(ore.filter((x) => !pairName(x.pair).includes('купцы')).flatMap((x) => x.coins[k] ?? []))))]]),
    ].join('\n\n'))
  }
  /** Насколько чаще побеждают те, кто взял, чем те, кому только показали. Сравниваем внутри одной строки и одной пары, иначе сильная пара хвалит все свои здания. */
  const lift = (list: readonly Run[], took: (x: Run) => boolean) => {
    const groups = new Map<string, { yes: number[]; no: number[] }>()
    for (const x of list) { const key = `${x.row}|${x.pair}`, g = groups.get(key) ?? { yes: [], no: [] }; groups.set(key, g); g[took(x) ? 'yes' : 'no'].push(x.won ? 100 : 0) }
    let sum = 0, weight = 0
    for (const { yes, no } of groups.values()) if (yes.length && no.length) { const w = (yes.length * no.length) / (yes.length + no.length); sum += w * (mean(yes) - mean(no)); weight += w }
    return weight < 12 ? '' : String(Math.round(sum / weight))
  }
  const deep = of((r) => r.hill === 'ore' && !r.digger && (r.level === 'strong' || r.level === 'master'))
  if (deep.length) {
    const sum = (key: 'offered' | 'built', id: string) => deep.reduce((n, x) => n + (x[key][id] ?? 0), 0)
    const houses = BUILDINGS.map((b) => {
      const offered = sum('offered', b.id), built = sum('built', b.id), with_ = deep.filter((x) => x.built[b.id]), copies = with_.reduce((n, x) => n + x.built[b.id]!, 0)
      const lifted = lift(deep.filter((x) => x.offered[b.id]), (x) => !!x.built[b.id])
      return { b, offered, lifted, take: built / Math.max(1, offered), share: with_.reduce((n, x) => n + (x.share[b.id] ?? 0), 0) / Math.max(1, copies) }
    })
    const line = (list: typeof houses) => table(['Здание', 'Эпоха', 'Традиция', 'Предложено', 'Взято', 'Славы эпохи на одно', 'Побед с ним больше на'], list.map((h) => [h.b.name, h.b.era, h.b.tradition ? NAMES[h.b.tradition]! : 'общее', h.offered, `${Math.round(h.take * 100)}%`, `${h.share.toFixed(1)}%`, h.lifted]))
    const sorted = houses.filter((h) => h.offered >= 10).sort((a, b) => a.take - b.take)
    if (full) say('Все здания по доле взятых', line(sorted))
    else { say('Реже всего берут', line(sorted.slice(0, 8))); say('Чаще всего берут', line(sorted.slice(-8).reverse())) }

    const finds = FINDS.map((f) => {
      const shown = deep.reduce((n, x) => n + x.shown.filter((id) => id === f.id).length, 0), taken = deep.reduce((n, x) => n + x.taken.filter((id) => id === f.id).length, 0)
      return { f, shown, take: taken / Math.max(1, shown), lifted: lift(deep.filter((x) => x.shown.includes(f.id)), (x) => x.taken.includes(f.id)) }
    }).filter((x) => x.shown >= 5).sort((a, b) => a.take - b.take)
    say('Находки', table(['Находка', 'Показано', 'Взято', 'Побед с ней больше на'], (full ? finds : [...finds.slice(0, 4), ...finds.slice(-4)]).map((x) => [x.f.name, x.shown, `${Math.round(x.take * 100)}%`, x.lifted])))
    say('Легенды: в какой доле забегов складываются', table(LEGENDS.map((l) => l.name), [LEGENDS.map((l) => `${Math.round((deep.filter((x) => x.legends.includes(l.id)).length / deep.length) * 100)}%`)]))
    say('Финал', `В победных забегах финал приносит ${Math.round(mean(deep.filter((x) => x.won).map((x) => (x.finale / x.glory[4]!) * 100)))}% славы пятой эпохи.`)
  }
  return out.join('\n\n')
}

/** Отпечаток чисел содержимого: тексты не в счёт. Забеги с разными числами смешивать нельзя. */
export const STAMP = createHash('sha1').update(JSON.stringify(CONTENT, (k, v) => (['text', 'need', 'best', 'name', 'upside', 'GUIDE', 'TERMS', 'REFUSALS', 'HALLS'].includes(k) ? undefined : v))).digest('hex')

const DOC = new URL('../docs/BALANCE.md', import.meta.url), MARK = ['<!-- таблицы ботов: пишет npm run bots -- --full -->', '<!-- конец таблиц -->'] as const

if (process.argv[2] === 'worker') process.on('message', ([r, i]: [number, number]) => process.send!(play(r, i)))
else if (import.meta.main) {
  const arg = (name: string) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? null : process.argv[i + 1] ?? '' }
  const full = process.argv.includes('--full'), scale = Number(arg('runs') ?? 1), only = arg('only'), start = performance.now()
  const jobs = ROWS.flatMap((r, k) => (only && !only.split(';').some((x) => r.name.includes(x)) ? [] : Array.from({ length: Math.round((full ? r.full : r.quick) * scale) }, (_, i): [number, number] => [k, i])))
  // Строки идут вперемешку: прогон можно оборвать, и у каждой строки будет своя доля забегов.
  const size = (k: number) => jobs.filter((x) => x[0] === k).length, sizes = new Map(ROWS.map((_, k) => [k, size(k)]))
  jobs.sort((a, b) => (a[1] + 1) / sizes.get(a[0])! - (b[1] + 1) / sizes.get(b[0])!)
  // Очередь heavy общая, поэтому длинный прогон идёт кусками по limit секунд: повтори команду, и он продолжит с сохранённого места.
  const save = arg('save'), limit = Number(arg('limit') ?? (save ? 165 : 9999)), old = save && existsSync(save) ? (JSON.parse(readFileSync(save, 'utf8')) as { stamp: string; runs: Run[] }) : null
  if (old && old.stamp !== STAMP) throw new Error(`${save} записан с другими числами: возьми новый файл`)
  const done = new Set(old?.runs.map((x) => `${x.row}|${x.i}`)), rest = jobs.filter(([r, i]) => !done.has(`${r}|${i}`)), keep = (list: readonly Run[]) => { if (save) writeFileSync(save, JSON.stringify({ stamp: STAMP, runs: [...(old?.runs ?? []), ...list] })) }
  let saved = 0
  const fresh = rest.length ? await runAll(rest, start + limit * 1000, (list) => { if (performance.now() - saved > 5000) { saved = performance.now(); keep(list) } }) : []
  keep(fresh)
  const runs = [...(old?.runs ?? []), ...fresh], text = report(runs, full)
  if (rest.length > fresh.length) console.log(`Осталось ${rest.length - fresh.length} забегов: повтори команду.`)
  console.log(`${text}\n\nВолна ${WAVE}, забегов ${runs.length}, ${Math.round((performance.now() - start) / 1000)} с.`)
  if (full && !only && rest.length === fresh.length) {
    const doc = readFileSync(DOC, 'utf8'), [a, b] = [doc.indexOf(MARK[0]), doc.indexOf(MARK[1])]
    if (a < 0 || b < 0) throw new Error('В docs/BALANCE.md нет места для таблиц')
    writeFileSync(DOC, `${doc.slice(0, a)}${MARK[0]}\n${text}\n${doc.slice(b)}`)
  }
}
