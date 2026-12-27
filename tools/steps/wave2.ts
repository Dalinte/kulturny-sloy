import type { Page } from 'playwright-core'
import { BUILDINGS, DOOMS, EXHIBITS, FINDS, LEGENDS } from '../../src/content/index.ts'
import { home, openProfile } from './seen.ts'

// Экраны второй волны одним заходом: WAVE=2 npm run shot -- --steps tools/steps/wave2.ts. PARTS=camp,museum выбирает часть.
export default async (page: Page, shot: (name: string) => Promise<void>) => {
  page.setDefaultTimeout(4000)
  const wait = (ms: number) => page.waitForTimeout(ms), get = <T>(code: string) => page.evaluate(code) as Promise<T>, parts = process.env.PARTS?.split(','), want = (x: string) => !parts || parts.includes(x)
  const ready = () => page.waitForFunction('window.ready === true'), size = async (width: number, height: number) => { await page.setViewportSize({ width, height }); await wait(300) }
  const go = async (name: string | RegExp) => { await page.getByRole('button', { name }).click(); await wait(650) }, back = async () => { await page.keyboard.press('Escape'); await wait(330) }
  const full = EXHIBITS.map((x) => x.id), half = ['hillRiver', 'hillOre', 'hallMerchants', 'hallUndertakers', 'hallBuilders', 'doomFlood', 'doomQuake', 'fundRelics', 'fundTools', 'restorer', 'projects']
  const profile = async (tickets: number, own: readonly string[], all = false) => {
    await get(`localStorage.clear(); localStorage.setItem('sloy.settings', JSON.stringify({ music: 0, sfx: 0, speed: 1, calm: false, hints: false }))`); await openProfile(page, tickets, own); await ready()
    if (!all) return
    const seen = { buildings: BUILDINGS.map((b) => b.id), ruins: BUILDINGS.map((b) => b.id), finds: FINDS.map((f) => f.id), legends: LEGENDS.map((l) => l.id), dooms: DOOMS.map((d) => d.id) }
    await page.evaluate((seen) => localStorage.setItem('sloy.profile', JSON.stringify({ v: 1, data: { ...window.game.profile, seen } })), seen); await page.goto(home(page)); await ready()
  }
  await size(1920, 1080)
  if (want('half')) {
    await profile(30, half)
    await go('Новый забег'); await page.mouse.move(960, 1060); await shot('w2-camp'); await back()
    await go(/^Музей/); await shot('w2-museum'); await page.locator('[data-exhibit="hallWarriors"]').hover(); await wait(400); await shot('w2-museum-tip')
    await page.locator('[data-exhibit="hallWarriors"]').click(); await wait(90); await page.locator('.ask .enamel').click(); await wait(2300); await page.mouse.move(1500, 1070); await wait(200); await shot('w2-museum-bought'); await back()
  }
  if (want('full')) {
    await profile(60, full, true)
    await go('Новый забег'); await page.mouse.move(960, 1060); await shot('w2-camp-full'); await size(1366, 768); await shot('w2-camp-full-s'); await size(2560, 1080); await shot('w2-camp-full-w'); await size(1920, 1080); await back()
    await go(/^Музей/); await shot('w2-museum-full'); await size(1366, 768); await shot('w2-museum-full-s'); await size(2560, 1080); await shot('w2-museum-full-w'); await size(1920, 1080); await back()
    await go('Справочник'); await page.locator('.drawer').nth(1).click(); await wait(300); await shot('w2-catalog-era'); await page.locator('.drawer').nth(5).click(); await wait(300); await page.locator('[data-id="astrolabe"]').click(); await wait(300); await shot('w2-catalog-finds')
    await size(1366, 768); await shot('w2-catalog-finds-s'); await page.locator('.drawer').nth(3).click(); await wait(300); await shot('w2-catalog-era-s'); await size(1920, 1080); await page.locator('.drawer').nth(6).click(); await wait(300); await shot('w2-catalog-legends'); await back()
  }
  if (want('game')) {
    await get(`window.openState('steam-6')`); await wait(500)
    await get(`(() => { const s = structuredClone(window.game.state); s.trays = ['geoSociety', 'worldFair', 'gunFoundry'].map((id) => ({ id, gift: null })); s.finds = ['plumbLine', 'legionEagle', 'writtenStone', 'harvestGoddess']; const p = s.plots.find((x) => x.building); p.building.id = 'geoSociety'; ['shamanHut', 'academy', 'scriptorium'].forEach((id, i) => { p.ruins[i] = { uid: 900 + i, id, star: i === 1, grown: 0 } }); p.ruins.length = 3; window.game.load(s) })()`); await wait(900)
    await page.locator('[data-tray="0"]').hover(); await wait(500); await shot('w2-game')
    await get(`localStorage.setItem('sloy.settings', JSON.stringify({ music: 0, sfx: 0, speed: 1, calm: false, hints: true }))`); await page.goto(home(page)); await ready()
    const others = ['pick', 'place', 'end', 'beside', 'goal', 'labor', 'star', 'doom', 'layers', 'core', 'above', 'dig', 'legend', 'wall', 'finale', 'gifts', 'hire']
    await page.evaluate((ids) => window.game.saveGuide(ids), others); await page.goto(home(page)); await ready()
    await get(`window.openState('medieval-5')`); await wait(400)
    await get(`(() => { const s = structuredClone(window.game.state); s.generation = 7; s.doom = { id: 'quake', crack: 2 }; s.plots.forEach((p) => { if (p.building) p.building.star = false }); window.game.load(s) })()`); await wait(900); await shot('w2-fortify')
  }
  if (want('wide')) { await size(2560, 1080); await get(`window.openState('shop')`); await wait(700); await shot('w2-shop-w'); await size(1920, 1080) }
}
