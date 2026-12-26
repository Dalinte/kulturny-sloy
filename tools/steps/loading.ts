import type { Page } from 'playwright-core'

// Экран загрузки: модели приезжают с задержкой, фонари загораются по одному.
export default async (page: Page, shot: (name: string) => Promise<void>) => {
  let n = 0
  await page.route('**/*.glb', async (route) => { const wait = 500 + n++ * 500; await new Promise((ok) => setTimeout(ok, wait)); await route.continue() })
  void page.reload().catch(() => {})
  await page.waitForTimeout(1900); await shot('ui-loading')
  await page.waitForFunction('window.ready === true', undefined, { timeout: 15000 }); await page.waitForTimeout(900); await shot('ui-loaded')
  await page.unroute('**/*.glb')
}
