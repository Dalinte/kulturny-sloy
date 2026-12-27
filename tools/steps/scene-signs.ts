// Знаки катастрофы на холме: место удара метеорита и линия трещины видны всю эпоху и разгораются к её концу.
// SHOT_BUILD=scene npm run quick -- --steps tools/steps/scene-signs.ts --query "?state=stone-4"
//   PICK=meteor-2,meteor-8@21,quake-8-open снять только названное: катастрофа, поколение и участок удара. open раздвигает слои, ghost берёт здание в руку
//   UI=1 оставить интерфейс
//   CHECK=1 вместо снимков проверить: отмена, перезагрузка, конец эпохи, «меньше движения»
import { readFileSync } from 'node:fs'
import type { Page } from 'playwright-core'
import type { GameState } from '../../src/core/types.ts'

interface Stand { stage: { hold: boolean; advance(s: number, step?: number): Promise<void>; renderNow(): void; renderer: { getContext(): WebGL2RenderingContext } }; signs: { state: string } }
type Open<T> = { -readonly [K in keyof T]: T[K] }

/** Состояние за одно действие до катастрофы, отмотанное на нужное поколение. */
function town(doom: 'meteor' | 'quake', generation: number, plot?: number): GameState {
  const s = JSON.parse(readFileSync(`tests/fixtures/journal-doom-${doom}.json`, 'utf8')).before as Open<GameState>
  s.generation = generation
  if (plot !== undefined && doom === 'meteor') s.doom = { ...s.doom, plot }
  return s
}

export default async (page: Page, shot: (name: string) => Promise<void>) => {
  await page.waitForFunction('window.ready')
  if (process.env.CHECK) { await check(page); return }
  // Уроки закрывают холм: для снимков они выключены.
  await page.evaluate(() => localStorage.setItem('sloy.settings', JSON.stringify({ hints: false })))
  await page.reload(); await page.waitForFunction('window.ready')
  if (!process.env.UI) await page.addStyleTag({ content: '#ui{display:none!important}' })
  const load = (s: GameState, seconds = 1.3) => page.evaluate(async ([state, t]) => {
    const { stage } = window.hill as unknown as Stand
    stage.hold = true
    window.game.openLayers(false)
    ;(window.game as typeof window.game & { load(s: unknown): void }).load(state)
    await stage.advance(t, 1 / 20)
    return (window.hill as unknown as Stand).signs.state
  }, [s, seconds] as const)
  for (const one of (process.env.PICK ?? 'meteor-2,meteor-8,meteor-8@21,quake-2,quake-8,quake-8-open,meteor-7-ghost').split(',')) {
    const [what, at] = one.split('@') as [string, string?], [doom, generation, extra] = what.split('-') as ['meteor' | 'quake', string, string?], state = town(doom, Number(generation), at === undefined ? undefined : Number(at)) as Open<GameState>
    if (extra === 'ghost') { state.built = false; state.trays = [{ id: 'university', gift: null }]; state.plots = state.plots.map((p, i) => (i === state.doom.plot ? { ...p, building: null } : p)) }
    console.log(one + ':', await load(state))
    if (extra === 'open') await page.evaluate(async () => { window.game.openLayers(true); await (window.hill as unknown as Stand).stage.advance(1.6, 1 / 20) })
    if (extra === 'ghost') await page.evaluate(async (at) => {
      window.game.take({ kind: 'tray', tray: 0 })
      window.game.point({ plot: at })
      await (window.hill as unknown as Stand).stage.advance(0.4, 1 / 20)
    }, state.doom.plot ?? state.doom.crack ?? 0)
    await shot(`signs-${one}`)
    if (extra === 'ghost') await page.evaluate(() => { window.game.take(null); window.game.point(null) })
  }
  await page.evaluate(() => { (window.hill as unknown as Stand).stage.hold = false; localStorage.removeItem('sloy.settings') })
}

/** Знаки переживают отмену и перезагрузку, исчезают вместе с катастрофой и замирают в спокойном режиме. */
async function check(page: Page) {
  let bad = 0
  const say = (ok: boolean, text: string) => { if (!ok) bad++; console.log(`${ok ? '✓' : '✗'} ${text}`) }
  const signs = () => page.evaluate(() => (window.hill as unknown as Stand).signs.state)
  const run = (s: GameState, act: 'load' | 'build' | 'end') => page.evaluate(async ([state, what]) => {
    const g = window.game as typeof window.game & { load(s: unknown): void }, { stage, signs: sign } = window.hill as unknown as Stand, out: string[] = []
    stage.hold = false
    g.load(state)
    out.push(sign.state)
    if (what === 'build') {
      let command = null as null | Parameters<typeof g.send>[0]
      state.trays.forEach((_, tray) => state.plots.forEach((_, plot) => { const c = { type: 'build' as const, tray, plot }; if (!command && !g.core.check(g.state!, c)) command = c }))
      if (!command) return ['нечего построить']
      const p = g.send(command); await new Promise((ok) => setTimeout(ok, 30)); g.skip(); await p
      out.push(sign.state)
      g.undo()
      out.push(sign.state)
    }
    if (what === 'end') { const p = g.send({ type: 'endGeneration' }); await new Promise((ok) => setTimeout(ok, 30)); g.skip(); await p; await new Promise((ok) => setTimeout(ok, 60)); out.push(sign.state, g.state!.phase) }
    return out
  }, [s, act] as const)
  /** Меняется ли картинка сама по себе: два кадра с разницей в 0,7 секунды, сравниваем прямоугольник вокруг участка. */
  const trembles = (s: GameState, at: number) => page.evaluate(async ([state, plot]) => {
    const { stage } = window.hill as unknown as Stand, gl = stage.renderer.getContext()
    ;(window.game as typeof window.game & { load(s: unknown): void }).load(state)
    stage.hold = true
    await stage.advance(1.2, 1 / 20)
    const box = window.hill.place({ at: 'plot', plot })!, w = Math.round(box.w!), h = Math.round(box.h!)
    const grab = () => { stage.renderNow(); const px = new Uint8Array(w * h * 4); gl.readPixels(Math.round(box.x), gl.drawingBufferHeight - Math.round(box.y) - h, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); return px }
    const a = grab()
    await stage.advance(0.7, 1 / 20)
    const b = grab()
    let moved = 0
    for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i]! - b[i]!) + Math.abs(a[i + 1]! - b[i + 1]!) + Math.abs(a[i + 2]! - b[i + 2]!) > 6) moved++
    stage.hold = false
    return moved
  }, [s, at] as const)
  for (const doom of ['meteor', 'quake'] as const) {
    const [start] = await run(town(doom, 2), 'load'), name = doom === 'meteor' ? 'удар' : 'трещина'
    say(start!.startsWith(name) && start!.includes('жар 0,'), `${doom}: во втором поколении знак стоит спокойный (${start})`)
    const [near] = await run(town(doom, 7), 'load'), [last] = await run(town(doom, 8), 'load')
    say(near!.includes('жар 0.55') && last!.includes('жар 1,'), `${doom}: в последних двух разгорается (${near!.split(', ').find((x) => x.startsWith('жар'))} и ${last!.split(', ').find((x) => x.startsWith('жар'))})`)
    const three = { ...town(doom, 3), built: false }, steps = await run(three.trays.length ? three : { ...three, trays: [{ id: doom === 'meteor' ? 'factory' : 'temple', gift: null }] }, 'build')
    say(steps.length === 3 && steps.every((x) => x === steps[0]), `${doom}: переживает постройку и отмену (${steps.length === 3 ? 'не изменился' : steps.join(' | ')})`)
    const end = await run(town(doom, 8), 'end')
    say(end[1]!.startsWith('нет, тень 0%'), `${doom}: исчезает вместе с катастрофой (${end[1]}, фаза ${end[2]})`)
    await page.evaluate((s) => { localStorage.setItem('sloy.run', JSON.stringify({ v: 1, data: s })) }, town(doom, 7))
    await page.goto(page.url().replace(/\?.*$/, '')); await page.waitForFunction('window.ready')
    const back = await page.evaluate(() => { window.game.resume(); return (window.hill as unknown as Stand).signs.state })
    say(back.startsWith(name), `${doom}: возвращается после перезагрузки (${back})`)
  }
  const at = town('meteor', 8).doom.plot!, lively = await trembles(town('meteor', 8), at)
  await page.evaluate(() => localStorage.setItem('sloy.settings', JSON.stringify({ calm: true })))
  await page.reload(); await page.waitForFunction('window.ready')
  const still = await trembles(town('meteor', 8), at), crack = await trembles(town('quake', 8), 8)
  say(lively > 0 && still === 0 && crack === 0, `«меньше движения»: в обычном режиме меняется ${lively} точек, в спокойном метеорит ${still}, трещина ${crack}`)
  await page.evaluate(() => { localStorage.removeItem('sloy.settings'); localStorage.removeItem('sloy.run') })
  await signs()
  if (bad) throw new Error(`Знаки не прошли ${bad} проверок`)
}
