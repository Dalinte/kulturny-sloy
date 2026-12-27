import type { Page } from 'playwright-core'

// До каждого участка и каждой стороны холма можно дотянуться мышью: предметы стола их не закрывают.
export default async (page: Page) => {
  page.setDefaultTimeout(4000)
  const wait = (ms: number) => page.waitForTimeout(ms), get = <T>(code: string) => page.evaluate(code) as Promise<T>
  type Box = { x: number; y: number; w: number; h: number }
  await get(`localStorage.setItem('sloy.settings', JSON.stringify({ music: 0, sfx: 0, speed: 4, calm: true, hints: false }))`); await page.reload(); await page.waitForFunction('window.ready === true')
  /** Точка предмета, где прицел сцены показывает именно на него. */
  const reach = async (spot: string, aimed: string) => {
    const b = await get<Box | null>(`(() => { const p = window.hill.place(${spot}); return p && { x: p.x, y: p.y, w: p.w ?? 0, h: p.h ?? 0 } })()`)
    if (!b) return false
    for (const [fx, fy] of [[0.5, 0.8], [0.5, 0.6], [0.5, 0.92], [0.3, 0.8], [0.7, 0.8], [0.5, 0.4], [0.2, 0.5], [0.8, 0.5]] as const) {
      await get('window.game.point(null)')
      await page.mouse.move(b.x + b.w * fx, b.y + b.h * fy)
      if (await get<boolean>(aimed)) return true
    }
    return false
  }
  let bad = 0
  for (const [width, height] of [[1920, 1080], [1366, 768], [1920, 1200]] as const) {
    await page.setViewportSize({ width, height })
    const lost: string[] = []
    let all = 0
    for (const name of ['stone-4', 'antiquity-3', 'medieval-5', 'steam-6', 'atom-7']) {
      await get(`window.openState('${name}')`); await wait(700)
      const n = await get<number>('window.game.state.plots.length')
      await get(`window.game.take({ kind: 'tray', tray: 0 })`); await wait(60)
      for (let plot = 0; plot < n; plot++, all++) if (!(await reach(`{ at: 'plot', plot: ${plot} }`, `window.game.aim?.plot === ${plot}`))) lost.push(`${name}, участок ${plot}`)
      if (name !== 'medieval-5') continue
      await get(`window.game.take({ kind: 'tool', tool: 'wall' })`); await wait(60)
      for (const side of ['back', 'right', 'front', 'left']) { all++; if (!(await reach(`{ at: 'side', side: '${side}' }`, `window.game.aim?.side === '${side}'`))) lost.push(`${name}, сторона ${side}`) }
    }
    bad += lost.length
    console.log(`${lost.length ? 'НЕТ' : 'да '} ${width}×${height}: мышь достаёт до ${all - lost.length} из ${all}${lost.length ? `. Не достаёт: ${lost.join('; ')}` : ''}`)
  }
  await page.setViewportSize({ width: 1920, height: 1080 })
  console.log(bad ? `Недоступных мест: ${bad}` : 'Холм доступен целиком')
}
