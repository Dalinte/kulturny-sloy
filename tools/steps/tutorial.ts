import type { Page } from 'playwright-core'
import { GUIDE } from '../../src/content/tutorial.ts'

// Обучение целиком: послушный игрок проходит первый забег по подсказкам. Каждая приходит один раз и в своём порядке.
// Без этих подсказок урок неполный. star, fortify и legend зависят от того, что выпало.
const MUST = ['pick', 'place', 'end', 'beside', 'goal', 'labor', 'doom', 'layers', 'core', 'above', 'dig', 'wall', 'finale', 'museum']
const plain = (s: string) => s.replace(/\[\[([^\]|]+)\|?([^\]]*)\]\]/g, (_, a: string, b: string) => b || a)

export default async (page: Page, shot: (name: string) => Promise<void>) => {
  page.setDefaultTimeout(4000)
  const wait = (ms: number) => page.waitForTimeout(ms), get = <T>(code: string) => page.evaluate(code) as Promise<T>
  const idle = async () => { await wait(40); await get('window.game.skip()'); await page.waitForFunction('!window.game.playing') }
  const send = async (command: string) => { await get(`void window.game.send(${command})`); await idle() }
  await get(`localStorage.clear(); localStorage.setItem('settings', JSON.stringify({ music: 0, sfx: 0, speed: 4, calm: true, hints: true }))`)
  await page.goto(new URL('/', page.url()).href); await page.waitForFunction('window.ready === true')
  await get(`window.game.start({ hill: 'knoll', step: 0, traditions: ['priests', 'smiths'], seed: 'урок' })`); await idle()

  /** Лучшая постройка по прогнозу. near: только вплотную к городу, ruins: только над руинами. */
  const best = (only: '' | 'near' | 'ruins') => get<{ tray: number; plot: number } | null>(`(() => {
    const g = window.game, s = g.state, w = s.width, near = (i) => s.plots.some((p, j) => p.building && Math.abs((i % w) - (j % w)) + Math.abs(Math.floor(i / w) - Math.floor(j / w)) === 1)
    let top = null, v = -1e9
    s.trays.forEach((_, tray) => s.plots.forEach((p, plot) => {
      const c = { type: 'build', tray, plot }
      if (g.core.check(s, c) || ('${only}' === 'near' && (!near(plot) || p.building)) || ('${only}' === 'ruins' && !p.ruins.length)) return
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
  const came: string[] = [], log: string[] = []
  let left = 0
  for (let i = 0; i < 170 && !left; i++) {
    await wait(380)
    if (await page.locator('.result.on').count()) break
    if (await page.locator('.epoch-screen.on').count()) { await page.mouse.click(960, 540); continue }
    if (await page.locator('.omen-go').count()) { await page.locator('.omen-go').click(); continue }
    if (await page.locator('.find-screen.on').count()) { await page.keyboard.press('Digit1'); await idle(); continue }
    const text = await get<string | null>(`document.querySelector('.hint.on p')?.textContent ?? null`), id = text && GUIDE.find((g) => plain(g.text) === text)?.id
    if (id) {
      const where = await get<string>('`эпоха ${window.game.state.epoch}, поколение ${window.game.state.generation}`')
      if (came.at(-1) !== id || came.filter((x) => x === id).length > 1) log.push(`${id} (${where})`)
      came.push(id)
      if (came.filter((x) => x === id).length > 3) { log.push(`${id} повторяется`); break }
      if (act[id]) await act[id]!()
      else await page.locator('.hint-ok').click()
      continue
    }
    // Подсказки нет: обычный ход. С зданием в руке появляется подсказка о руинах.
    if (await get<boolean>('!window.game.state.built && window.game.state.trays.length > 0')) {
      if (await get<boolean>(`window.game.state.epoch === 2 && window.game.hand === null`)) { const b = await best(''); await get(`window.game.take({ kind: 'tray', tray: ${b?.tray ?? 0} })`); continue }
      await build('')
    } else { await page.keyboard.press('Space'); await idle() }
  }
  await wait(500)
  const end = await get<string>(`window.game.state?.phase ?? 'нет забега'`)
  if (await page.locator('.result.on').count()) {
    await page.getByRole('button', { name: 'В музей' }).click(); await wait(900)
    const text = await get<string | null>(`document.querySelector('.hint.on p')?.textContent ?? null`), id = text && GUIDE.find((g) => plain(g.text) === text)?.id
    if (id) { came.push(id); log.push(`${id} (музей)`) }
    await shot('tutorial-museum')
  }
  const missing = MUST.filter((x) => !came.includes(x)), twice = [...new Set(came)].filter((x) => came.filter((y) => y === x).length > 1)
  console.log(`Порядок: ${log.join(' → ')}`)
  console.log(`Конец забега: ${end}`)
  console.log(`${missing.length ? 'НЕТ' : 'да '} все уроки пришли${missing.length ? `, пропали: ${missing.join(', ')}` : ''}`)
  console.log(`${twice.length ? 'НЕТ' : 'да '} ни один урок не повторился${twice.length ? `: ${twice.join(', ')}` : ''}`)
}
