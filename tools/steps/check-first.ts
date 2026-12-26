// Проверка координатора: первый запуск с чистым профилем, как у настоящего игрока. Щёлкаем по тому, что видно.
import type { Page } from 'playwright-core'

export default async (page: Page, shot: (name: string) => Promise<void>) => {
  await page.waitForTimeout(1500)
  await shot('k1-title')
  const texts = await page.evaluate(() => [...document.querySelectorAll('button')].filter((b) => b.offsetParent).map((b) => b.textContent?.trim() || b.getAttribute('aria-label')))
  console.log('кнопки:', texts.join(' | '))
  await page.getByRole('button', { name: /нов|начать|играть/i }).first().click()
  await page.waitForTimeout(1800)
  await shot('k2-after-new')
  const next = await page.evaluate(() => [...document.querySelectorAll('button')].filter((b) => b.offsetParent).map((b) => b.textContent?.trim() || b.getAttribute('aria-label')))
  console.log('кнопки:', next.join(' | '))
  console.log('состояние:', await page.evaluate(() => { const s = window.game.state; return s ? `${s.phase} эпоха ${s.epoch} поколение ${s.generation} лотки ${s.trays.map((t) => t.id).join(',')}` : 'забега нет' }))
}
