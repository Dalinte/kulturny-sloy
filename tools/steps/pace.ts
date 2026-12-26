// Чёткость в выпуске: на быстрой видеокарте кадр полный, на медленной становится мельче и дальше 70% не падает.
// MODE=production SHOT_BUILD=pace npm run shot -- --steps tools/steps/pace.ts
import type { Page } from 'playwright-core'

const sharp = (page: Page) => page.evaluate(() => { const c = document.querySelector<HTMLCanvasElement>('#scene')!; return Math.round((c.width / c.clientWidth) * 100) })
/** Новый забег с фасада: холм строится, камера и события дают движение. */
const start = async (page: Page) => {
  await page.getByRole('button', { name: /Начать|Играть|Новый забег/ }).first().click({ timeout: 20000 })
  for (let i = 0; i < 9; i++) { await page.waitForTimeout(700); await page.keyboard.press('Space'); await page.mouse.move(700 + i * 40, 420) }
}
export default async (page: Page, shot: (name: string) => Promise<void>) => {
  await start(page)
  console.log(`Быстро: чёткость ${await sharp(page)}%`)
  await shot('pace-fast')
  // Медленная видеокарта: кадр приходит раз в 40 мс.
  await page.addInitScript(() => { window.requestAnimationFrame = (f) => window.setTimeout(() => f(performance.now()), 40) })
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await page.waitForTimeout(3000)
  await start(page)
  console.log(`Медленно: чёткость ${await sharp(page)}%`)
  await shot('pace-slow')
}
