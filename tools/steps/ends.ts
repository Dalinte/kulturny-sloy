import type { Page } from 'playwright-core'

// Концовки: победа, поражение, начало эпохи, полная витрина. Открывать с ?state=stone-4.
export default async (page: Page, shot: (name: string) => Promise<void>) => {
  page.setDefaultTimeout(4000)
  const prefix = process.env.SHOT_PREFIX ?? '', wait = (ms: number) => page.waitForTimeout(ms)
  await page.waitForFunction('window.ready === true')
  const only = process.env.ENDS?.split(',')
  const part = async (name: string, act: () => Promise<void>) => { if (!only || only.includes(name)) { await act(); await shot(`${prefix}ui-${name}`) } }
  await part('won', async () => { await page.evaluate(`void window.playJournal('finale')`); await wait(300); await page.evaluate('window.game.skip()'); await wait(2600) })
  await part('lost', async () => { await page.evaluate(`window.openState('medieval-5')`); await wait(300); await page.evaluate('window.game.abandon()'); await wait(2200) })
  await part('epoch', async () => { await page.evaluate(`window.openState('shop')`); await wait(500); await page.getByRole('button', { name: 'Начать новую эпоху' }).click(); await wait(100); await page.evaluate('window.game.skip()'); await wait(2300) })
  await part('swap', async () => { if (await page.locator('.epoch-screen').count()) await page.mouse.click(960, 540); await wait(400); await page.evaluate(`window.openState('find')`); await wait(600); await page.locator('.find-item').first().click(); await wait(600) })
}
