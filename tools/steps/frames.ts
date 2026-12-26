// Где уходит кадр: игра целиком, без интерфейса, без холма и пустая страница. Холм всё время в движении, тени считаются.
// FREE=1 SHOT_BUILD=coord npm run quick -- --steps tools/steps/frames.ts --query "?state=atom-7&profile=full"
import type { Page } from 'playwright-core'

export default async (page: Page) => {
  await page.waitForFunction('window.ready')
  await page.waitForTimeout(1500)
  await page.mouse.move(960, 420)
  const out = await page.evaluate(async () => {
    /* eslint-disable @typescript-eslint/no-explicit-any */
    const stage = (window.hill as any).stage, style = document.head.appendChild(document.createElement('style')), lines: string[] = [], task = () => {}
    const gaps = (seconds: number) => new Promise<number[]>((ok) => { const list: number[] = [], start = performance.now(); let last = start; const tick = (now: number) => { list.push(now - last); last = now; if (now - start > seconds * 1000) ok(list.slice(2).sort((a, b) => a - b)); else requestAnimationFrame(tick) }; requestAnimationFrame(tick) })
    const run = async (name: string, css: string, hill: boolean) => {
      style.textContent = css
      stage.hold = !hill
      if (hill) stage.tasks.add(task); else stage.tasks.delete(task)
      await gaps(0.4)
      const g = await gaps(2), at = (q: number) => g[Math.floor(g.length * q)]!.toFixed(1)
      lines.push(`${name}: кадр ${at(0.5)} мс, девять из десяти короче ${at(0.9)} мс, кадров в секунду ${Math.round((g.length * 1000) / g.reduce((a, b) => a + b, 0))}`)
    }
    for (const round of [1]) {
      await run(`${round}. Всё вместе`, '', true)
      await run(`${round}. Холм без интерфейса`, '#ui{display:none}', true)
      await run(`${round}. Интерфейс, холм стоит`, '', false)
      await run(`${round}. Пустая страница`, '#ui,#scene{display:none}', false)
      await run(`${round}. Без теней и свечений в стилях`, '#ui *{filter:none!important;backdrop-filter:none!important;mix-blend-mode:normal!important;mask:none!important}', true)
    }
    style.remove()
    stage.tasks.delete(task)
    stage.hold = false
    return lines
  })
  console.log(out.join('\n'))
}
