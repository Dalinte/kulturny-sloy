// Снимки сцены: состояния, раздвинутые слои, прогноз. SHOT_BUILD=scene npm run shot -- --steps tools/steps/scene.ts --query "?state=atom-7"
import type { Page } from 'playwright-core'

export default async (page: Page, shot: (name: string) => Promise<void>) => {
  const open = async (name: string) => { await page.evaluate((n) => window.openState(n), name); await page.waitForTimeout(900) }
  const over = async (plot: number) => {
    const p = await page.evaluate((n) => window.hill.place({ at: 'plot', plot: n }), plot)
    if (p) await page.mouse.move(p.x + p.w! / 2, p.y + p.h! * 0.75)
    await page.waitForTimeout(250)
  }
  await open('atom-7'); await shot('scene-atom')
  // Самый глубокий столбец с руинами.
  const deep = await page.evaluate(() => { const l = window.game.state!.plots.map((p, i) => ({ i, n: p.ruins.length })); return l.sort((a, b) => b.n - a.n)[0]!.i })
  await over(deep); await shot('scene-atom-column')
  await page.evaluate(() => window.game.openLayers(true)); await page.waitForTimeout(1600); await shot('scene-atom-open')
  await over(deep); await shot('scene-atom-open-column')
  await page.evaluate(() => window.game.openLayers(false)); await page.waitForTimeout(1300)
  await open('steam-6'); await page.evaluate(() => window.game.take({ kind: 'tray', tray: 0 }))
  const free = await page.evaluate(() => { const g = window.game, l = g.state!.plots.map((p, i) => ({ i, n: p.building ? -1 : p.ruins.length })); return l.sort((a, b) => b.n - a.n)[0]!.i })
  await over(free); await shot('scene-steam-forecast')
  await open('medieval-5'); await shot('scene-medieval')
  await open('stone-4'); await shot('scene-stone')
}
