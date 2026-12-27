// Проверка координатора глазами: четыре главных места игры на настоящей сборке.
import type { Page } from 'playwright-core'

export default async (page: Page, shot: (name: string) => Promise<void>) => {
  const p = process.env.PREFIX ?? 'v-', wait = (ms: number) => page.waitForTimeout(ms)
  await page.waitForFunction('window.ready === true')
  await page.evaluate(`localStorage.setItem('sloy.settings', JSON.stringify({ music: 0, sfx: 0, speed: 1, calm: false, hints: false }))`)
  await page.reload(); await page.waitForFunction('window.ready === true')
  const open = async (n: string) => { await page.evaluate(`window.openState('${n}')`); await wait(900); if (await page.locator('.epoch-screen').count()) { await page.mouse.click(960, 400); await wait(500) } }
  const over = async (plot: number) => { const b = (await page.evaluate(`(() => { const p = window.hill.place({ at: 'plot', plot: ${plot} }); return { x: p.x + p.w / 2, y: p.y + p.h * 0.62 } })()`)) as { x: number; y: number }; await page.mouse.move(b.x - 3, b.y); await page.mouse.move(b.x, b.y); await wait(700) }
  const best = `(() => { const g = window.game, s = g.state; let top = [0, 0], v = -1; s.trays.forEach((_, tray) => s.plots.forEach((q, plot) => { const c = { type: 'build', tray, plot }; if (g.core.check(s, c)) return; const n = g.core.forecast(s, c).after + q.ruins.length; if (n > v && !q.building) { v = n; top = [tray, plot] } })); return top })()`
  // б) выбор участка
  await open('steam-6'); const [t1, p1] = (await page.evaluate(best)) as [number, number]
  await page.keyboard.press(String(t1 + 1)); await over(p1); await shot(p + 'aim-steam')
  await open('medieval-5'); const [t2, p2] = (await page.evaluate(best)) as [number, number]
  await page.keyboard.press(String(t2 + 1)); await over(p2); await shot(p + 'aim-medieval')
  await page.keyboard.press('Escape'); const mine = (await page.evaluate(`window.game.state.plots.findIndex((q) => q.building && q.ruins.length > 1)`)) as number; if (mine >= 0) await over(mine); await shot(p + 'look-building')
  // а) слои
  await open('atom-7'); const deep = (await page.evaluate(`window.game.state.plots.map((q, i) => [q.ruins.length, i]).sort((a, b) => b[0] - a[0])[0][1]`)) as number
  await page.keyboard.down('Shift'); await wait(900); await over(deep); await wait(700); await shot(p + 'layers'); await page.keyboard.up('Shift'); await wait(900)
  // в) катастрофы
  for (const [name, times] of [['fire', [1.6, 3.2]], ['flood', [1.8, 3]], ['eruption', [1.6, 3.4]], ['plague', [2.4]]] as const) {
    const start = (await page.evaluate(`import('data:text/javascript,').then(() => 0)`).catch(() => 0)) as number
    void start
    await page.evaluate(`void window.playJournal('doom-${name}')`)
    const from = (await page.evaluate(`new Promise((ok) => { const off = window.game.on('journal', ({ event }) => { if (event.type === 'doomStruck') { off(); ok(performance.now()) } }) })`)) as number
    for (const t of times) { await wait(Math.max(0, t * 1000 - ((await page.evaluate('performance.now()')) as number) + from)); await shot(`${p}doom-${name}-${t}`) }
    await page.evaluate('window.game.skip()'); await page.waitForFunction('!window.game.playing'); await wait(300)
  }
  // г) финал и итог
  await page.evaluate(`void window.playJournal('finale')`)
  await page.evaluate(`new Promise((ok) => { let n = 0; const off = window.game.on('journal', ({ event }) => { if (event.type === 'finaleScored' && ++n === 3) { off(); ok(0) } }) })`); await wait(250); await shot(p + 'finale')
  await page.waitForFunction('!window.game.playing', undefined, { timeout: 40000 }); await wait(2600); await shot(p + 'won')
}
