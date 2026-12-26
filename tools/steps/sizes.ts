import type { Page } from 'playwright-core'
import { openProfile } from './seen.ts'

// Одни и те же экраны в окнах разной формы: SIZES=1366x768,1920x1200 WHAT=game,museum
export default async (page: Page, shot: (name: string) => Promise<void>) => {
  page.setDefaultTimeout(4000)
  const wait = (ms: number) => page.waitForTimeout(ms), what = (process.env.WHAT ?? 'game,camp,museum,catalog,title').split(',')
  const sizes = (process.env.SIZES ?? '1366x768,1920x1200,2560x1080').split(',')
  await page.goto(new URL('/', page.url()).href); await page.waitForFunction('window.ready === true'); await openProfile(page); await page.waitForFunction('window.ready === true')
  await page.evaluate(`localStorage.setItem('settings', JSON.stringify({ music: 0, sfx: 0, speed: 1, calm: false, hints: false }))`); await page.reload(); await page.waitForFunction('window.ready === true')
  const each = async (name: string) => { for (const s of sizes) { const [width, height] = s.split('x').map(Number) as [number, number]; await page.setViewportSize({ width, height }); await wait(450); await shot(`size-${s}-${name}`) } }
  if (what.includes('title')) await each('title')
  for (const [name, button] of [['camp', 'Новый забег'], ['museum', /^Музей/], ['catalog', 'Справочник']] as const) {
    if (!what.includes(name)) continue
    await page.getByRole('button', { name: button }).click(); await wait(500); await each(name); await page.keyboard.press('Escape'); await wait(350)
  }
  if (what.includes('game')) { await page.evaluate(`window.openState('medieval-5')`); await wait(600); await each('game') }
  if (what.includes('omen')) { await page.evaluate(`window.openState('omen')`); await wait(600); await each('omen') }
}
