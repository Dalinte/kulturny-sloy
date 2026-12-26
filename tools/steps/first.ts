import type { Page } from 'playwright-core'
import { home } from './seen.ts'

// Первый забег с чистым профилем: подсказки, выбор лотка, прицел с прогнозом, постройка, конец поколения.
export default async (page: Page, shot: (name: string) => Promise<void>) => {
  page.setDefaultTimeout(4000)
  const prefix = process.env.SHOT_PREFIX ?? '', wait = (ms: number) => page.waitForTimeout(ms), idle = () => page.waitForFunction('!window.game.playing')
  const at = async (plot: number) => (await page.evaluate(`(() => { const p = window.hill.place({ at: 'plot', plot: ${plot} }); return p && { x: p.x + (p.w ?? 0) / 2, y: p.y + (p.h ?? 0) / 2 } })()`)) as { x: number; y: number }
  const over = async (plot: number) => { const p = await at(plot); await page.mouse.move(p.x - 4, p.y); await page.mouse.move(p.x, p.y); await wait(160) }
  await page.evaluate('localStorage.clear()'); await page.goto(home(page))
  await page.waitForFunction('window.ready === true')
  await page.getByRole('button', { name: 'Новый забег' }).click()
  await wait(2000); await shot(`${prefix}ui-first-epoch`)
  await page.mouse.click(960, 1000); await idle(); await wait(700); await shot(`${prefix}ui-first-pick`)
  await page.keyboard.press('1'); await wait(500); await over(5); await shot(`${prefix}ui-first-aim`)
  const p = await at(5); await page.mouse.click(p.x, p.y); await idle(); await wait(700); await shot(`${prefix}ui-first-built`)
  await page.keyboard.press('Space'); await wait(700); await shot(`${prefix}ui-first-score`); await idle(); await wait(900)
  await page.locator('[data-tray="0"]').hover(); await wait(500); await shot(`${prefix}ui-first-second`)
}
