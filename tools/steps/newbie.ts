import type { Page } from 'playwright-core'
import { GUIDE } from '../../src/content/tutorial.ts'
import { POCKETS } from '../../src/ui/lessons.ts'
import { home } from './seen.ts'

// На чём споткнулся игрок, который видит игру впервые. Каждая строка это замечание из docs/QA-player.md.
// NEWBIE=wheel,land,calm,pocket,tag,fates,robbed,card,frames,ending,pace,hire,places,find,finale,won,again,meteor,station,step,camp,vow,sums,wide,guests,quiet выбирает часть. NEWBIE_SIZE=1366x768 проверяет в маленьком окне, снимки тогда с припиской.
export default async (page: Page, snap: (name: string) => Promise<void>) => {
  page.setDefaultTimeout(5000)
  const size = process.env.NEWBIE_SIZE ? process.env.NEWBIE_SIZE.split('x').map(Number) : null, shot = (name: string) => snap(size ? `${name}-${size[0]}` : name)
  if (size) await page.setViewportSize({ width: size[0]!, height: size[1]! })
  const wait = (ms: number) => page.waitForTimeout(ms), get = <T>(code: string) => page.evaluate(code) as Promise<T>, only = process.env.NEWBIE?.split(',')
  const idle = async () => { await wait(30); await get('window.game.skip()'); await page.waitForFunction('!window.game.playing') }
  const say = (ok: unknown, text: string) => console.log(`${ok ? 'да ' : 'НЕТ'} ${text}`)
  const text = (selector: string) => get<string | null>(`[...document.querySelectorAll('${selector}')].filter((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true })).map((e) => e.innerText.replace(/\\s+/g, ' ').trim()).join(' / ') || null`)
  /** lessons: какие уроки ещё впереди. Без них подсказки выключены. */
  const prepare = async (lessons: string[] = [], calm = true, runs = 0) => {
    await page.evaluate(([guide, hints, calm, runs]) => {
      localStorage.clear()
      localStorage.setItem('sloy.settings', JSON.stringify({ music: 0, sfx: 0, speed: 1, calm, hints }))
      localStorage.setItem('sloy.profile', JSON.stringify({ v: 1, data: { version: 1, tickets: 0, exhibits: [], runs, hills: {}, guide, seen: { buildings: [], ruins: [], finds: [], legends: [], dooms: [] } } }))
    }, [[...GUIDE, ...POCKETS].map((g) => g.id).filter((x) => !lessons.includes(x)), lessons.length > 0, calm, runs] as const)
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
    const plot = await get<number>(`(() => { const g = window.game, s = g.state, now = g.core.aftermath(s).glory; let best = -1, top = 0; s.plots.forEach((p, plot) => { const c = { type: 'capsule', plot }; if (g.core.check(s, c)) return; const n = g.core.aftermath(s, c).glory - now; if (n > top) { top = n; best = plot } }); return best })()`)
    if (plot < 0) return say(false, 'капсула никому не нужна')
    await get(`window.game.take({ kind: 'tool', tool: 'capsule' })`); await over(plot); if (!(await get<boolean>('!!window.game.command'))) await get(`window.game.point({ plot: ${plot} })`); await wait(300)
    const aim = await text('.aim.on'), more = await text('.finale-tag.on')
    say(aim?.includes('Финал') && !aim.includes('Весь город'), `капсула показывает пользу: ${aim}, бирка: ${more}, полоса ${await wide()}`); await shot('newbie-tag-deed')
    const box = await get<{ w: number; sw: number }>(`(() => { const e = document.querySelector('.finale-tag'), d = e.querySelector('div'); return { w: e.getBoundingClientRect().width, sw: d.getBoundingClientRect().width } })()`); say(box.sw < box.w - 8, `числа помещаются на бирке: ${Math.round(box.sw)} из ${Math.round(box.w)}`)
  })
  await part('fates', async () => {
    // Нашествие грабит дома у края: в этом городе есть и те, кто погибнет, и те, кто станет руиной.
    // Укреплять и прятать капсулу можно в последние два поколения.
    const doomed = `s.generation = window.game.core.rule(s, 'generations') - 1; s.labor = 3; s.walls = []; s.raids = []; s.doom = { ...s.doom, id: 'invasion' }; s.plots.forEach((p) => { if (p.building) { p.building.fortified = false; p.building.capsule = false; p.building.star = false } })`
    await prepare(); await open('steam-6', doomed)
    const all = await get<Record<string, string>>('window.game.fates.before'), kinds = [...new Set(Object.values(all))], homes = Object.keys(all).length
    const marks = () => get<Record<string, string>>(`Object.fromEntries([...document.querySelectorAll('.fate-mark')].filter((e) => e.checkVisibility({ visibilityProperty: true })).map((e) => [e.dataset.plot, e.dataset.fate]))`), same = (a: object, b: object) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort())
    say(!Object.keys(await marks()).length, 'пока рука пуста, знаков над домами нет')
    await page.locator('.doom').hover(); await wait(500); say(same(await marks(), all), `мышь на карточке катастрофы: знаки у всех ${homes} домов (${kinds.join(', ')})`); await shot('newbie-fates')
    await page.mouse.move(4, 4); await wait(200); say(!Object.keys(await marks()).length, 'мышь ушла, знаки погасли')
    const lost = Number(Object.entries(all).find(([, f]) => f === 'lost')?.[0] ?? -1); if (lost < 0) return say(false, 'в этом городе никто не погибнет')
    for (const tool of ['fortify', 'capsule'] as const) {
      await get(`window.game.take({ kind: 'tool', tool: '${tool}' })`); await wait(150); const shown = same(await marks(), all)
      await get(`window.game.point({ plot: ${lost} })`); await wait(250); const aim = await text('.aim.on')
      say(shown && aim?.includes('Погибнет → станет'), `${tool}: знаки у всех, табличка: ${aim}`); if (tool === 'fortify') await shot('newbie-fates-fortify')
      await get('window.game.point(null); window.game.take(null)')
    }
    await get(`window.game.point({ plot: ${lost} })`); await wait(800); const card = await text('.tips.on .fate-line'); say(card === 'Катастрофа: погибнет без следа', `карточка здания: ${card}`); await shot('newbie-fates-card')
    await page.locator('.core-building').hover(); await wait(400); say(await text('.tips.on .fate-line'), `керн: ${await text('.tips.on .fate-line')}`)
    await page.mouse.move(4, 4); await open('steam-6', `${doomed}; s.generation = window.game.core.rule(s, 'generations')`); const last = await marks()
    say(Object.keys(last).length && Object.values(last).every((f) => f === 'lost'), `последнее поколение: горят знаки только над теми, кто погибнет: ${Object.keys(last).length}`); await shot('newbie-fates-last')
    await open('steam-6', doomed); await get(`window.game.take({ kind: 'tool', tool: 'station' })`); const idle = await get<number>(`(() => { const g = window.game, s = g.state; return s.plots.findIndex((p, plot) => { const c = { type: 'station', plot }; if (g.core.check(s, c)) return false; const f = g.core.forecast(s, c); return f.before === f.after && !f.coins && !f.legends.length }) })()`)
    if (idle >= 0) { await get(`window.game.point({ plot: ${idle} })`); await wait(250); say((await text('.aim.on')) === 'Пока ничего не меняет', `станция без прибавки: ${await text('.aim.on')}`) }
  })
  await part('robbed', async () => {
    await prepare(); await open('steam-6', `s.walls = []; s.raids = [{ generation: s.generation, sides: ['back', 'front', 'left', 'right'] }]`)
    const plot = await get<number>(`(window.game.city.find((x) => x.robbed) ?? { plot: -1 }).plot`); if (plot < 0) return say(false, 'набег никого не грабит')
    await get(`window.game.point({ plot: ${plot} })`); await wait(800); const card = await text('.tips.on .sums'); say(card?.includes('Заберёт набег') && card.endsWith('Останется 0'), `карточка здания предупреждает о набеге: ${card?.split(' ').slice(-14).join(' ')}`); await shot('newbie-robbed')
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
    const [dig] = await ring(), c = await get<{ y: number; h: number }>(`(() => { const s = window.game.state, i = s.plots.findIndex((p, k) => !p.building && p.ruins.length && !s.plots[k + s.width]?.building), p = window.hill.place({ at: 'plot', plot: i }); return { y: p.y, h: p.h } })()`)
    const line = (await page.locator('.hand-text').boundingBox())!, hint = await page.locator('.hint.on').boundingBox()
    say(dig && dig.y > c.y && hint && !(hint.x < line.x + line.width && hint.x + hint.width > line.x && hint.y < line.y + line.height && hint.y + hint.height > line.y), 'раскоп: рамка обводит свободный участок по земле, урок не лежит на строке с заданием'); await shot('newbie-frame-dig')
  })
  await part('ending', async () => {
    await prepare(); await get(`void window.playJournal('doom-fire')`); await page.waitForFunction('window.game.playing'); await wait(300); await get('window.game.skip()'); await wait(1500)
    say(await text('.laid-name'), `итог эпохи: ${await text('.laid-name')}. ${(await text('.laid-lost')) ?? 'Все здания оставили руины'}`); await shot('newbie-ending')
    await prepare(); await open('shop'); await page.getByRole('button', { name: 'Начать новую эпоху' }).click(); await wait(100); await get('window.game.skip()'); await wait(2300)
    say(await text('.epoch-card'), `начало эпохи: ${await text('.epoch-card')}`); await shot('newbie-epoch')
  })
  await part('pace', async () => {
    await prepare(); await open('steam-6', 's.glory = 300; s.generation = 3; s.goal = 21000'); await page.locator('.plaque').hover(); await wait(400)
    const need = await text('.plaque-gain'), tip = await text('.tips.on'); say(need?.includes('нужно') && tip?.includes('за каждое из'), `табло говорит, что доход мал: ${need}. Подсказка: ${tip}`); await shot('newbie-pace')
    const over = await get<string[]>(`[...document.querySelectorAll('.plaque-gain, .plaque-count')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.className)`); say(!over.length, `строки табло помещаются${over.length ? `, кроме: ${over.join()}` : ''}`)
  })
  await part('hire', async () => {
    await prepare(); await open('medieval-5'); await page.locator('.hire').hover(); await wait(500); say((await text('.hire'))?.includes('+1'), `кнопка найма: ${await text('.hire')}. Подсказка: ${await text('.tips.on')}`); await shot('newbie-hire')
  })
  await part('places', async () => {
    // Урок на экране не закрывает заголовок, руины и кнопки. В музее первым стоит экспонат, который открывает новый холм.
    const clear = () => get<string[]>(`(() => { const box = (e) => e.getBoundingClientRect(), hint = [...document.querySelectorAll('.hint.on, .hint.on .hint-face')].map(box); return [...document.querySelectorAll('.screen.on h1, .screen.on h2, .screen.on .relic, .screen.on button, .laid-name, .ending-row')].filter((e) => hint.some((a) => { const b = box(e); return Math.min(a.right, b.right) - Math.max(a.left, b.left) > 3 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 3 })).map((e) => (e.textContent || e.className).trim().slice(0, 40)) })()`)
    await prepare(['omens']); await open('omen'); await wait(700); const omens = await clear(); say((await text('.hint.on p')) && !omens.length, `урок на развилке ничего не закрывает${omens.length ? `, кроме: ${omens.join('; ')}` : ''}`)
    const cut = await get<boolean>(`(() => { const a = document.querySelector('.ending h1'), r = document.createRange(); r.selectNodeContents(a); const t = r.getBoundingClientRect(), b = document.querySelector('.peek-go').getBoundingClientRect(); return t.right > b.left && t.left < b.right && t.bottom > b.top && t.top < b.bottom })()`); say(!cut, 'кнопка «Посмотреть на холм» не закрывает заголовок'); await shot('newbie-omens')
    await prepare(['museum']); await page.evaluate(`(() => { const p = JSON.parse(localStorage.getItem('sloy.profile')); p.data.tickets = 30; localStorage.setItem('sloy.profile', JSON.stringify(p)) })()`); await page.reload(); await page.waitForFunction('window.ready === true'); await page.getByRole('button', { name: /^Музей/ }).click(); await wait(900)
    const at = await get<string | undefined>(`(() => { const r = document.querySelector('.spot.on')?.getBoundingClientRect(); return r && [...document.querySelectorAll('.exhibit')].find((e) => { const b = e.getBoundingClientRect(); return Math.abs(b.left - r.left - 8) < 4 && Math.abs(b.top - r.top - 8) < 4 })?.dataset.exhibit })()`), museum = await clear()
    say(at === 'hillRiver', `урок в музее показывает на ${at}${museum.length ? `, закрыты: ${museum.join('; ')}` : ''}`); await shot('newbie-museum')
  })
  await part('meteor', async () => {
    const strike = `s.labor = 3; s.generation = window.game.core.rule(s, 'generations') - 1; s.raids = []; const free = s.plots.findIndex((p) => !p.building && !p.terrain), home = s.plots.findIndex((p) => p.building)`
    await prepare(); await open('steam-6', `${strike}; s.doom = { id: 'meteor', plot: free }`); const plot = await get<number>('window.game.state.doom.plot')
    say((await text('.doom .fate-twist'))?.includes('участок'), `знак метеорита называет место: ${await text('.doom .fate-twist')}`)
    await over(plot); await wait(800); say((await text('.tips.on .tip-title'))?.startsWith('Сюда упадёт метеорит'), `пустой участок под ударом: ${await text('.tips.on .tip')}`); await shot('newbie-meteor')
    await get(`window.game.take({ kind: 'tray', tray: 0 })`); await get(`window.game.point({ plot: ${plot} })`); await wait(250); say((await text('.aim.on'))?.includes('Сюда упадёт метеорит'), `постройка под удар: ${await text('.aim.on')}`)
    await get('window.game.point(null); window.game.take(null)'); await open('steam-6', `${strike}; s.plots.forEach((p) => { if (p.building) { p.building.fortified = false; p.building.capsule = false } }); s.doom = { id: 'meteor', plot: home }`)
    for (const tool of ['fortify', 'capsule']) { await get(`window.game.take(null); window.game.take({ kind: 'tool', tool: '${tool}' }); window.game.point({ plot: window.game.state.doom.plot })`); await wait(250); const said = await text('.aim.on'); say(said?.includes('Метеорит снесёт') || said?.includes('уже'), `${tool} под метеоритом: ${said}`) }
    await get('window.game.point(null); window.game.take(null)'); await open('steam-6', `${strike}; s.doom = { id: 'quake', crack: 2 }`); say((await text('.doom .fate-twist')) === 'Столбец 3 ляжет на столбец 4', `знак землетрясения: ${await text('.doom .fate-twist')}`)
  })
  await part('station', async () => {
    await prepare(); await open('steam-6', `s.labor = 3; s.plots.forEach((p) => { if (p.building) { p.building.station = false; p.building.cursed = false } })`); await get(`window.game.take({ kind: 'tool', tool: 'station' })`)
    const all = await get<string[]>(`(async () => { const g = window.game, out = []; for (let plot = 0; plot < g.state.plots.length; plot++) { if (g.core.check(g.state, { type: 'station', plot })) continue; g.point({ plot }); await new Promise((ok) => setTimeout(ok, 60)); out.push(document.querySelector('.aim.on')?.textContent ?? '') } return out })()`)
    say(all.some((x) => x.includes('Поставь вторую станцию')), `первая станция объясняет себя: ${[...new Set(all)].slice(0, 3).join(' / ')}`); await shot('newbie-station')
  })
  await part('step', async () => {
    await prepare(); await open('medieval-5'); say(!(await text('.plaque .step-seal')), 'на ступени 0 печати нет')
    await open('medieval-5', 's.config = { ...s.config, step: 3 }'); await page.locator('.plaque .step-seal').hover(); await wait(400); const tip = await text('.tips.on'); say(tip?.includes('Цели выше на 16%') && tip.includes('Набеги'), `печать ступени: ${await text('.plaque .step-seal')}, правила: ${tip}`); await shot('newbie-step')
    await page.keyboard.press('Escape'); await wait(500); say((await text('.pref-step'))?.includes('Ступень 3'), `пауза: ${await text('.pref-step')}`); await shot('newbie-step-pause'); await page.keyboard.press('Escape'); await wait(300)
    await open('shop', 's.config = { ...s.config, step: 5 }'); await page.getByRole('button', { name: 'Начать новую эпоху' }).click(); await wait(100); await get('window.game.skip()'); await wait(2300); say((await text('.epoch-card'))?.includes('Цели выше на 30%'), `заставка эпохи: ${await text('.epoch-card .epoch-row:last-child')}`); await shot('newbie-step-epoch')
  })
  await part('camp', async () => {
    await prepare(); await page.evaluate(`(() => { const p = JSON.parse(localStorage.getItem('sloy.profile')); p.data.runs = 4; p.data.hills = { knoll: { won: true, step: 5, best: 900 } }; localStorage.setItem('sloy.profile', JSON.stringify(p)) })()`); await page.reload(); await page.waitForFunction('window.ready === true')
    await page.getByRole('button', { name: 'Новый забег' }).click(); await wait(700); await page.locator('.stair').nth(5).hover(); await wait(400); const tip = await text('.tips.on'); say(tip?.includes('Цели выше на 30%') && !tip.includes('ещё на'), `ступень на сборах: ${tip}`); await shot('newbie-camp')
  })
  await part('vow', async () => {
    // Слава катастрофы вне последней эпохи: последние слова зданий и находки.
    await prepare(); await open('steam-6', `s.generation = window.game.core.rule(s, 'generations'); s.doom = { id: 'fire' }; s.plots.forEach((p) => { if (p.building) p.building.cursed = false }); s.finds = ['graveBoat', ...s.finds].slice(0, 5)`); const f = await get<{ before: number } | null>('window.game.finale'), tag = await text('.finale-tag.on')
    say(f && tag?.startsWith('Катастрофа добавит'), `слава катастрофы: расчёт ${f?.before ?? 'пусто'}, бирка ${tag ?? 'молчит'}`); await shot('newbie-vow')
  })
  await part('sums', async () => {
    await prepare(); await open('atom-7'); const plot = await get<number>(`[...window.game.city].sort((a, b) => b.parts.length - a.parts.length)[0].plot`); await get(`window.game.point({ plot: ${plot} })`); await wait(800)
    const heads = await get<string[]>(`[...document.querySelectorAll('.tips.on .sum span')].map((e) => e.textContent)`), tall = (await page.locator('.tips.on .tip-building').boundingBox())!.height; say(heads.includes('Сила') && heads.at(-1) === 'Приносит славы', `карточка сильного дома: ${heads.join(', ')}, высота ${Math.round(tall)}`); await shot('newbie-sums')
  })
  await part('wide', async () => {
    // Самый широкий пояс и полный список легенд: ничего не закрыто. Карточка второго лотка не ложится на третий и на пояс.
    await prepare(); await open('atom-7', 's.coins = 1220; s.labor = 7'); await get(`window.game.point({ plot: window.game.state.plots.findIndex((p) => p.building) })`); await wait(200)
    const hit = (a: string, b: string) => get<boolean>(`(() => { const box = (s) => document.querySelector(s)?.getBoundingClientRect(), a = box('${a}'), b = box('${b}'); return !!a && !!b && Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2 })()`)
    say(!(await hit('.core-legends.on', '.belt')), 'пояс не закрывает список легенд'); await shot('newbie-wide'); await get('window.game.point(null)')
    await page.locator('[data-tray="1"]').hover(); await wait(700); say(!(await hit('.tips.on > .tip', '[data-tray="2"]')) && !(await hit('.tips.on > .tip', '.belt')), 'карточка второго лотка не закрывает третий и пояс'); await shot('newbie-tray')
  })
  await part('guests', async () => {
    await prepare(); await get(`void window.playJournal('doom-invasion')`); await page.waitForFunction('window.game.playing'); await wait(300); await get('window.game.skip()'); await wait(1500)
    const said = await text('.ending-guests'), name = await get<string | undefined>(`window.game.state.foreign[0]`); say(/^Пришельцы остались жить\. В новой эпохе встретятся здания [а-яё]+\.$/.test(said ?? ''), `итог эпохи после нашествия: ${said} (в запасе ${name})`); await shot('newbie-guests')
    const over = await get<string[]>(`(() => { const box = (s) => document.querySelector(s)?.getBoundingClientRect(), laid = box('.laid'), head = box('.altar h2'), back = box('.peek-go'); return [laid && head && laid.bottom > head.top && 'слой лёг на заголовок', laid && back && laid.bottom > back.top && 'слой лёг на кнопку'].filter(Boolean) })()`); say(!over.length, `итог эпохи помещается${over.length ? `: ${over.join()}` : ''}`)
  })
  await part('quiet', async () => {
    // Урок молчит, когда дело сейчас бесполезно.
    await prepare(['labor']); await open('antiquity-3', `s.plots.forEach((p) => { p.building = null }); s.labor = 2`); await wait(400); say(!(await text('.hint.on p')), `на пустом холме урока о труде нет: ${(await text('.hint.on p')) ?? 'тихо'}`)
    await prepare(['labor']); await open('antiquity-3', 's.labor = 2'); await wait(400); say((await text('.hint.on p'))?.includes('труда'), `на холме есть дом, урок о труде пришёл: ${await text('.hint.on p')}`)
    for (const [doom, there] of [['plague', false], ['quake', true]] as const) { await prepare(['pocketCapsule']); await open('steam-6', `s.labor = 2; s.capsuled = false; s.generation = window.game.core.rule(s, 'generations') - 1; s.doom = { ...s.doom, id: '${doom}', crack: 0 }; s.plots.forEach((p) => { if (p.building) { p.building.star = false; p.building.capsule = false } })`); await wait(400); const hint = await text('.hint.on p'); say(!!hint?.includes('капсул') === there, `${doom}: реплика о капсуле ${hint ? 'пришла' : 'молчит'}`) }
  })
  await part('find', async () => {
    await prepare(); await open('find', 's.finds = []; s.choice = { ...s.choice, from: "dig", options: s.choice.options.slice(0, 1) }'); await wait(500)
    const head = await text('.find-body h2'), go = page.getByRole('button', { name: 'Взять находку' })
    say(head?.startsWith('Нашлась одна вещь') && (await go.count()) === 1, `раскоп с одной вещью: ${head}`); await shot('newbie-find')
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
    await prepare(['pick', 'beside', 'goal', 'layers', 'dig', 'wall', 'finale'])
    if (!(await get<boolean>('window.game.playing'))) await get(`void window.playJournal('finale')`); await wait(300); await get('window.game.skip()'); await page.waitForSelector('.result.on'); await wait(1600)
    const head = await text('.result-head h1'), n = await get<number>('window.game.state.epochs'); say(head?.startsWith('Холм прошёл') && !head.includes('все'), `победа называет число эпох (${n}): ${head}`); await shot('newbie-won')
    say(await text('.result-heritage'), `итог забега называет вклад руин: ${await text('.result-heritage')}`)
    const old = await get<string[]>(`['pick', 'beside', 'goal', 'layers', 'dig', 'wall', 'finale'].filter((x) => !window.game.profile.guide.includes(x))`); say(!old.length, `после победы уроки первого забега пройдены${old.length ? `, кроме: ${old.join()}` : ''}`)
    const line = await get<string>(`getComputedStyle(document.querySelector('.finale-line')).opacity`); say(line === '0', 'строка финала ушла с экрана итога')
  })
  await part('again', async () => {
    // Сделанное самим игроком запоминается, даже если показ снял урок раньше.
    await prepare([...GUIDE, ...POCKETS].map((g) => g.id).filter((x) => x !== 'gifts')); await get(`window.game.start({ hill: 'knoll', step: 0, traditions: ['priests', 'smiths'], seed: 'второй' })`); await wait(200); await idle(); await wait(400)
    if (await page.locator('.epoch-screen').count()) await page.mouse.click(960, 540)
    await wait(700); const first = await text('.hint.on p')
    await page.keyboard.press('Digit1'); await wait(500); const second = await text('.hint.on p')
    await get(`window.game.send({ type: 'build', tray: 0, plot: 5 })`); await idle(); await wait(500)
    const seen = await get<string[]>('[...window.game.profile.guide]')
    say(first?.includes('лотк') && second?.includes('участок') && seen.includes('pick') && seen.includes('place'), `сделанное запомнилось: ${seen.filter((x) => x !== 'gifts').join(', ')}. Уроки: ${first} / ${second}`)
    // Второй забег: уроков первой эпохи больше нет.
    await prepare([...GUIDE, ...POCKETS].map((g) => g.id).filter((x) => x !== 'gifts'), true, 1); await get(`window.game.start({ hill: 'knoll', step: 0, traditions: ['priests', 'smiths'], seed: 'третий' })`); await wait(200); await idle(); await wait(400)
    if (await page.locator('.epoch-screen').count()) await page.mouse.click(960, 540)
    await wait(700); const old = await text('.hint.on p'); say(!old, `второй забег начинается без старых уроков: ${old ?? 'тихо'}`)
  })
}
