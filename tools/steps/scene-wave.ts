// Здания второй волны на холме: город, их руины в слоях и крылья мельницы (крутятся, стоят в спокойном режиме, есть у призрака).
// SHOT_BUILD=scene npm run shot -- --steps tools/steps/scene-wave.ts --query "?state=stone-4&wave=2"
import { readFileSync } from 'node:fs'
import type { Page } from 'playwright-core'
import { SECOND } from '../../src/content/buildings/second.ts'

interface Stand { stage: { hold: boolean; advance(s: number, step?: number): Promise<void> }; pieces: Map<number, { id: string; ruin: boolean; model: { name: string; children: { name: string; rotation: { z: number } }[] } }>; aimer: { group: { getObjectByName(n: string): object | undefined } }; models: { has(n: string): boolean } }

export default async (page: Page, shot: (name: string) => Promise<void>) => {
  await page.waitForFunction('window.ready')
  const read = (name: string) => JSON.parse(readFileSync(`tests/fixtures/${name}.json`, 'utf8')), ids = SECOND.map((b) => b.id), old = SECOND.filter((b) => b.era < 5)
  const missing = await page.evaluate((list) => { const { models } = window.hill as unknown as Stand; return list.flatMap((id) => [id, `${id}_ruin`]).filter((n) => !models.has(n)) }, ids)
  console.log(`Второй волны зданий ${ids.length}, без модели: ${missing.join(', ') || 'нет'}`)
  await page.addStyleTag({ content: '#ui{display:none!important}' })
  for (const [part, list] of [ids.slice(0, 24), [...ids.slice(24), 'windmill', 'windmill']].entries()) {
    const state = read('state-atom-7')
    let uid = 900
    state.plots = state.plots.map((_: unknown, k: number) => ({
      terrain: null, ash: false, shaft: false,
      ruins: [1, 2, 3, 4].flatMap((era) => { const same = old.filter((b) => b.era === era), b = same[(k + part * 5) % same.length]!; return [{ uid: uid++, id: b.id, star: (k + era) % 5 === 0, grown: 0 }] }),
      building: list[k] ? { uid: uid++, id: list[k], star: k % 5 === 0, grown: 0, fortified: k % 7 === 3, capsule: false, station: k % 7 === 5, cursed: false } : null,
    }))
    await page.evaluate(async (s) => { (window.game as typeof window.game & { load(s: unknown): void }).load(s); await new Promise((ok) => setTimeout(ok, 1200)) }, state)
    await shot(`wave-${part + 1}`)
    await page.evaluate(async () => { window.game.openLayers(true); await new Promise((ok) => setTimeout(ok, 1800)) })
    await shot(`wave-${part + 1}-open`)
    await page.evaluate(() => window.game.openLayers(false))
  }
  // Крылья: сколько повернулись за две секунды, есть ли они у руины и у призрака.
  const turn = () => page.evaluate(async () => {
    const h = window.hill as unknown as Stand, sails = () => [...h.pieces.values()].filter((p) => p.id === 'windmill' && !p.ruin).flatMap((p) => p.model.children.filter((o) => o.name === 'windmill_sails'))
    h.stage.hold = true
    const before = sails().map((o) => o.rotation.z)
    await h.stage.advance(2, 1 / 30)
    const after = sails().map((o) => o.rotation.z)
    h.stage.hold = false
    return { mills: before.length, turned: after.map((z, i) => Math.round((z - before[i]!) * 100) / 100) }
  })
  console.log('Крылья в обычном режиме:', JSON.stringify(await turn()))
  const state = read('state-medieval-5')
  state.trays = [{ id: 'windmill', gift: null }]
  state.built = false
  const free = state.plots.findIndex((p: { building: unknown }) => !p.building)
  console.log('Крылья у призрака:', await page.evaluate(async ([s, plot]) => {
    const g = window.game as typeof window.game & { load(s: unknown): void }
    g.load(s); g.take({ kind: 'tray', tray: 0 }); g.point({ plot })
    await new Promise((ok) => setTimeout(ok, 300))
    return !!(window.hill as unknown as Stand).aimer.group.getObjectByName('windmill_sails')
  }, [state, free] as const))
  await shot('wave-ghost')
  await page.evaluate(() => localStorage.setItem('sloy.settings', JSON.stringify({ calm: true })))
  await page.reload(); await page.waitForFunction('window.ready')
  const mills = read('state-medieval-5')
  mills.plots[7].building = { ...(mills.plots.find((p: { building: unknown }) => p.building).building), uid: 990, id: 'windmill', cursed: false }
  await page.evaluate((s) => (window.game as typeof window.game & { load(s: unknown): void }).load(s), mills)
  console.log('Крылья в спокойном режиме:', JSON.stringify(await turn()))
  await page.evaluate(() => localStorage.removeItem('sloy.settings'))
}
