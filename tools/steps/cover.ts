import type { Page } from 'playwright-core'
import { home } from './seen.ts'

// Обложка ссылки: фасад музея с именем игры, без вывесок. Запуск: npm run shot -- --steps tools/steps/cover.ts
// Потом python3 art/images/cut.py cover режет снимок до 1200×630.
export default async (page: Page, shot: (name: string) => Promise<void>) => {
  await page.setViewportSize({ width: 1200, height: 675 })
  await page.goto(home(page)); await page.waitForFunction('window.ready === true')
  await page.addStyleTag({ content: '.signs,.hint,.spot,.tips{display:none!important}.lantern,.door-light{animation:none!important}' })
  await page.waitForTimeout(600)
  await shot('cover')
}
