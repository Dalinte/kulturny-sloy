import type { Page } from 'playwright-core'

// Концовки: победа, поражение, начало эпохи, полная витрина. Открывать с ?state=stone-4.
export default async (page: Page, shot: (name: string) => Promise<void>) => {
  page.setDefaultTimeout(4000)
  const prefix = process.env.SHOT_PREFIX ?? '', wait = (ms: number) => page.waitForTimeout(ms)
  await page.waitForFunction('window.ready === true')
  const only = process.env.ENDS?.split(',')
  const part = async (name: string, act: () => Promise<void>) => { if (!only || only.includes(name)) { await act(); await shot(`${prefix}ui-${name}`) } }
  // Финал до экрана итога: лотки и пояс ушли вниз, табличка славы на месте.
  await part('finale', async () => {
    await page.evaluate(`localStorage.setItem('sloy.settings', JSON.stringify({ music: 0, sfx: 0, speed: 4, calm: false, hints: false }))`); await page.reload(); await page.waitForFunction('window.ready === true')
    await page.evaluate(`void window.playJournal('finale')`); await page.waitForFunction('window.game.playing'); await page.waitForFunction(`document.querySelector('.hud.finale') || !window.game.playing`, undefined, { timeout: 20000 }); await wait(900)
    const seen = await page.evaluate(`(() => { const on = (s) => { const r = document.querySelector('.hud ' + s)?.getBoundingClientRect(); return !!r && r.top < innerHeight - 20 }; return { playing: window.game.playing, trays: on('.trays'), belt: on('.belt'), plaque: on('.plaque') } })()`) as { playing: boolean; trays: boolean; belt: boolean; plaque: boolean }
    console.log(`${seen.playing && !seen.trays && !seen.belt && seen.plaque ? 'да ' : 'НЕТ'} в финале стол убран, табличка на месте: ${JSON.stringify(seen)}`)
  })
  await part('won', async () => { if (!(await page.evaluate('window.game.playing'))) await page.evaluate(`void window.playJournal('finale')`); await wait(300); await page.evaluate('window.game.skip()'); await wait(2600) })
  await part('lost', async () => { await page.evaluate(`window.openState('medieval-5')`); await wait(300); await page.evaluate('window.game.abandon()'); await wait(2200) })
  await part('epoch', async () => { await page.evaluate(`window.openState('shop')`); await wait(500); await page.getByRole('button', { name: 'Начать новую эпоху' }).click(); await wait(100); await page.evaluate('window.game.skip()'); await wait(2300) })
  await part('swap', async () => { if (await page.locator('.epoch-screen').count()) await page.mouse.click(960, 540); await wait(400); await page.evaluate(`window.openState('find')`); await wait(600); await page.locator('.find-item').first().click(); await wait(600) })
}
