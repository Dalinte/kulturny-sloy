// Чистые снимки экранов музея для docs/shots: SHOT_BUILD=coord npm run quick -- --steps tools/steps/album.ts
import type { Page } from 'playwright-core'
import { BUILDINGS, DOOMS, EXHIBITS, FINDS, LEGENDS } from '../../src/content/index.ts'
import { home, openProfile } from './seen.ts'

export default async (page: Page, shot: (name: string) => Promise<void>) => {
  const ready = () => page.waitForFunction('window.ready === true'), wait = (ms: number) => page.waitForTimeout(ms), go = async (name: RegExp) => { await page.getByRole('button', { name }).first().click(); await page.mouse.move(960, 1070); await wait(1100) }
  const back = async () => { await page.keyboard.press('Escape'); await wait(500) }
  await page.evaluate(`localStorage.clear(); localStorage.setItem('sloy.settings', JSON.stringify({ music: 0, sfx: 0, speed: 1, calm: false, hints: false }))`)
  await openProfile(page, 60, EXHIBITS.map((x) => x.id)); await ready()
  const seen = { buildings: BUILDINGS.map((b) => b.id), ruins: BUILDINGS.map((b) => b.id), finds: FINDS.map((f) => f.id), legends: LEGENDS.map((l) => l.id), dooms: DOOMS.map((d) => d.id) }
  await page.evaluate((seen) => localStorage.setItem('sloy.profile', JSON.stringify({ v: 1, data: { ...window.game.profile, seen } })), seen); await page.goto(home(page)); await ready()
  await wait(900)
  await shot('album-fasad')
  await go(/^Новый забег/); await page.locator('text=Скалистый гребень').first().click(); await page.mouse.move(960, 1070); await wait(900); await shot('album-sbory'); await back()
  await go(/^Музей/); await shot('album-muzey'); await back()
  await go(/^Справочник/); await page.locator('.drawer').nth(4).click(); await page.mouse.move(960, 1070); await wait(700); await shot('album-spravochnik')
}
