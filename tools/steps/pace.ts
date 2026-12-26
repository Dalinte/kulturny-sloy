// Чёткость в выпуске: на быстрой видеокарте кадр полный, на медленной становится мельче и дальше 70% не падает.
// MODE=production SHOT_BUILD=pace npm run shot -- --steps tools/steps/pace.ts
import type { Page } from 'playwright-core'

const sharp = (page: Page) => page.evaluate(() => { const c = document.querySelector<HTMLCanvasElement>('#scene')!; return Math.round((c.width / c.clientWidth) * 100) })
/** Новый забег с фасада и четыре поколения: постройки и подсчёт дают настоящее движение. */
const start = async (page: Page) => {
  await page.getByRole('button', { name: /Начать|Играть|Новый забег/ }).first().click({ timeout: 20000 })
  await page.waitForTimeout(1500)
  await page.keyboard.press('Space')
  await page.waitForTimeout(900)
  for (const [x, y] of [[1065, 455], [860, 455], [1270, 455], [640, 455]] as const) {
    await page.keyboard.press('1')
    await page.mouse.move(x, y)
    await page.waitForTimeout(250)
    await page.mouse.click(x, y)
    await page.waitForTimeout(1300)
    await page.keyboard.press('Space')
    await page.waitForTimeout(2600)
  }
}
/** Длина кадра всё это время: середина и девять десятых. */
const clock = (page: Page) => page.evaluate(() => { const w = window as unknown as { gaps: number[] }; w.gaps = []; let last = performance.now(); const tick = () => { const now = performance.now(); w.gaps.push(now - last); last = now; requestAnimationFrame(tick) }; requestAnimationFrame(tick) })
const told = (page: Page) => page.evaluate(() => { const g = (window as unknown as { gaps: number[] }).gaps.sort((a, b) => a - b), at = (q: number) => g[Math.floor(g.length * q)]!.toFixed(1); return `кадр ${at(0.5)} мс, девять из десяти короче ${at(0.9)} мс` })

export default async (page: Page, shot: (name: string) => Promise<void>) => {
  await clock(page)
  await start(page)
  console.log(`Как есть: чёткость ${await sharp(page)}%, ${await told(page)}`)
  await shot('pace-fast')
  // Тормозит не видеокарта: кадр приходит раз в 40 мс при любом размере. Чёткость падает на пробу и возвращается.
  await page.addInitScript(() => { window.requestAnimationFrame = (f) => window.setTimeout(() => f(performance.now()), 40) })
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await page.waitForTimeout(3000)
  await clock(page)
  await start(page)
  console.log(`Медленный процессор: чёткость ${await sharp(page)}%, ${await told(page)}`)
  await shot('pace-slow')
}
