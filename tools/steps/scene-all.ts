// Несколько сценариев сцены за один запуск: очередь тяжёлых задач общая на весь мини-ПК, поэтому снимаем пачкой.
// PLAN='journal|JOURNAL=doom-fire:1,2|FULL=1;scene|PICK=open,won|UI=1;scene-skip' SHOT_BUILD=scene npm run shot -- --steps tools/steps/scene-all.ts --query "?state=stone-4"
import type { Page } from 'playwright-core'

export default async (page: Page, shot: (name: string) => Promise<void>) => {
  for (const one of (process.env.PLAN ?? 'scene').split(/;(?=scene|journal|run)/)) {
    const [step, ...vars] = one.split('|') as [string, ...string[]], keys = vars.map((v) => v.slice(0, v.indexOf('=')))
    for (const v of vars) process.env[v.slice(0, v.indexOf('='))] = v.slice(v.indexOf('=') + 1)
    const t = Date.now()
    try { await ((await import(`./${step}.ts`)) as { default: (p: Page, s: typeof shot) => Promise<void> }).default(page, shot) } catch (e) { console.log(`✗ ${step}: ${String(e).slice(0, 700)}`) }
    console.log(`${step} ${vars.join(' ')}: ${((Date.now() - t) / 1000).toFixed(0)} с`)
    for (const k of keys) delete process.env[k]
    // Интерфейс прячут стилем: следующий сценарий начинает с чистой страницы.
    await page.reload(); await page.waitForFunction('window.ready')
  }
}
