import type { Page } from 'playwright-core'
import { GUIDE } from '../../src/content/tutorial.ts'
import { POCKETS } from '../../src/ui/lessons.ts'
import { home } from './seen.ts'

// Щелчок ставит здание в любой точке, над которой показан прогноз: на клетке, по крыше выше клетки и при открытом уроке.
// Заодно: прогноз не гаснет, пока мышь стоит на месте, урок не лежит на лотках, кнопках и участке под мышью, а с экрана выбора холм отвечает на мышь.
// CLICKS=1600 или CLICKS=1366 проверяет одно окно, CLICKS_LESSON=star,none берёт часть уроков: так проверка помещается на быструю дорожку.
type Box = { x: number; y: number; w: number; h: number }
const cross = (a: Box, b: Box) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 3 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 3

export default async (page: Page, shot: (name: string) => Promise<void>) => {
  page.setDefaultTimeout(4000)
  const wait = (ms: number) => page.waitForTimeout(ms), get = <T>(code: string) => page.evaluate(code) as Promise<T>, ready = () => page.waitForFunction('window.ready === true')
  const idle = async () => { await get('window.game.skip()'); await page.waitForFunction('!window.game.playing') }
  const boxes = (selector: string) => get<(Box & { name: string })[]>(`[...document.querySelectorAll('${selector}')].filter((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true })).map((e) => { const r = e.getBoundingClientRect(); return { name: (e.dataset.tray && 'лоток ' + e.dataset.tray) || e.dataset.deed || e.className || e.textContent, x: r.x, y: r.y, w: r.width, h: r.height } })`)
  let bad = 0
  const say = (name: string, list: string[], good: string) => { bad += list.length ? 1 : 0; console.log(`${list.length ? 'НЕТ' : 'да '} ${name}: ${list.length ? `${list.length}. ${[...new Set(list)].slice(0, 8).join('; ')}` : good}`) }

  /** Чистый профиль: все уроки пройдены, кроме названного. */
  const prepare = async (lesson: string | null) => {
    await page.evaluate(([guide, hints]) => {
      localStorage.clear()
      localStorage.setItem('sloy.settings', JSON.stringify({ music: 0, sfx: 0, speed: 4, calm: true, hints }))
      localStorage.setItem('sloy.profile', JSON.stringify({ v: 1, data: { version: 1, tickets: 0, exhibits: [], runs: 0, hills: {}, guide, seen: { buildings: [], ruins: [], finds: [], legends: [], dooms: [] } } }))
    }, [[...GUIDE, ...POCKETS].map((g) => g.id).filter((x) => x !== lesson), !!lesson] as const)
    await page.goto(home(page)); await ready()
  }
  const cases: { name: string; lesson: string | null; wide?: true; open: () => Promise<void> }[] = [
    { name: 'без урока, полный город', lesson: null, open: () => state('medieval-5', true) },
    { name: 'урок «поставь»', lesson: 'place', open: async () => { await get(`window.game.start({ hill: 'knoll', step: 0, traditions: ['priests', 'smiths'], seed: 'щелчок' })`); await wait(200); await idle(); await wait(300); if (await page.locator('.epoch-screen').count()) await page.mouse.click(960, 540); await wait(400) } },
    { name: 'урок «вплотную»', lesson: 'beside', wide: true, open: () => state('stone-4', false) },
    { name: 'урок «такое же на такое же»', lesson: 'star', wide: true, open: () => state('find', true) },
    { name: 'урок о труде', lesson: 'labor', open: () => state('stone-4', false) },
  ]
  /** Записанный город. Для урока о звезде нужен город, где звёзд ещё нет, это find. twin: в первом лотке лежит то же, что стоит в дальнем ряду без звезды. */
  async function state(name: string, twin: boolean) {
    await get(`window.openState('${name}')`); await wait(300)
    if (twin) await get(`(() => { const s = structuredClone(window.game.state), b = s.plots.find((p) => p.building)?.building; for (const p of s.plots) if (p.building) p.building.star = false; s.choice = null; s.trays[0] = { id: b.id, gift: null }; window.game.load(s) })()`)
    await wait(400)
  }
  for (const [width, height] of ([[1600, 900], [1366, 768]] as const).filter(([w]) => !process.env.CLICKS || process.env.CLICKS === String(w))) {
    await page.setViewportSize({ width, height })
    for (const c of cases.filter((x) => (width === 1600 || !x.wide) && (!process.env.CLICKS_LESSON || process.env.CLICKS_LESSON.split(',').includes(x.lesson ?? 'none')))) {
      await prepare(c.lesson)
      await c.open()
      const lost: string[] = [], covered: string[] = [], n = await get<number>('window.game.state.plots.length')
      let points = 0, shown = 0
      for (let plot = 0; plot < n; plot++) {
        await get(`window.game.take(null); window.game.take({ kind: 'tray', tray: 0 })`)
        const b = await get<Box>(`(() => { const p = window.hill.place(window.game.state.plots[${plot}].building ? { at: 'building', plot: ${plot} } : { at: 'plot', plot: ${plot} }); return { x: p.x, y: p.y, w: p.w, h: p.h } })()`)
        // В полном городе важна каждая крыша, а рядом с уроком хватает трёх точек на участок.
        for (const [fx, fy] of c.lesson ? ([[0.5, 0.12], [0.2, 0.55], [0.5, 0.92]] as const) : ([[0.5, 0.03], [0.3, 0.12], [0.5, 0.3], [0.2, 0.55], [0.8, 0.6], [0.5, 0.92]] as const)) {
          // Щелчок приходит в целых пикселях, а движение в дробных: на границе клеток они разошлись бы.
          const x = Math.round(b.x + b.w * fx), y = Math.round(b.y + b.h * fy)
          // Как живая рука: подвели со стороны, потом мышь прислала ещё одно событие с того же места. Сдвинуть её нельзя: у акведука в арках пусто.
          const look = () => get<{ plot: number; built: number } | null>(`(() => { const g = window.game; return g.forecast && g.command?.type === 'build' ? { plot: g.command.plot, built: g.state.stats.built + g.state.stats.upgraded } : null })()`)
          await page.mouse.move(4, 4); await page.mouse.move(x, y); await wait(30)
          const first = await look()
          await page.mouse.move(x, y); await wait(30)
          const seen = await look()
          if (first && !seen) lost.push(`прогноз погас, участок ${first.plot}, точка ${Math.round(x)} ${Math.round(y)}`)
          if (!seen) continue
          points++
          if (c.lesson) {
            const hint = (await boxes('.hint.on'))[0]
            if (hint) {
              shown++
              const face = (await boxes('.hint.on .hint-face'))[0], own = face ? { ...hint, x: Math.min(hint.x, face.x), w: hint.x + hint.w - Math.min(hint.x, face.x) } : hint
              for (const z of await boxes('.tray[data-tray], .hud button:not([data-tray])')) if (cross(own, z)) covered.push(z.name)
              const cell = await get<Box>(`(() => { const p = window.hill.place({ at: 'plot', plot: ${seen.plot} }); return { x: p.x, y: p.y + p.h * 0.45, w: p.w, h: p.h * 0.55 } })()`)
              if (cross(own, cell)) covered.push(`участок ${seen.plot} под мышью`)
            }
          }
          await page.mouse.down(); await wait(25); await page.mouse.up(); await wait(30); await idle()
          const count = () => get<number>('window.game.state.stats.built + window.game.state.stats.upgraded')
          let now = await count()
          // Под нагрузкой кадр приходит поздно: прежде чем жаловаться, ждём ещё.
          if (now === seen.built) { await wait(300); await idle(); now = await count() }
          if (now === seen.built) lost.push(`участок ${seen.plot}, точка ${Math.round(x)} ${Math.round(y)}`)
          else await get('window.game.undo()')
          await get(`window.game.hand || window.game.take({ kind: 'tray', tray: 0 })`)
        }
      }
      say(`${width}×${height}, ${c.name}`, lost, `щелчок сработал во всех ${points} точках с прогнозом`)
      if (c.lesson) say(`${width}×${height}, ${c.name}: место подсказки`, shown ? covered : ['урок не появился'], `за ${shown} замеров ничего не закрыто`)
      if (c.lesson && width === 1600) await shot(`clicks-${c.lesson}`)
    }
  }
  // С экрана выбора можно посмотреть на холм: он отвечает на мышь.
  await prepare(null); await get(`window.openState('omen')`); await wait(500); await page.locator('.peek-go').click(); await wait(300)
  const p = await get<Box>(`(() => { const p = window.hill.place({ at: 'plot', plot: 7 }); return { x: p.x, y: p.y, w: p.w, h: p.h } })()`)
  await page.mouse.move(p.x + p.w / 2 - 6, p.y + p.h * 0.8); await page.mouse.move(p.x + p.w / 2, p.y + p.h * 0.8); await wait(80)
  say('холм с экрана выбора', (await get<boolean>('!!window.game.aim')) ? [] : ['холм не видит мышь'], 'отвечает на мышь')
  await page.setViewportSize({ width: 1920, height: 1080 })
  console.log(bad ? `Замечаний: ${bad}` : 'Все щелчки доходят до холма')
}
