// Полный забег настоящей игрой: проверяет, что сцена не расходится с состоянием. HILL=knoll|river|ore
import type { Page } from 'playwright-core'

export default async (page: Page, shot: (name: string) => Promise<void>) => {
  const hill = process.env.HILL ?? 'ore'
  const log = await page.evaluate(async (id) => {
    const g = window.game, out: string[] = []
    g.start({ hill: id, step: 0, traditions: ['priests', 'smiths'], seed: 'проверка' })
    const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms))
    const idle = async () => { for (let i = 0; i < 400 && g.playing; i++) { g.skip(); await wait(10) } }
    await idle()
    for (let i = 0; i < 700; i++) {
      const s = g.state
      if (!s || s.phase === 'won' || s.phase === 'lost') break
      const go = async (c: Parameters<typeof g.send>[0]) => { if (g.core.check(g.state!, c)) return false; const p = g.send(c); await wait(12); g.skip(); await p; return true }
      if (s.choice) { if (!(await go({ type: 'takeFind', index: 0 }))) await go({ type: 'takeFind', index: null }); continue }
      if (s.phase === 'omen') { await go({ type: 'chooseOmen', index: 0 }); continue }
      if (s.phase === 'shop') { await go({ type: 'leaveShop' }); continue }
      if (!s.built) {
        let best = null as null | Parameters<typeof g.send>[0], v = -1
        s.trays.forEach((_, tray) => { for (let plot = 0; plot < s.plots.length; plot++) { const c = { type: 'build' as const, tray, plot }; if (g.core.check(s, c)) continue; const f = g.core.forecast(s, c), n = f.after + f.glory + (s.plots[plot]!.building ? -2 : s.plots[plot]!.ruins.length * 3); if (n > v) { v = n; best = c } } })
        if (best) { await go(best); continue }
      }
      if (s.labor > 0) { const p = s.plots.findIndex((x) => !x.building && x.ruins.length > 0); if (p >= 0 && s.finds.length < s.epoch && (await go({ type: 'dig', plot: p }))) continue }
      const e = s.epoch
      await go({ type: 'endGeneration' })
      if (g.state && g.state.epoch !== e) out.push(`эпоха ${g.state.epoch}`)
    }
    await idle()
    const s = g.state!
    return [...out, `${s.phase}, эпоха ${s.epoch}, поколение ${s.generation}, слава ${s.history.map((h) => `${h.glory}/${h.goal}`).join(' ')} ${s.glory}/${s.goal}`, `билетов ${g.profile.tickets}, забегов ${g.profile.runs}, встречено зданий ${g.profile.seen.buildings.length}, руин ${g.profile.seen.ruins.length}`]
  }, hill)
  console.log(log.join('\n'))
  await page.waitForTimeout(2600)
  await shot(`run-${hill}`)
}
