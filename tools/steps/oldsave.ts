// Старое сохранение в новой сборке. SAVE=файл записывает забеги посреди эпохи, на выборе находки, на развилке и в лавке,
// LOAD=файл открывает их другой сборкой: «Продолжить», проверка состояния, музея и билетов, потом игра до следующей эпохи.
import { readFileSync, writeFileSync } from 'node:fs'
import type { Page } from 'playwright-core'

type Dump = Record<string, Record<string, string>>
const spots = async (): Promise<Dump> => {
  const g = window.game as typeof window.game & { load(s: unknown): void }, wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms)), out: Dump = {}
  const keep = (name: string) => { out[name] ??= Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)!])) }
  g.start({ hill: 'ore', step: 0, traditions: ['priests', 'merchants'], seed: 'старое сохранение' })
  const go = async (c: Parameters<typeof g.send>[0]) => { if (g.core.check(g.state!, c)) return false; const p = g.send(c); await wait(12); g.skip(); await p; return true }
  for (let i = 0; i < 400 && Object.keys(out).length < 4; i++) {
    for (let k = 0; k < 200 && g.playing; k++) { g.skip(); await wait(10) }
    document.querySelector<HTMLButtonElement>('.omen-go')?.click()
    const s = g.state!
    if (s.goal > 1 && s.phase === 'build') { g.load({ ...s, goal: 1 }); continue }
    if (s.choice) { keep('выбор находки'); await go({ type: 'takeFind', index: 0 }); continue }
    if (s.phase === 'omen') { keep('развилка'); await go({ type: 'chooseOmen', index: 0 }); continue }
    if (s.phase === 'shop') { keep('лавка'); await go({ type: 'leaveShop' }); continue }
    if (s.epoch === 2 && s.generation === 5 && s.built) keep('середина эпохи')
    const dig = s.plots.findIndex((p) => !p.building && p.ruins.length)
    if (s.epoch === 2 && s.generation > 5 && dig >= 0 && (await go({ type: 'dig', plot: dig }))) continue
    const plot = s.plots.findIndex((p) => !p.building)
    if (!s.built && (await go({ type: 'build', tray: 0, plot }))) continue
    await go({ type: 'endGeneration' })
  }
  return out
}
const brief = `(() => { const s = window.game.state, p = window.game.profile; return s ? [s.phase, 'эпоха ' + s.epoch, 'поколение ' + s.generation, 'слава ' + s.glory, 'монет ' + s.coins, 'домов ' + s.plots.filter((x) => x.building).length, s.choice ? 'выбор из ' + s.choice.options.length : 'без выбора', 'билетов ' + p.tickets, 'экспонатов ' + p.exhibits.length].join(', ') : 'забега нет, билетов ' + p.tickets + ', экспонатов ' + p.exhibits.length })()`

export default async (page: Page, shot: (name: string) => Promise<void>) => {
  await page.waitForFunction('window.ready === true')
  if (process.env.SAVE) {
    const dump = await page.evaluate(spots)
    for (const [name, store] of Object.entries(dump)) {
      const s = JSON.parse(store['sloy.run']!), p = JSON.parse(store['sloy.profile']!)
      console.log(`записано «${name}»: версия ${s.v}, ${s.data.phase}, эпоха ${s.data.epoch}, поколение ${s.data.generation}, билетов ${p.data.tickets}, экспонатов ${p.data.exhibits.length}`)
    }
    writeFileSync(process.env.SAVE, JSON.stringify(dump))
    return
  }
  let k = 0
  for (const [name, store] of Object.entries(JSON.parse(readFileSync(process.env.LOAD!, 'utf8')) as Dump)) {
    await page.evaluate((store) => { localStorage.clear(); for (const [a, b] of Object.entries(store)) localStorage.setItem(a, b) }, store)
    await page.goto(page.url().split('?')[0]!); await page.waitForFunction('window.ready === true')
    await page.getByRole('button', { name: /Продолжить/ }).first().click({ timeout: 5000 })
    await page.waitForTimeout(1400)
    const before = await page.evaluate(brief)
    await shot(`old-${++k}`)
    const after = await page.evaluate(async () => {
      const g = window.game, wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms)), from = g.state!.epoch
      const go = async (c: Parameters<typeof g.send>[0]) => { if (g.core.check(g.state!, c)) return false; const p = g.send(c); await wait(12); g.skip(); await p; return true }
      for (let i = 0; i < 60 && g.state && g.state.epoch === from && g.state.phase !== 'lost'; i++) {
        document.querySelector<HTMLButtonElement>('.omen-go')?.click()
        const s = g.state
        if (s.choice) { await go({ type: 'takeFind', index: 0 }); continue }
        if (s.phase === 'omen') { await go({ type: 'chooseOmen', index: 0 }); continue }
        if (s.phase === 'shop') { await go({ type: 'leaveShop' }); continue }
        if (!s.built && (await go({ type: 'build', tray: 0, plot: s.plots.findIndex((p) => !p.building) }))) continue
        await go({ type: 'endGeneration' })
      }
      const bad = JSON.stringify(g.state).match(/null,"heritage"|NaN/)
      return `${g.state!.phase}, эпоха ${g.state!.epoch}, итогов ${g.state!.history.length}, вклад руин ${g.state!.history.map((r) => r.heritage).join('/')}${bad ? ', ЕСТЬ ПУСТЫЕ ЧИСЛА' : ''}`
    })
    console.log(`«${name}»: ${before}\n   дальше: ${after}`)
  }
}
