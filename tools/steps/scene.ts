// Снимки сцены: состояния, раздвинутые слои, прогноз. SHOT_BUILD=scene npm run shot -- --steps tools/steps/scene.ts --query "?state=atom-7"
//   PICK=atom,column,open,forecast,dig,medieval,stone,omen,shop,won снять только названное.   UI=1 оставить интерфейс, иначе он спрятан
import type { Page } from 'playwright-core'

export default async (page: Page, shot: (name: string) => Promise<void>) => {
  await page.waitForFunction('window.ready')
  if (!process.env.UI) await page.addStyleTag({ content: '#ui{display:none!important}' })
  const pick = process.env.PICK?.split(','), wants = (name: string) => !pick || pick.includes(name), pause = (ms: number) => page.waitForTimeout(ms)
  const open = async (name: string) => { await page.evaluate((n) => window.openState(n), name); await pause(900) }
  const over = async (plot: number) => {
    const p = await page.evaluate((n) => window.hill.place({ at: 'plot', plot: n }), plot)
    if (p) await page.mouse.move(p.x + p.w! / 2, p.y + p.h! * 0.75)
    await pause(350)
  }
  const layers = async (on: boolean) => { await page.evaluate((v) => window.game.openLayers(v), on); await pause(1700) }
  /** Самый глубокий столбец: free ищет только свободные участки. */
  const deep = (free: boolean) => page.evaluate((f) => { const l = window.game.state!.plots.map((p, i) => ({ i, n: f && p.building ? -1 : p.ruins.length })); return l.sort((a, b) => b.n - a.n)[0]!.i }, free)
  if (wants('atom') || wants('column') || wants('open')) {
    await open('atom-7')
    if (wants('atom')) await shot('scene-atom')
    if (wants('column')) { await over(await deep(false)); await shot('scene-atom-column') }
    if (wants('open')) { await layers(true); await over(await deep(false)); await shot('scene-atom-open'); await page.mouse.move(5, 5); await layers(false) }
  }
  if (wants('forecast')) {
    await open('steam-6')
    await page.evaluate(() => window.game.take({ kind: 'tray', tray: 0 }))
    await over(await deep(true)); await shot('scene-steam-forecast')
    await layers(true); await over(await deep(true)); await shot('scene-steam-forecast-open'); await layers(false)
  }
  if (wants('dig')) {
    // Раскоп: какая руина исчезнет и что город потеряет.
    await open('steam-6')
    await page.evaluate(() => window.game.take({ kind: 'tool', tool: 'dig' }))
    await layers(true); await over(await deep(true)); await shot('scene-dig'); await layers(false)
  }
  for (const name of ['medieval-5', 'stone-4', 'antiquity-3', 'omen', 'shop', 'won', 'lost']) if (wants(name.split('-')[0]!)) { await open(name); await pause(name === 'won' || name === 'lost' ? 4500 : 0); await shot(`scene-${name.split('-')[0]}`) }
  console.log('Вызовы и треугольники:', await page.evaluate(() => { const r = (window.hill as unknown as { stage: { renderer: { info: { render: { calls: number; triangles: number } } } } }).stage.renderer.info.render; return `${r.calls}, ${r.triangles}` }))
}
