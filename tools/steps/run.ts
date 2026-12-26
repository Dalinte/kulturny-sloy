// Полный забег настоящей игрой до последней эпохи: сцена и интерфейс проигрывают всё, что посчитало ядро.
// RUNS='ore:priests,smiths;peat:builders,sages' перечисляет холмы и пары традиций. Цели снижены, чтобы забег дошёл до конца.
import type { Page } from 'playwright-core'

const play = async ([hill, pair]: string[]) => {
  const g = window.game as typeof window.game & { load(s: unknown): void }, wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms))
  if (g.state) g.leave()
  g.start({ hill: hill!, step: 0, traditions: pair!.split(',') as never, seed: 'проверка' })
  for (let i = 0; i < 400 && g.playing; i++) { g.skip(); await wait(10) }
  const go = async (c: Parameters<typeof g.send>[0]) => { if (g.core.check(g.state!, c)) return false; const p = g.send(c); await wait(12); g.skip(); await p; return true }
  const built = new Set<string>()
  for (let i = 0; i < 900; i++) {
    // Итог эпохи без развилки ждёт кнопку, как и у игрока.
    document.querySelector<HTMLButtonElement>('.omen-go')?.click()
    const s = g.state
    if (!s || s.phase === 'won' || s.phase === 'lost') break
    if (s.goal > 1 && s.phase === 'build') { g.load({ ...s, goal: 1 }); continue }
    if (s.choice) { if (!(await go({ type: 'takeFind', index: 0 }))) await go({ type: 'takeFind', index: null }); continue }
    if (s.phase === 'omen') { await go({ type: 'chooseOmen', index: 0 }); continue }
    if (s.phase === 'shop') { await go({ type: 'leaveShop' }); continue }
    if (!s.built) {
      let best = null as null | Parameters<typeof g.send>[0], v = -1
      s.trays.forEach((t, tray) => { for (let plot = 0; plot < s.plots.length; plot++) { const c = { type: 'build' as const, tray, plot }; if (g.core.check(s, c)) continue; const f = g.core.forecast(s, c), n = f.after + f.glory + (built.has(t.id) ? 0 : 1e6) + (s.plots[plot]!.building ? -2 : s.plots[plot]!.ruins.length * 3); if (n > v) { v = n; best = c } } })
      if (best) { built.add(s.trays[(best as { tray: number }).tray]!.id); await go(best); continue }
    }
    const work = { 3: { type: 'wall', side: 'front' }, 4: { type: 'station', plot: s.plots.findIndex((x) => x.building && !x.building.station) }, 5: { type: 'shaft', plot: s.plots.findIndex((x) => x.building && x.ruins.length && !x.shaft) } }[s.epoch as 3]
    if (s.labor > 0 && work && (await go(work as never))) continue
    await go({ type: 'endGeneration' })
  }
  for (let i = 0; i < 400 && g.playing; i++) { g.skip(); await wait(10) }
  const s = g.state!
  return `${hill}:${pair} ${s.phase}, эпоха ${s.epoch} из ${s.epochs}, слава ${s.history.map((h) => h.glory).join(' / ')}, разных зданий ${built.size}`
}

export default async (page: Page, shot: (name: string) => Promise<void>) => {
  await page.waitForFunction('window.ready === true')
  for (const one of (process.env.RUNS ?? 'ore:priests,smiths').split(';')) {
    const [hill, pair] = one.split(':') as [string, string]
    const told = await page.evaluate(play, [hill, pair]), done = await page.waitForSelector('.result.on', { timeout: 8000 }).then(() => 'есть', () => 'НЕТ')
    console.log(`${told}, экран итога ${done}`)
    await page.waitForTimeout(2600)
    await shot(`run-${hill}`)
  }
}
