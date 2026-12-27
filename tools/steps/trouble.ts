// Неприятности: видеокарта перезапустилась посреди игры, модели не доехали, не скачалась сама игра, графики нет совсем.
// SHOT_BUILD=coord npm run quick -- --steps tools/steps/trouble.ts --query "?state=atom-7"
import type { Page } from 'playwright-core'

export default async (page: Page, shot: (name: string) => Promise<void>) => {
  await page.waitForFunction('window.ready')
  await page.waitForTimeout(1200)
  await shot('trouble-before')
  await page.evaluate(async () => {
    const lose = document.querySelector<HTMLCanvasElement>('#scene')!.getContext('webgl2')!.getExtension('WEBGL_lose_context')!
    lose.loseContext()
    await new Promise((ok) => setTimeout(ok, 400))
    lose.restoreContext()
  })
  await page.waitForTimeout(1800)
  await shot('trouble-after')

  await page.route('**/*.glb', (r) => r.abort())
  await page.reload()
  await page.waitForSelector('.trouble')
  await page.waitForTimeout(500)
  console.log('модели:', await page.textContent('.trouble h2'))
  await shot('trouble-files')
  await page.unroute('**/*.glb')

  await page.route('**/assets/*.js', (r) => r.abort())
  await page.reload({ waitUntil: 'commit' })
  await page.waitForSelector('[role=alert]')
  await page.waitForTimeout(400)
  console.log('файл игры:', await page.textContent('[role=alert] p'))
  await shot('trouble-game')
  await page.unroute('**/assets/*.js')

  await page.addInitScript(() => { const real = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) { return kind.startsWith('webgl') ? null : (real as (...a: unknown[]) => unknown).call(this, kind, ...rest) } as typeof real })
  await page.reload()
  await page.waitForSelector('.trouble')
  await page.waitForTimeout(500)
  console.log('графика:', await page.textContent('.trouble h2'))
  await shot('trouble-graphics')
}
