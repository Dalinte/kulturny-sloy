import type { Page } from 'playwright-core'
import { openProfile } from './seen.ts'

// Живые моменты: легенда, набег, раздвинутые слои, инструмент в руке, прицел над руинами, покупка в музее. EVENTS=layers,tool выбирает часть.
export default async (page: Page, shot: (name: string) => Promise<void>) => {
  page.setDefaultTimeout(4000)
  const prefix = process.env.SHOT_PREFIX ?? '', wait = (ms: number) => page.waitForTimeout(ms), only = process.env.EVENTS?.split(',')
  const part = async (name: string, act: () => Promise<void>) => { if (!only || only.includes(name)) { await act(); await shot(`${prefix}ui-${name}`) } }
  const open = async (name: string) => { await page.evaluate('window.game.skip()'); await page.waitForFunction('!window.game.playing'); await page.evaluate(`window.openState('${name}')`); await wait(350) }
  const over = async (plot: number) => {
    const p = (await page.evaluate(`(() => { const p = window.hill.place({ at: 'plot', plot: ${plot} }); return p && { x: p.x + (p.w ?? 0) / 2, y: p.y + (p.h ?? 0) / 2 } })()`)) as { x: number; y: number }
    await page.mouse.move(p.x - 5, p.y); await page.mouse.move(p.x, p.y); await wait(220)
  }
  await page.waitForFunction('window.ready === true')
  await page.evaluate(`localStorage.setItem('sloy.settings', JSON.stringify({ music: 0, sfx: 0, speed: 1, calm: false, hints: false }))`); await page.reload(); await page.waitForFunction('window.ready === true')
  await part('legend', async () => { await page.evaluate(`void window.playJournal('legend')`); await wait(1500) })
  await part('raid', async () => { await page.evaluate(`void window.playJournal('raid')`); await wait(1900) })
  await part('layers', async () => { await open('medieval-5'); await page.keyboard.down('Shift'); await wait(1100) })
  if (!only || only.includes('layers')) await page.keyboard.up('Shift')
  await part('tool', async () => { await open('medieval-5'); await page.keyboard.press('KeyW'); await over(1) })
  await part('aim', async () => { await open('medieval-5'); await page.keyboard.press('Digit1'); await over(12) })
  await part('look', async () => { await open('medieval-5'); await over(0); await wait(700) })
  await part('trays6', async () => {
    await open('medieval-5')
    await page.evaluate(`(() => { const s = structuredClone(window.game.state); s.trays = ['moneyChanger', 'embalmer', 'flintWorkshop', 'anatomyTheatre', 'alchemist', 'castle'].map((id, i) => ({ id, gift: i === 1 ? { kind: 'coins', n: 2 } : i === 4 ? { kind: 'star', n: 1 } : null })); s.labor = 7; window.game.load(s) })()`)
    await wait(300); await page.locator('[data-tray="4"]').hover(); await wait(500)
  })
  await part('museum-tip', async () => {
    await openProfile(page, 14, 1); await page.waitForFunction('window.ready === true'); await page.evaluate('window.game.leave()'); await wait(400); await page.getByRole('button', { name: /^Музей/ }).click(); await wait(500)
    await page.locator('[data-exhibit="hallMerchants"]').hover(); await wait(450)
  })
  await part('museum-finds', async () => { await page.locator('[data-exhibit="fundTools"]').hover(); await wait(450) })
}
