// Сколько стоит кадр: пустой экран, холм, долина, дали с небом, тени, и самые тяжёлые мгновения катастроф.
// SHOT_BUILD=scene npm run shot -- --steps tools/steps/scene-perf.ts --query "?state=stone-4"
import { readFileSync } from 'node:fs'
import type { Page } from 'playwright-core'

export default async (page: Page) => {
  await page.waitForFunction('window.ready')
  const load = (name: string) => JSON.parse(readFileSync(`tests/fixtures/${name}.json`, 'utf8'))
  const out = await page.evaluate(async ([atom, dooms]) => {
    /* eslint-disable @typescript-eslint/no-explicit-any */
    const h = window.hill as any, g = window.game as any, { stage } = h, gl: WebGL2RenderingContext = stage.renderer.getContext(), px = new Uint8Array(4), lines: string[] = []
    stage.hold = true
    const run = (shadow = false, n = 24) => { const t = performance.now(); for (let i = 0; i < n; i++) stage.renderNow(shadow); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return (performance.now() - t) / n }
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    lines.push(`Видеокарта: ${info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '?'}, холст ${gl.drawingBufferWidth}×${gl.drawingBufferHeight}`)
    g.load(atom)
    await stage.advance(1, 0.1)
    const all = [h.root, h.world.land, h.world.far, h.front], only = (o: any) => { for (const x of all) x.visible = x === o; const t = run(); for (const x of all) x.visible = true; return t.toFixed(1) }
    run(true)
    const empty = only(null), hill = only(h.root), land = only(h.world.land), far = only(h.world.far), rest = run().toFixed(1), full = run(true).toFixed(1)
    lines.push(`Город атома: пусто ${empty}, холм ${hill}, долина ${land}, дали ${far}, всё в покое ${rest}, в движении с тенями ${full} мс`)
    for (const [name, file, t] of dooms as [string, any, number][]) {
      g.load(file.before)
      await stage.advance(0.5, 0.1)
      const at = g.core.apply(file.before, file.command).events.find((e: any) => e.type === 'doomStruck').t
      void g.send(file.command)
      await stage.advance(at + t, 1 / 20)
      const js = performance.now()
      for (let i = 0; i < 20; i++) stage.run(1 / 60, 1 / 60)
      lines.push(`${name}: кадр ${run(true).toFixed(1)} мс, расчёт движения ${((performance.now() - js) / 20 - 0).toFixed(1)} мс вместе с кадрами замера`)
      g.skip()
      await new Promise((ok) => setTimeout(ok, 20))
    }
    stage.hold = false
    return lines
  }, [load('state-atom-7'), [['Пожар', load('journal-doom-fire'), 2], ['Извержение', load('journal-doom-eruption'), 2], ['Потоп', load('journal-doom-flood'), 2.2], ['Нашествие', load('journal-doom-invasion'), 2.2], ['Разлом', load('journal-doom-quake'), 2]] as [string, unknown, number][]] as const)
  console.log(out.join('\n'))
}
