// Предвестия: как выглядит холм за поколение до каждой катастрофы и сразу после неё, на развилке. Плюс замер кадра.
// SHOT_BUILD=scene npm run shot -- --steps tools/steps/scene-omen.ts --query "?state=stone-4"       DOOMS=fire,flood  AFTER=1 снять следы вместо предвестий
import type { Page } from 'playwright-core'
import type { DoomId } from '../../src/core/types.ts'

export default async (page: Page, shot: (name: string) => Promise<void>) => {
  await page.waitForFunction('window.ready')
  if (!process.env.UI) await page.addStyleTag({ content: '#ui,.guide,.lesson{display:none!important}' })
  for (const doom of (process.env.DOOMS ?? 'fire,eruption,flood,invasion,quake,plague,meteor').split(',') as DoomId[]) {
    await page.evaluate(async ([id, after]) => {
      await window.openState(after ? 'omen' : 'medieval-5')
      const g = window.game as typeof window.game & { load(s: unknown): void }, s = structuredClone(g.state!) as unknown as { doom: unknown; generation: number; history: { doom: string }[] }
      s.doom = { id, plot: 14, crack: 2 }
      if (after) s.history.at(-1)!.doom = id
      else s.generation = 8
      g.load(s)
      const { stage } = window.hill as unknown as { stage: { hold: boolean; advance(s: number, step?: number): Promise<void> } }
      stage.hold = true
      await stage.advance(5, 1 / 25)
    }, [doom, !!process.env.AFTER] as const)
    await shot(`${process.env.AFTER ? 'after' : 'omen'}-${doom}`)
  }
  console.log(await page.evaluate(async () => {
    await window.openState('atom-7')
    const { stage } = window.hill as unknown as { stage: { hold: boolean; renderNow(shadows?: boolean): void; renderer: { getContext(): WebGL2RenderingContext; info: { render: { calls: number; triangles: number }; programs: unknown[] } } } }, gl = stage.renderer.getContext(), px = new Uint8Array(4)
    stage.hold = true
    const run = (shadow: boolean) => { const t = performance.now(); for (let i = 0; i < 40; i++) { stage.renderNow(shadow); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px) } return ((performance.now() - t) / 40).toFixed(1) }
    run(true)
    const h = window.hill as unknown as { root: { visible: boolean }; world: { land: { visible: boolean }; far: { visible: boolean } } }, without = (o: { visible: boolean }) => { o.visible = false; const t = run(false); o.visible = true; return t }
    const parts = `без холма ${without(h.root)}, без долины ${without(h.world.land)}, без далей и неба ${without(h.world.far)}`
    return `${parts}. Кадр с тенями ${run(true)} мс, в покое ${run(false)} мс, вызовов ${stage.renderer.info.render.calls}, треугольников ${stage.renderer.info.render.triangles}, программ ${stage.renderer.info.programs.length}`
  }))
}
