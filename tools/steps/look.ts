import type { Page } from 'playwright-core'

// LOOK=deep проверяет только керн самого глубокого столбца.
// Карточка здания под мышью не закрывает само здание, соседей и срез под ним, а при раздвинутых слоях не закрывает холм.
type Box = { x: number; y: number; w: number; h: number }
const part = (a: Box, b: Box) => { const x = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), y = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); return x > 0 && y > 0 ? Math.round((x * y * 100) / (b.w * b.h)) : 0 }

export default async (page: Page, shot: (name: string) => Promise<void>) => {
  page.setDefaultTimeout(4000)
  const wait = (ms: number) => page.waitForTimeout(ms), get = <T>(code: string) => page.evaluate(code) as Promise<T>
  await get(`localStorage.setItem('sloy.settings', JSON.stringify({ music: 0, sfx: 0, speed: 1, calm: false, hints: false }))`); await page.reload(); await page.waitForFunction('window.ready === true')
  const place = (spot: string) => get<Box | null>(`(() => { const p = window.hill.place(${spot}); return p && { x: p.x, y: p.y, w: p.w ?? 0, h: p.h ?? 0 } })()`)
  const card = () => get<Box | null>(`(() => { const t = document.querySelector('.tips.on'); if (!t) return null; const r = t.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height } })()`)
  let bad = 0
  for (const [name, width, height] of [['medieval-5', 1920, 1080], ['atom-7', 1920, 1080], ['steam-6', 1366, 768]] as const) {
    if (process.env.LOOK === 'deep' && name !== 'atom-7') continue
    await page.setViewportSize({ width, height })
    await get(`window.openState('${name}')`); await wait(800)
    const s = await get<{ w: number; plots: boolean[] }>('({ w: window.game.state.width, plots: window.game.state.plots.map((p) => !!p.building) })')
    for (const open of [false, true]) {
      if (open && process.env.LOOK === 'deep') continue
      if (open) { await page.keyboard.down('Shift'); await wait(1300) }
      const lines: string[] = []
      let seen = 0
      for (let plot = 0; plot < s.plots.length; plot++) {
        if (!s.plots[plot] || process.env.LOOK === 'deep') continue
        const home = (await place(`{ at: 'building', plot: ${plot} }`))!
        await page.mouse.move(width / 2, 4); await wait(60)
        let hit = false
        for (const [fx, fy] of [[0.5, 0.6], [0.5, 0.35], [0.5, 0.8], [0.35, 0.5], [0.65, 0.5], [0.5, 0.15]] as const) { await page.mouse.move(home.x + home.w * fx, home.y + home.h * fy); if (await get<boolean>(`window.game.aim?.plot === ${plot}`)) { hit = true; break } }
        if (!hit) continue
        await wait(open ? 900 : 620)
        const c = await card()
        if (!c) { lines.push(`участок ${plot}: карточки нет`); continue }
        seen++
        const near = [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([dx, dy]) => [(plot % s.w) + dx!, Math.floor(plot / s.w) + dy!]).filter(([x, y]) => x! >= 0 && x! < s.w && s.plots[y! * s.w + x!]).map(([x, y]) => y! * s.w + x!)
        const over: [string, number, number][] = [['здание', part(c, home), 0]]
        for (const n of near) over.push([`сосед ${n}`, part(c, (await place(`{ at: 'building', plot: ${n} }`))!), open ? 0 : 12])
        for (const era of open ? [1, 2, 3, 4, 5] : []) { const p = await place(`{ at: 'layer', era: ${era} }`); if (p) over.push([`слой ${era}`, part(c, p), 0]) }
        if (c.x < 0 || c.y < 0 || c.x + c.w > width + 1 || c.y + c.h > height + 1) over.push(['край окна', 100, 0])
        const wrong = over.filter(([, n, limit]) => n > limit)
        if (wrong.length) lines.push(`участок ${plot}: закрыто ${wrong.map(([a, n]) => `${a} ${n}%`).join(', ')}`)
        if (seen === (name === 'atom-7' ? 2 : 1)) await shot(`look-${name}${open ? '-layers' : ''}`)
      }
      if (open) await page.keyboard.up('Shift')
      if (name === 'atom-7' && !open) {
        const deep = await get<number>('window.game.state.plots.reduce((best, p, i, all) => (p.building && p.ruins.length > (all[best]?.ruins.length ?? 0) ? i : best), 0)')
        await page.mouse.move(width / 2, 4); await wait(80); await get(`window.game.point({ plot: ${deep} })`); await wait(1300); await shot('look-deep')
        const boxes = await get<{ t: string; y0: number; y1: number }[]>(`[...document.querySelectorAll('.core-mark')].map((e) => { const r = e.getBoundingClientRect(); return { t: e.textContent, y0: r.top, y1: r.bottom } })`)
        const crossed = boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 1).map((b) => `${a.t} и ${b.t}`))
        bad += crossed.length
        console.log(`${crossed.length ? 'НЕТ' : 'да '} керн самого глубокого столбца: ${boxes.map((b) => b.t).join(' | ')}${crossed.length ? `, лежат друг на друге: ${crossed.join('; ')}` : ''}`)
      }
      bad += lines.length
      console.log(`${lines.length ? 'НЕТ' : 'да '} ${name}, ${width}×${height}, ${open ? 'слои раздвинуты' : 'обычный вид'}: карточек ${seen}${lines.length ? '\n     ' + lines.join('\n     ') : ''}`)
    }
  }
  await page.setViewportSize({ width: 1920, height: 1080 })
  console.log(bad ? `Замечаний: ${bad}` : 'Карточки ничего не закрывают')
}
