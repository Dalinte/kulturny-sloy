import type { Page } from 'playwright-core'
import { GUIDE } from '../../src/content/tutorial.ts'
import { POCKETS } from '../../src/ui/lessons.ts'
import { home } from './seen.ts'

// На чём споткнулся игрок, который видит игру впервые. Каждая строка это замечание из docs/QA-player.md.
// NEWBIE=wheel,land,calm,pocket,tag,robbed,card,frames,ending,find,finale,won,again выбирает часть.
export default async (page: Page, shot: (name: string) => Promise<void>) => {
  page.setDefaultTimeout(5000)
  const wait = (ms: number) => page.waitForTimeout(ms), get = <T>(code: string) => page.evaluate(code) as Promise<T>, only = process.env.NEWBIE?.split(',')
  const idle = async () => { await wait(30); await get('window.game.skip()'); await page.waitForFunction('!window.game.playing') }
  const say = (ok: unknown, text: string) => console.log(`${ok ? 'да ' : 'НЕТ'} ${text}`)
  const text = (selector: string) => get<string | null>(`[...document.querySelectorAll('${selector}')].filter((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true })).map((e) => e.innerText.replace(/\\s+/g, ' ').trim()).join(' / ') || null`)
  /** lessons: какие уроки ещё впереди. Без них подсказки выключены. */
  const prepare = async (lessons: string[] = [], calm = true) => {
    await page.evaluate(([guide, hints, calm]) => {
      localStorage.clear()
      localStorage.setItem('settings', JSON.stringify({ music: 0, sfx: 0, speed: 1, calm, hints }))
      localStorage.setItem('sloy.profile', JSON.stringify({ v: 1, data: { version: 1, tickets: 0, exhibits: [], runs: 1, hills: {}, guide, seen: { buildings: [], ruins: [], finds: [], legends: [], dooms: [] } } }))
    }, [[...GUIDE, ...POCKETS].map((g) => g.id).filter((x) => !lessons.includes(x)), lessons.length > 0, calm] as const)
    await page.goto(home(page)); await page.waitForFunction('window.ready === true')
  }
  const open = async (name: string, change = '') => { await get(`window.openState('${name}')`); await wait(300); if (change) await get(`(() => { const s = structuredClone(window.game.state); ${change}; window.game.load(s) })()`); await wait(300) }
  /** Мышь на участок: низ клетки, куда не достают соседние крыши. */
  const over = async (plot: number, away = true) => {
    const p = await get<{ x: number; y: number; w: number; h: number }>(`(() => { const p = window.hill.place({ at: 'plot', plot: ${plot} }); return { x: p.x, y: p.y, w: p.w, h: p.h } })()`)
    if (away) await page.mouse.move(4, 4)
    await page.mouse.move(p.x + p.w / 2, p.y + p.h * 0.86); await page.mouse.move(p.x + p.w / 2 + 1, p.y + p.h * 0.86); await wait(120)
  }
  const part = async (name: string, act: () => Promise<void>) => { if (!only || only.includes(name)) { try { await act() } catch (e) { say(false, `${name}: ${String(e).split('\n')[0]}`); await shot(`newbie-${name}-fail`) } } }

  await part('wheel', async () => {
    await page.evaluate('localStorage.clear()'); await page.goto(home(page)); await page.waitForFunction('window.ready === true')
    await get(`window.game.start({ hill: 'knoll', step: 0, traditions: ['priests', 'smiths'], seed: 'новичок' })`); await wait(200); await get('window.game.skip()'); await wait(2600)
    const n = await get<number>(`document.querySelectorAll('.big-wheel .wheel-sign').length`), epochs = await get<number>('window.game.state.epochs'), note = await text('.epoch-note')
    say(n === epochs && (await page.locator('.big-wheel .wheel-shut').count()) === 1, `колесо эпох: знаков ${n}, эпох у холма ${epochs}, лишние секторы погашены`)
    say(note?.includes('в конце каждого поколения'), `начало первой эпохи объясняет славу: ${note}`)
    await shot('newbie-wheel')
  })
  await part('land', async () => {
    await prepare(); await open('stone-4', `s.plots.forEach((p) => (p.terrain = null)); const a = s.plots.findIndex((p, i) => !p.building && i % s.width < s.width - 1 && s.plots[i + 1].building); s.plots[a].terrain = 'vein'; s.plots[a + 1].terrain = 'spring'; window.__land = a`)
    const at = await get<number>('window.__land')
    await get(`window.game.take({ kind: 'tray', tray: 0 })`); await over(at); const both = await text('.aim.on')
    say(both?.includes('Жила руды') && both.includes('Родник рядом'), `прогноз называет рельеф: ${both}`); await shot('newbie-land')
    await get('window.game.take(null)'); await over(at); await wait(700); const card = await text('.tips.on .tip-title')
    say(card?.startsWith('Жила руды'), `пустой участок называет себя: ${card}`); await shot('newbie-land-tip')
  })
  await part('calm', async () => {
    await prepare(); await open('medieval-5', 's.labor = 5; s.walls = []')
    await get(`window.game.take({ kind: 'tool', tool: 'wall' })`)
    const s = await get<{ x: number; y: number; w: number; h: number }>(`(() => { const p = window.hill.place({ at: 'side', side: 'front' }); return { x: p.x, y: p.y, w: p.w, h: p.h } })()`)
    await page.mouse.move(s.x + s.w / 2, s.y + s.h / 2); await wait(100)
    if (!(await get<boolean>(`window.game.aim && window.game.aim.side`))) await get(`window.game.point({ side: 'front' })`)
    await get(`window.game.click(window.game.aim)`); await idle(); await wait(200)
    const walls = await get<number>('window.game.state.walls.length'), red = await text('.aim.on .aim-no')
    say(walls === 1 && !red, `после постройки стены отказа нет: стен ${walls}, табличка ${red ?? 'молчит'}`)
    await get(`window.game.point({ side: 'left' }); window.game.point(window.game.state.walls[0] === 'front' ? { side: 'front' } : { side: window.game.state.walls[0] })`); await wait(80)
    say(await text('.aim.on .aim-no'), 'мышь ушла и вернулась: отказ виден')
  })
  await part('pocket', async () => {
    await prepare(['pocketFortify', 'fortify']); await open('antiquity-3', `s.epochs = 2; s.labor = 2; s.trays = s.trays.map((t) => ({ ...t, gift: null })); s.generation = window.game.core.rule(s, 'generations'); s.doom = { ...s.doom, id: 'fire' }; s.plots.forEach((p) => { if (p.building) p.building.star = false })`); await wait(500)
    const hint = await text('.hint.on p'); say(hint?.includes('укрепить'), `карман «Укрепить» приходит с репликой: ${hint}`); await shot('newbie-pocket')
  })
  await part('tag', async () => {
    await prepare(); await open('atom-7', `s.labor = 3; s.generation = window.game.core.rule(s, 'generations')`)
    const f = await get<{ before: number; after: number } | null>('window.game.finale'), tag = await text('.finale-tag.on'), wide = () => get<number>(`parseFloat(document.querySelector('.bar-next').style.width) + parseFloat(document.querySelector('.bar-more').style.width)`)
    say(f && tag?.replace(/\s/g, '').includes(String(f.before)), `бирка финала под табличкой: ${tag}, по расчёту ${JSON.stringify(f)}`); await shot('newbie-tag')
    // Дело, которое прибавляет финалу: в этом городе все здания уже укреплены, остаётся капсула.
    const plot = await get<number>(`(() => { const g = window.game, s = g.state, now = g.core.aftermath(s); let best = -1, top = 0; s.plots.forEach((p, plot) => { const c = { type: 'capsule', plot }; if (g.core.check(s, c)) return; const n = g.core.aftermath(s, c) - now; if (n > top) { top = n; best = plot } }); return best })()`)
    if (plot < 0) return say(false, 'капсула никому не нужна')
    await get(`window.game.take({ kind: 'tool', tool: 'capsule' })`); await over(plot); if (!(await get<boolean>('!!window.game.command'))) await get(`window.game.point({ plot: ${plot} })`); await wait(300)
    const aim = await text('.aim.on'), more = await text('.finale-tag.on')
    say(aim?.includes('Финал') && !aim.includes('Весь город'), `капсула показывает пользу: ${aim}, бирка: ${more}, полоса ${await wide()}`); await shot('newbie-tag-deed')
    const box = await get<{ w: number; sw: number }>(`(() => { const e = document.querySelector('.finale-tag'), d = e.querySelector('div'); return { w: e.getBoundingClientRect().width, sw: d.getBoundingClientRect().width } })()`); say(box.sw < box.w - 8, `числа помещаются на бирке: ${Math.round(box.sw)} из ${Math.round(box.w)}`)
  })
  await part('robbed', async () => {
    await prepare(); await open('steam-6', `s.walls = []; s.raids = [{ generation: s.generation, sides: ['back', 'front', 'left', 'right'] }]`)
    const plot = await get<number>(`(window.game.city.find((x) => x.robbed) ?? { plot: -1 }).plot`); if (plot < 0) return say(false, 'набег никого не грабит')
    await get(`window.game.point({ plot: ${plot} })`); await wait(800); const card = await text('.tips.on .sums'); say(card?.includes('Заберёт набег'), `карточка здания предупреждает о набеге: ${card?.split(' ').slice(-12).join(' ')}`); await shot('newbie-robbed')
    await page.locator('.core-building').hover(); await wait(400); const foot = await text('.tips.on .tip-foot'); say(foot?.includes('придёт набег'), `керн предупреждает о набеге: ${foot}`)
  })
  await part('card', async () => {
    await prepare(); await open('stone-4'); const plot = await get<number>('window.game.state.plots.findIndex((p) => !p.building)')
    await get(`window.game.take({ kind: 'tray', tray: 1 })`); await over(plot); await page.mouse.down(); await page.mouse.up(); await idle(); await wait(1000)
    const at = await get<boolean>(`!!window.game.state.plots[${plot}].building`), now = await text('.tips.on .tip-title')
    await over(plot); await wait(900); const then = await text('.tips.on .tip-title')
    say(at && !now && then, `после постройки карточка ждёт, пока мышь не уйдёт и не вернётся: сразу ${now ?? 'пусто'}, потом ${then}`)
  })
  await part('frames', async () => {
    const ring = () => get<{ x: number; y: number; r: number; b: number }[]>(`[...document.querySelectorAll('.spot.on')].map((e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, r: r.right, b: r.bottom } })`)
    await prepare(['end']); await get(`window.game.start({ hill: 'knoll', step: 0, traditions: ['priests', 'smiths'], seed: 'рамка' })`); await wait(200); await idle(); await wait(400); if (await page.locator('.epoch-screen').count()) await page.mouse.click(960, 540)
    await wait(400); await get(`window.game.send({ type: 'build', tray: 0, plot: 5 })`); await idle(); await wait(700)
    const [end] = await ring(), p = (await page.locator('.wheel-plate').boundingBox())!; say(end && end.b >= p.y + p.height && end.x <= p.x && end.r >= p.x + p.width, 'рамка урока о конце поколения обводит кнопку целиком'); await shot('newbie-frame-end')
    await prepare(['dig']); await open('antiquity-3', 's.labor = 2'); await page.keyboard.press('KeyQ'); await wait(700)
    const [dig] = await ring(), c = await get<{ y: number; h: number }>(`(() => { const s = window.game.state, i = s.plots.findIndex((p) => !p.building && p.ruins.length), p = window.hill.place({ at: 'plot', plot: i }); return { y: p.y, h: p.h } })()`)
    const line = (await page.locator('.hand-text').boundingBox())!, hint = await page.locator('.hint.on').boundingBox()
    say(dig && dig.y > c.y && hint && !(hint.x < line.x + line.width && hint.x + hint.width > line.x && hint.y < line.y + line.height && hint.y + hint.height > line.y), 'раскоп: рамка обводит свободный участок по земле, урок не лежит на строке с заданием'); await shot('newbie-frame-dig')
  })
  await part('ending', async () => {
    await prepare(); await get(`void window.playJournal('doom-fire')`); await page.waitForFunction('window.game.playing'); await wait(300); await get('window.game.skip()'); await wait(1500)
    say(await text('.laid-name'), `итог эпохи: ${await text('.laid-name')}. ${(await text('.laid-lost')) ?? 'Все здания оставили руины'}`); await shot('newbie-ending')
    await prepare(); await open('shop'); await page.getByRole('button', { name: 'Начать новую эпоху' }).click(); await wait(100); await get('window.game.skip()'); await wait(2300)
    say(await text('.epoch-card'), `начало эпохи: ${await text('.epoch-card')}`); await shot('newbie-epoch')
  })
  await part('find', async () => {
    await prepare(); await open('find', 's.finds = []; s.choice = { ...s.choice, from: "dig", options: s.choice.options.slice(0, 1) }'); await wait(500)
    const head = await text('.find-body h2'), go = page.getByRole('button', { name: 'Взять находку' })
    say(head?.startsWith('Под землёй лежала находка') && (await go.count()) === 1, `раскоп с одной вещью: ${head}`); await shot('newbie-find')
    await go.click(); await idle(); say((await get<number>('window.game.state.finds.length')) === 1, 'кнопка кладёт находку в витрину')
  })
  await part('finale', async () => {
    await prepare([], false)
    await get(`(() => { window.__log = []; const see = () => !!document.querySelector('.hud.finale .finale-line'); window.game.on('journal', ({ event }) => { if (event.type === 'layerSettled') window.__settled = performance.now(); if (event.type === 'finaleScored' && !window.__first) { window.__first = performance.now(); window.__seen = see() } }) })()`)
    await get(`void window.playJournal('finale')`); await page.waitForFunction('window.game.playing')
    await page.waitForFunction('window.__first', undefined, { timeout: 25000 }); await shot('newbie-finale')
    const r = await get<{ seen: boolean; ms: number; line: string }>(`({ seen: window.__seen, ms: Math.round(window.__first - window.__settled), line: document.querySelector('.finale-line').innerText.replace(/\\s+/g, ' ') })`)
    say(r.seen && r.ms > 300, `строка финала раньше чисел на ${r.ms} мс: ${r.line}`)
  })
  await part('won', async () => {
    await prepare()
    if (!(await get<boolean>('window.game.playing'))) await get(`void window.playJournal('finale')`); await wait(300); await get('window.game.skip()'); await page.waitForSelector('.result.on'); await wait(1600)
    const head = await text('.result-head h1'), n = await get<number>('window.game.state.epochs'); say(head?.startsWith('Холм прошёл') && !head.includes('все'), `победа называет число эпох (${n}): ${head}`); await shot('newbie-won')
    const line = await get<string>(`getComputedStyle(document.querySelector('.finale-line')).opacity`); say(line === '0', 'строка финала ушла с экрана итога')
  })
  await part('again', async () => {
    // Второй забег: всё, что игрок уже делал сам, не объясняют заново.
    await prepare([...GUIDE, ...POCKETS].map((g) => g.id).filter((x) => x !== 'gifts')); await get(`window.game.start({ hill: 'knoll', step: 0, traditions: ['priests', 'smiths'], seed: 'второй' })`); await wait(200); await idle(); await wait(400)
    if (await page.locator('.epoch-screen').count()) await page.mouse.click(960, 540)
    await wait(700); const first = await text('.hint.on p')
    await page.keyboard.press('Digit1'); await wait(500); const second = await text('.hint.on p')
    await get(`window.game.send({ type: 'build', tray: 0, plot: 5 })`); await idle(); await wait(500)
    const seen = await get<string[]>('[...window.game.profile.guide]')
    say(first?.includes('лотк') && second?.includes('участок') && seen.includes('pick') && seen.includes('place'), `сделанное запомнилось: ${seen.filter((x) => x !== 'gifts').join(', ')}. Уроки: ${first} / ${second}`)
  })
}
