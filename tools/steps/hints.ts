import type { Page } from 'playwright-core'
import { GUIDE } from '../../src/content/tutorial.ts'
import { POCKETS } from '../../src/ui/lessons.ts'

// Подсказки обучения по одной: все остальные помечены показанными. HINTS=wall,hire выбирает часть.
// HINT_TIPS=1 наводит мышь на предметы стола: подсказка предмета и карточки терминов не должны закрывать урок.
const CASES: Record<string, { state?: string; act?: string; key?: string }> = {
  goal: { state: 'stone-4' }, labor: { state: 'stone-4' }, layers: { state: 'antiquity-3' }, core: { state: 'antiquity-3' }, above: { state: 'antiquity-3', key: 'Digit1' }, dig: { state: 'antiquity-3' },
  legend: { state: 'medieval-5' }, wall: { state: 'medieval-5', act: `(() => { const s = structuredClone(window.game.state); s.walls = []; s.raids = [{ generation: s.generation + 1, sides: ['right'] }]; window.game.load(s) })()` }, finale: { state: 'atom-7' }, gifts: { state: 'medieval-5' }, shop: { state: 'shop' }, omens: { state: 'omen' },
  reached: { state: 'stone-4', act: `window.game.load({ ...window.game.state, glory: window.game.state.goal })` }, summon: { state: 'steam-6', act: `window.game.load({ ...window.game.state, glory: window.game.state.goal })` },
  pocketStation: { state: 'steam-6' }, pocketShaft: { state: 'atom-7' },
  hire: { state: 'medieval-5', act: `(() => { const s = structuredClone(window.game.state); s.labor = 0; window.game.load(s) })()` },
}
export default async (page: Page, shot: (name: string) => Promise<void>) => {
  page.setDefaultTimeout(4000)
  for (const id of (process.env.HINTS ?? Object.keys(CASES).join()).split(',')) {
    const c = CASES[id]!
    await page.waitForFunction('window.ready === true')
    await page.evaluate((guide) => localStorage.setItem('sloy.profile', JSON.stringify({ v: 1, data: { version: 1, tickets: 5, exhibits: [], runs: 0, hills: {}, guide, seen: { buildings: [], ruins: [], finds: [], legends: [], dooms: [] } } })), [...GUIDE, ...POCKETS].map((g) => g.id).filter((x) => x !== id))
    await page.reload(); await page.waitForFunction('window.ready === true')
    await page.evaluate(`window.openState('${c.state}')`); await page.waitForTimeout(500)
    if (c.act) await page.evaluate(c.act)
    if (c.key) await page.keyboard.press(c.key)
    await page.waitForTimeout(600)
    const r = (await page.evaluate(`(() => { const b = document.querySelector('.hint.on'); if (!b) return null; const r = b.getBoundingClientRect(); return [b.textContent, b.dataset.side, r.x | 0, r.y | 0, r.right | 0, r.bottom | 0].join(' | ') })()`)) as string | null
    console.log(r ? `да  ${id}: ${r}` : `НЕТ ${id}`)
    if (process.env.HINT_SHOTS) await shot(`hint-${id}`)
    if (!process.env.HINT_TIPS || !r) continue
    const bad: string[] = [], over = () => page.evaluate(`(() => {
      const box = (s) => [...document.querySelectorAll(s)].map((e) => e.getBoundingClientRect()), hint = box('.hint.on, .hint.on .hint-face'), tips = box('.tips.on > .tip'), side = box('.tips.on .tip-side.on')
      const hit = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2, out = (a) => a.left < -1 || a.top < -1 || a.right > innerWidth + 1 || a.bottom > innerHeight + 1
      return { shown: tips.length > 0, terms: side.length > 0, main: tips.some((t) => hint.some((x) => hit(t, x))), side: side.some((t) => hint.some((x) => hit(t, x))), out: [...tips, ...side].some(out) }
    })()`) as Promise<{ shown: boolean; terms: boolean; main: boolean; side: boolean; out: boolean }>
    let shown = 0, terms = 0
    for (const spot of ['[data-tray="0"]', '[data-tray="2"]', '.plaque', '.doom', '[data-deed="dig"]', '[data-deed="move"]', '.core-band']) {
      const el = page.locator(spot).first()
      if (!(await el.count())) continue
      const b = await el.boundingBox()
      if (!b) continue
      await page.mouse.move(960, 3); await page.waitForTimeout(40); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(330)
      const first = await over()
      if (!first.shown) continue
      shown++
      if (first.main) bad.push(`${spot} закрывает урок`)
      if (first.terms) bad.push(`${spot}: термины пришли сразу`)
      await page.waitForTimeout(430)
      const then = await over()
      if (then.terms) terms++
      if (then.side) bad.push(`${spot}: термины закрывают урок`)
      if (then.out) bad.push(`${spot}: подсказка за краем окна`)
    }
    if (process.env.HINT_SHOTS) await shot(`hint-${id}-tip`)
    console.log(`${bad.length ? 'НЕТ' : 'да '} ${id}: урок виден рядом с ${shown} подсказками, термины у ${terms}${bad.length ? '\n     ' + bad.join('\n     ') : ''}`)
  }
}
