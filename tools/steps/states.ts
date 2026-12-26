import type { Page } from 'playwright-core'

// Снимки экранов на записанных состояниях: SHOTS=medieval-5,omen,shop,find npm run shot -- --steps tools/steps/states.ts
// Приставка в SHOT_PREFIX, чтобы снимки разных размеров не затирали друг друга.
export default async (page: Page, shot: (name: string) => Promise<void>) => {
  page.setDefaultTimeout(4000)
  const prefix = process.env.SHOT_PREFIX ?? ''
  await page.waitForFunction('window.ready === true')
  for (const name of (process.env.SHOTS ?? 'medieval-5,omen,shop,find').split(',')) {
    await page.evaluate(`window.openState('${name}')`)
    await page.waitForTimeout(900)
    await shot(`${prefix}ui-${name}`)
  }
}
