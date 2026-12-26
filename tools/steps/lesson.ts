import type { Page } from 'playwright-core'
import { home } from './seen.ts'

// Конец первой эпохи в самом первом забеге: лавки и развилки ещё нет, после итога сразу начало новой эпохи.
export default async (page: Page, shot: (name: string) => Promise<void>) => {
  page.setDefaultTimeout(4000)
  const wait = (ms: number) => page.waitForTimeout(ms)
  await page.evaluate('localStorage.clear()'); await page.goto(home(page)); await page.waitForFunction('window.ready === true')
  await page.evaluate(async () => {
    const g = window.game, idle = async () => { while (g.playing) { g.skip(); await new Promise((ok) => setTimeout(ok, 15)) } }
    g.start({ hill: 'knoll', step: 0, traditions: ['priests', 'smiths'], seed: 'урок' }); await idle()
    while (g.state!.epoch === 1) {
      const s = g.state!, plot = s.plots.findIndex((_, k) => !g.core.check(s, { type: 'build', tray: 0, plot: k }))
      if (!s.built && plot >= 0) { const p = g.send({ type: 'build', tray: 0, plot }); g.skip(); await p }
      const p = g.send({ type: 'endGeneration' }); g.skip(); await p
    }
  })
  await wait(900); await shot('ui-lesson-ending')
  // Экран начала первой эпохи мог остаться открытым: сценарий ходил мимо него.
  if (await page.locator('.epoch-screen').count()) { await page.mouse.click(960, 540); await wait(500); await shot('ui-lesson-ending') }
  await page.getByRole('button', { name: 'Начать новую эпоху' }).click(); await wait(2600); await shot('ui-lesson-epoch')
  await page.mouse.click(960, 540); await wait(700); await shot('ui-lesson-hint')
}
