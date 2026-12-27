import type { Page } from 'playwright-core'
import { home } from './seen.ts'
import { GUIDE } from '../../src/content/tutorial.ts'
import { POCKETS } from '../../src/ui/lessons.ts'

// Обучение целиком: послушный игрок проходит первый забег по подсказкам. Каждая приходит один раз и в своём порядке,
// а предметы стола появляются вместе со своим уроком. LESSON_SHOTS=pick,goal,labor снимает эти моменты.
// LAZY=1: игрок никогда не тратит труд и не берёт инструменты. Уроки, которым труд не нужен, всё равно приходят, а предметы стола не опаздывают.
const LAZY = !!process.env.LAZY
/** Дела, за которые платят трудом: ленивый игрок их видит и ничего не делает. */
const WORK = new Set(['labor', 'dig', 'fortify', 'wall'])
// Без этих подсказок урок неполный. star, fortify и legend зависят от того, что выпало.
const MUST = LAZY ? ['pick', 'place', 'end', 'beside', 'goal', 'labor', 'star', 'doom', 'layers', 'core', 'above', 'wall', 'finale'] : ['pick', 'place', 'end', 'beside', 'goal', 'labor', 'doom', 'layers', 'core', 'above', 'dig', 'wall', 'finale', 'museum']
const plain = (s: string) => s.replace(/\[\[([^\]|]+)\|?([^\]]*)\]\]/g, (_, a: string, b: string) => b || a)

/** Какой это урок. У урока укрепления три текста: дом погибнет, потеряет звезду или погибнет перед финалом. */
const lesson = (text: string | null) => !text ? undefined : /^Катастрофа (отнимет|погубит)/.test(text) ? 'fortify' : [...GUIDE, ...POCKETS].find((g) => plain(g.text) === text)?.id

/** Что лежит на столе. */
const DESK = `(() => {
  const on = (s) => { const e = document.querySelector('.hud ' + s); return !!e && e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && e.getBoundingClientRect().right > 0 }, out = []
  if (on('.core-glass')) out.push('керн'); if (on('.doom')) out.push('катастрофа'); if (document.querySelector('.doom .fate')) out.push('звёзды на знаке')
  if (on('.belt-labor')) out.push('пояс ' + [...document.querySelectorAll('.pocket')].map((e) => e.dataset.deed).sort().join('+'))
  if (on('.case-cell')) out.push('витрина'); if (on('.core-legend')) out.push('легенды'); if (on('.speed')) out.push('скорость')
  return out })()`
/** Что должно и что не должно лежать на столе в момент урока. */
const TABLE: Record<string, { yes?: string[]; no?: string[] }> = {
  pick: { no: ['керн', 'катастрофа', 'пояс', 'витрина', 'легенды', 'скорость'] }, end: { no: ['керн', 'катастрофа', 'пояс', 'витрина', 'скорость'] }, beside: { yes: ['скорость', 'катастрофа'], no: ['керн', 'пояс'] },
  goal: { yes: ['катастрофа'], no: ['керн', 'пояс', 'звёзды на знаке'] }, labor: { yes: ['катастрофа', 'пояс move+refresh'], no: ['керн', 'витрина'] }, layers: { yes: ['керн', 'пояс move+refresh', 'звёзды на знаке'], no: ['витрина', 'легенды'] },
  dig: { yes: ['пояс dig+move+refresh'], no: ['витрина'] }, wall: { yes: ['wall', 'витрина'] }, legend: { yes: ['легенды'] },
}

export default async (page: Page, shot: (name: string) => Promise<void>) => {
  page.setDefaultTimeout(4000)
  const wait = (ms: number) => page.waitForTimeout(ms), get = <T>(code: string) => page.evaluate(code) as Promise<T>
  const idle = async () => { await wait(40); await get('window.game.skip()'); await page.waitForFunction('!window.game.playing') }
  const send = async (command: string) => { await get(`void window.game.send(${command})`); await idle() }
  await get(`localStorage.clear(); localStorage.setItem('sloy.settings', JSON.stringify({ music: 0, sfx: 0, speed: 4, calm: ${!process.env.LESSON_SHOTS}, hints: true }))`)
  await page.goto(home(page)); await page.waitForFunction('window.ready === true')
  await get(`window.game.start({ hill: 'knoll', step: 0, traditions: ['priests', 'smiths'], seed: 'урок' })`); await idle()

  /** Лучшая постройка по прогнозу. near: только вплотную к городу, ruins: только над руинами. */
  const best = (only: '' | 'near' | 'ruins') => get<{ tray: number; plot: number } | null>(`(() => {
    const g = window.game, s = g.state, w = s.width, near = (i) => s.plots.some((p, j) => p.building && Math.abs((i % w) - (j % w)) + Math.abs(Math.floor(i / w) - Math.floor(j / w)) === 1)
    let top = null, v = -1e9
    s.trays.forEach((_, tray) => s.plots.forEach((p, plot) => {
      const c = { type: 'build', tray, plot }
      if (g.core.check(s, c) || (${LAZY} && '${only}' !== 'near' && p.building) || ('${only}' === 'near' && (!near(plot) || p.building)) || ('${only}' === 'ruins' && !p.ruins.length)) return
      const f = g.core.forecast(s, c), n = f.after + f.glory
      if (n > v) { v = n; top = { tray, plot } }
    }))
    return top })()`)
  const build = async (only: '' | 'near' | 'ruins') => { const b = (await best(only)) ?? (await best('')); if (b) await send(`{ type: 'build', tray: ${b.tray}, plot: ${b.plot} }`) }
  const plotOf = (test: string) => get<number>(`window.game.state.plots.findIndex((p) => ${test})`)
  const act: Record<string, () => Promise<void>> = {
    pick: () => page.keyboard.press('Digit1'), place: () => build(''), beside: () => build('near'), above: () => build('ruins'),
    end: async () => { await page.keyboard.press('Space'); await idle() },
    labor: async () => { await page.keyboard.press('KeyE'); await idle() },
    star: async () => { const [tray, plot] = await get<[number, number]>(`(() => { const s = window.game.state; for (let t = 0; t < s.trays.length; t++) { const p = s.plots.findIndex((x) => x.building?.id === s.trays[t].id && !x.building.star); if (p >= 0) return [t, p] } return [0, 0] })()`); await send(`{ type: 'build', tray: ${tray}, plot: ${plot} }`) },
    layers: async () => { await page.keyboard.down('Shift'); await wait(150); await page.keyboard.up('Shift') },
    core: async () => { await get(`window.game.point({ plot: ${await plotOf('p.ruins.length')} })`); await wait(1000); await get('window.game.point(null)') },
    dig: async () => { await send(`{ type: 'dig', plot: ${await plotOf('!p.building && p.ruins.length')} }`); await wait(300); await page.keyboard.press('Digit1'); await idle() },
    fortify: async () => { const n = await plotOf(`p.building && !window.game.core.check(window.game.state, { type: 'fortify', plot: window.game.state.plots.indexOf(p) })`); await send(`{ type: 'fortify', plot: ${n} }`) },
    wall: async () => send(`{ type: 'wall', side: window.game.state.raids.flatMap((r) => r.sides).find((x) => !window.game.state.walls.includes(x)) }`),
  }
  /** Обычный ход. В Древности сначала берём здание, потом ставим: с ним в руке появляется подсказка о руинах. */
  const move = async () => {
    if (await get<boolean>('!window.game.state.built && window.game.state.trays.length > 0')) {
      if (await get<boolean>(`window.game.state.epoch === 2 && window.game.hand === null`)) { const b = await best(''); return void (await get(`window.game.take({ kind: 'tray', tray: ${b?.tray ?? 0} })`)) }
      await build('')
    } else { await page.keyboard.press('Space'); await idle() }
  }
  const came: string[] = [], log: string[] = [], table: string[] = [], shots = (process.env.LESSON_SHOTS ?? '').split(',')
  let was = '', reloaded = false
  let left = 0
  const late = new Set<string>()
  for (let i = 0; i < 170 && !left; i++) {
    await wait(380)
    if (await page.locator('.result.on').count()) break
    if (await page.locator('.epoch-screen.on').count()) { await page.mouse.click(960, 540); continue }
    if (await page.locator('.omen-go').count()) { await page.locator('.omen-go').click(); continue }
    if (await page.locator('.find-screen.on').count()) { await page.keyboard.press('Digit1'); await idle(); continue }
    if (LAZY && (await get<boolean>(`window.game.state?.phase === 'build' && !window.game.playing && !document.querySelector('.epoch-screen')`))) {
      const [e, g] = await get<[number, number]>('[window.game.state.epoch, window.game.state.generation]'), desk = (await get<string[]>(DESK)).join(', ')
      for (const [due, what] of [[e > 1 || g >= 4, 'move+refresh'], [e > 1, 'керн'], [e > 2 || (e === 2 && g >= 3), 'dig'], [e > 1 || g >= 3, 'катастрофа'], [e > 2, 'wall']] as const) if (due && !desk.includes(what)) late.add(`${what}: эпоха ${e}, поколение ${g}`)
    }
    const text = await get<string | null>(`document.querySelector('.hint.on p')?.textContent ?? null`), id = lesson(text)
    if (id) {
      const where = await get<string>('`эпоха ${window.game.state.epoch}, поколение ${window.game.state.generation}`')
      if (came.at(-1) !== id || came.filter((x) => x === id).length > 1) log.push(`${id} (${where})`)
      came.push(id)
      if (shots.includes(id)) { await wait(420); await shot(`lesson-${id}`) } else if (shots[0]) await wait(700)
      const desk = await get<string[]>(DESK), all = desk.join(', ') || 'пусто'
      if (all !== was) { log.push(`[${all}]`); was = all }
      const t = LAZY ? undefined : TABLE[id], lost = (t?.yes ?? []).filter((x) => !all.includes(x)), early = (t?.no ?? []).filter((x) => all.includes(x))
      if (lost.length || early.length) table.push(`${id}: ${[lost.length && `нет: ${lost.join(', ')}`, early.length && `рано: ${early.join(', ')}`].filter(Boolean).join('; ')}`)
      // Перезагрузка посреди урока: всё, что въехало, уже лежит на месте и второй раз не выезжает.
      if (id === 'dig' && !reloaded && !LAZY) {
        reloaded = true
        await page.reload(); await page.waitForFunction('window.ready === true'); await page.getByRole('button', { name: 'Продолжить' }).click(); await wait(150)
        const moved = await get<number>(`document.querySelectorAll('.arrive, .sewn:not([data-deed="dig"])').length`); await wait(700)
        const now = (await get<string[]>(DESK)).join(', ')
        if (now !== all) table.push(`после перезагрузки стол другой: ${now}`)
        if (moved) table.push(`после перезагрузки предметы выехали снова: ${moved}`)
      }
      if (!LAZY && came.filter((x) => x === id).length > 3) { log.push(`${id} повторяется`); break }
      if (LAZY && WORK.has(id)) { await move(); continue }
      if (act[id]) await act[id]!()
      else await page.locator('.hint-ok').click()
      continue
    }
    await move()
  }
  await wait(500)
  const end = await get<string>(`window.game.state?.phase ?? 'нет забега'`)
  if (await page.locator('.result.on').count()) {
    await page.getByRole('button', { name: 'В музей' }).click(); await wait(900)
    const text = await get<string | null>(`document.querySelector('.hint.on p')?.textContent ?? null`), id = lesson(text)
    if (id) { came.push(id); log.push(`${id} (музей)`) }
    await shot('tutorial-museum')
  }
  const missing = MUST.filter((x) => !came.includes(x)), twice = [...new Set(came)].filter((x) => came.filter((y) => y === x).length > 1)
  console.log(`Порядок: ${log.join(' → ')}`)
  console.log(`${table.length ? 'НЕТ' : 'да '} предметы приходят со своими уроками${table.length ? '\n     ' + table.join('\n     ') : ''}`)
  if (LAZY) console.log(`${late.size ? 'НЕТ' : 'да '} предметы стола приходят в срок и без уроков${late.size ? `: ${[...late].slice(0, 6).join('; ')}` : ''}`)
  console.log(`Конец забега: ${end}`)
  console.log(`${missing.length ? 'НЕТ' : 'да '} все уроки пришли${missing.length ? `, пропали: ${missing.join(', ')}` : ''}`)
  // Ленивому игроку уроки о труде возвращаются, это их работа.
  const again = LAZY ? twice.filter((x) => !WORK.has(x)) : twice
  console.log(`${again.length ? 'НЕТ' : 'да '} ни один урок не повторился${again.length ? `: ${again.join(', ')}` : ''}`)
}
