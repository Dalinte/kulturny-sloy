import type { Page } from 'playwright-core'
import { BUILDINGS, EXHIBITS } from '../../src/content/index.ts'
import { openProfile } from './seen.ts'

// Читаемость на 1366×768: нет букв мельче 13 пикселей, текст не вылезает из своего предмета и за край окна.
const CHECK = `(() => {
  const out = new Map(), seen = (e) => { const c = getComputedStyle(e); return c.visibility !== 'hidden' && c.display !== 'none' && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) }
  const note = (kind, e, extra) => { const key = kind + ' .' + (e.className || e.tagName) + ' ' + extra; out.set(key, (out.get(key) ?? 0) + 1) }
  for (const e of document.querySelectorAll('#ui *, .tips *, .hint *')) {
    const text = [...e.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()).map((n) => n.textContent.trim()).join(' ')
    if (!text || !seen(e) || e.closest('.odo, .sr, .hand') || e.matches('.pocket kbd')) continue
    const size = parseFloat(getComputedStyle(e).fontSize)
    if (size < 12.95) note('МЕЛКО', e, size.toFixed(1) + ' «' + text.slice(0, 24) + '»')
    const range = document.createRange(); range.selectNodeContents(e)
    const r = range.getBoundingClientRect(), box = e.closest('.tray-tag, .find-label, .index-card, .omen-label, .laid-name, .doom, .plate, .mini, .pocket, .drawer, .plaque-in, .tip, .hint, .city-tag, .mockup-label, .core-legends, .notice, .epoch-card, .board, .exhibit-name, .result-foot, .result-head')
    if (r.width && (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1)) note('ЗА ОКНОМ', e, '«' + text.slice(0, 30) + '»')
    if (box && r.width) { const b = box.getBoundingClientRect(), over = Math.max(b.left - r.left, r.right - b.right, b.top - r.top, r.bottom - b.bottom); if (e.matches('.tray-name') && r.width > b.width * 0.9) note('ШИРЕ БУМАГИ', e, '«' + text + '»'); if (over > (e.matches('.tray-name') ? 5 : 2)) note('ВЫЛЕЗ', e, 'из .' + box.className.split(' ')[0] + ' на ' + over.toFixed(0) + ' «' + text.slice(0, 30) + '»') }
  }
  const things = ['.case.on', '.core-open', '.plaque', '.corner', '.doom', '.summon.on', '.wheel-plate', '.belt', '.notice.on'].map((s) => [s, document.querySelector('.hud:not(.off) ' + s)]).filter(([, e]) => e && seen(e)).map(([s, e]) => [s, e.getBoundingClientRect()])
  if (!document.querySelector('.screen.on')) things.forEach(([a, r], i) => things.slice(i + 1).forEach(([b, q]) => {
    const w = Math.min(r.right, q.right) - Math.max(r.left, q.left), t = Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top)
    if (w > 3 && t > 3) out.set('НАЕХАЛ ' + a + ' на ' + b + ' на ' + w.toFixed(0) + '×' + t.toFixed(0), 1)
  }))
  return [...out].map(([k, n]) => (n > 1 ? k + ' ×' + n : k))
})()`

/** Бирки одного экрана, которые легли друг на друга. */
const crossed = (selector: string) => `(() => { const list = [...document.querySelectorAll('${selector}')].filter((e) => e.checkVisibility()).map((e) => [e.textContent.trim(), e.getBoundingClientRect()]), out = []; list.forEach(([a, r], i) => list.slice(i + 1).forEach(([b, q]) => { if (Math.min(r.right, q.right) - Math.max(r.left, q.left) > 1 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 1) out.push(a + ' и ' + b) })); return out })()`

export default async (page: Page, shot: (name: string) => Promise<void>) => {
  page.setDefaultTimeout(4000)
  const wait = (ms: number) => page.waitForTimeout(ms)
  let bad = 0
  const look = async (name: string) => { const list = (await page.evaluate(CHECK)) as string[]; bad += list.length; console.log(`${list.length ? 'НЕТ' : 'да '} ${name}${list.length ? '\n     ' + list.slice(0, 12).join('\n     ') : ''}`) }
  await page.setViewportSize({ width: 1366, height: 768 })
  await openProfile(page); await page.waitForFunction('window.ready === true')
  await page.evaluate(`localStorage.setItem('sloy.settings', JSON.stringify({ music: 0, sfx: 0, speed: 1, calm: true, hints: false }))`); await page.reload(); await page.waitForFunction('window.ready === true'); await wait(400)
  await look('фасад')
  for (const [name, button] of [['сборы', 'Новый забег'], ['музей', /^Музей/], ['настройки', 'Настройки']] as const) { await page.getByRole('button', { name: button }).click(); await wait(400); await look(name); await page.keyboard.press('Escape'); await wait(300) }
  // Полный музей: на плане все бирки сразу, и ни одна не лежит на другой.
  await openProfile(page, 60, EXHIBITS.map((x) => x.id)); await page.waitForFunction('window.ready === true')
  for (const [name, button, selector] of [['полные сборы', 'Новый забег', '.mockup-label, .banner'], ['полный музей', /^Музей/, '.exhibit-name']] as const) { await page.getByRole('button', { name: button }).click(); await wait(400); await look(name); const list = (await page.evaluate(crossed(selector))) as string[]; bad += list.length; console.log(`${list.length ? 'НЕТ' : 'да '} ${name}: бирки не касаются друг друга${list.length ? '\n     ' + list.join('\n     ') : ''}`); await page.keyboard.press('Escape'); await wait(300) }
  await page.evaluate(`localStorage.setItem('sloy.profile', JSON.stringify({ v: 1, data: { ...window.game.profile, seen: { buildings: [], ruins: [], finds: [], legends: [], dooms: [] } } }))`)
  await page.getByRole('button', { name: 'Справочник' }).click(); await wait(400)
  for (let i = 0; i < 10; i++) { await page.locator('.drawer').nth(i).click(); await wait(90); const n = await page.locator('.mini:not(.unknown)').count(); for (let k = 0; k < n; k += 3) { await page.locator('.mini:not(.unknown)').nth(k).click(); await wait(60); const list = (await page.evaluate(CHECK)) as string[]; if (list.length) { bad += list.length; console.log(`НЕТ справочник ${i}/${k}\n     ` + list.slice(0, 5).join('\n     ')) } } }
  console.log('да  справочник просмотрен'); await page.keyboard.press('Escape'); await wait(300)
  for (const s of ['stone-4', 'antiquity-3', 'medieval-5', 'steam-6', 'atom-7', 'omen', 'shop', 'find', 'won', 'lost']) { await page.evaluate(`window.openState('${s}')`); await wait(500); await look(s) }
  // У каждой катастрофы знак своей высоты. Цель достигнута, поэтому видна и кнопка призыва.
  for (const id of ['fire', 'eruption', 'flood', 'invasion', 'quake', 'plague', 'meteor']) {
    await page.evaluate(`window.openState('steam-6')`); await wait(250)
    await page.evaluate(`(() => { const s = structuredClone(window.game.state); s.doom = { id: '${id}', plot: 3, crack: 1 }; s.glory = s.goal + 10; s.generation = 3; window.game.load(s) })()`); await wait(250)
    await look(`знак: ${id}, ${(await page.locator('.summon.on').count()) ? 'кнопка призыва видна' : 'кнопки призыва нет'}`)
    if (id === 'invasion') await shot('text-doom')
  }
  // Самые длинные имена в шести лотках.
  const long = [...BUILDINGS].sort((a, b) => b.name.length - a.name.length).slice(0, 6).map((b) => b.id)
  await page.evaluate(`window.openState('medieval-5')`); await wait(300)
  await page.evaluate(`(() => { const s = structuredClone(window.game.state); s.trays = ${JSON.stringify(long)}.map((id) => ({ id, gift: null })); s.glory = 183185; s.goal = 18900; window.game.load(s) })()`); await wait(300); await look('шесть лотков и большие числа'); await shot('text-trays6')
  console.log(bad ? `Замечаний: ${bad}` : 'Текст в порядке')
}
