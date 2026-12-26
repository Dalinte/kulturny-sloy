// Кадры проигрывания журнала. JOURNAL=doom-fire:0.5,1.5,3 SHOT_BUILD=scene npm run shot -- --steps tools/steps/journal.ts --query "?state=stone-4"
import type { Page } from 'playwright-core'

export default async (page: Page, shot: (name: string) => Promise<void>) => {
  for (const one of (process.env.JOURNAL ?? 'build:0.3,0.8').split(';')) {
    const [name, times] = one.split(':') as [string, string]
    const t0 = Date.now()
    await page.evaluate((n) => { void window.playJournal(n) }, name)
    for (const t of times.split(',').map(Number)) {
      await page.waitForTimeout(Math.max(0, t * 1000 - (Date.now() - t0)))
      await shot(`j-${name}-${t}`)
    }
    await page.waitForFunction('!window.game.playing', undefined, { timeout: 30000 })
  }
}
