import type { Page } from 'playwright-core'
import { GUIDE } from '../../src/content/tutorial.ts'

// Подсказки обучения по одной: все остальные помечены показанными. HINTS=wall,hire выбирает часть.
const CASES: Record<string, { state?: string; act?: string; key?: string }> = {
  goal: { state: 'stone-4' }, labor: { state: 'stone-4' }, layers: { state: 'antiquity-3' }, core: { state: 'antiquity-3' }, above: { state: 'antiquity-3', key: 'Digit1' }, dig: { state: 'antiquity-3' },
  legend: { state: 'medieval-5' }, wall: { state: 'medieval-5' }, finale: { state: 'atom-7' }, gifts: { state: 'medieval-5' }, shop: { state: 'shop' }, omens: { state: 'omen' },
  hire: { state: 'medieval-5', act: `(() => { const s = structuredClone(window.game.state); s.labor = 0; window.game.load(s) })()` },
}
export default async (page: Page, shot: (name: string) => Promise<void>) => {
  page.setDefaultTimeout(4000)
  for (const id of (process.env.HINTS ?? Object.keys(CASES).join()).split(',')) {
    const c = CASES[id]!
    await page.waitForFunction('window.ready === true')
    await page.evaluate((guide) => localStorage.setItem('sloy.profile', JSON.stringify({ v: 1, data: { version: 1, tickets: 5, exhibits: [], runs: 1, hills: {}, guide, seen: { buildings: [], ruins: [], finds: [], legends: [], dooms: [] } } })), GUIDE.map((g) => g.id).filter((x) => x !== id))
    await page.reload(); await page.waitForFunction('window.ready === true')
    await page.evaluate(`window.openState('${c.state}')`); await page.waitForTimeout(500)
    if (c.act) await page.evaluate(c.act)
    if (c.key) await page.keyboard.press(c.key)
    await page.waitForTimeout(600)
    const r = (await page.evaluate(`(() => { const b = document.querySelector('.hint.on'); if (!b) return null; const r = b.getBoundingClientRect(); return [b.textContent, b.dataset.side, r.x | 0, r.y | 0, r.right | 0, r.bottom | 0].join(' | ') })()`)) as string | null
    console.log(r ? `да  ${id}: ${r}` : `НЕТ ${id}`)
    if (process.env.HINT_SHOTS) await shot(`hint-${id}`)
  }
}
