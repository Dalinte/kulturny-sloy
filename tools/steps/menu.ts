import type { Page } from 'playwright-core'
import { openProfile } from './seen.ts'

// Экраны музея: фасад, сборы, музей, справочник, настройки. Профиль ставит сам.
export default async (page: Page, shot: (name: string) => Promise<void>) => {
  page.setDefaultTimeout(4000)
  const prefix = process.env.SHOT_PREFIX ?? '', wait = (ms: number) => page.waitForTimeout(ms)
  await openProfile(page)
  await shot(`${prefix}ui-title`)
  await page.getByRole('button', { name: 'Новый забег' }).click()
  await wait(700); await shot(`${prefix}ui-camp`)
  await page.keyboard.press('Escape'); await wait(350)
  await page.getByRole('button', { name: /^Музей/ }).click()
  await wait(900); await shot(`${prefix}ui-museum`)
  await page.keyboard.press('Escape'); await wait(350)
  await page.getByRole('button', { name: 'Справочник' }).click()
  await wait(600); await shot(`${prefix}ui-catalog`)
  await page.keyboard.press('Escape'); await wait(350)
  await page.getByRole('button', { name: 'Настройки' }).click()
  await wait(500); await shot(`${prefix}ui-prefs`)
}
