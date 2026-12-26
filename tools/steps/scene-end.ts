// Итог забега: холм стоит раздвинутый, прошлые города зажигаются, при поражении туман. SHOT_BUILD=scene npm run shot -- --steps tools/steps/scene-end.ts --query "?state=stone-4"
//   UI=1 доиграть финал настоящей игрой и снять экран итога с холмом в нише
import { readFileSync } from 'node:fs'
import type { Page } from 'playwright-core'

export default async (page: Page, shot: (name: string) => Promise<void>) => {
  await page.waitForFunction('window.ready')
  if (process.env.UI) {
    const file = JSON.parse(readFileSync('tests/fixtures/journal-finale.json', 'utf8'))
    await page.evaluate(async ([before, command]) => { const g = window.game as typeof window.game & { load(s: unknown): void }; g.load(before); const p = g.send(command as never); await new Promise((ok) => setTimeout(ok, 60)); g.skip(); await p }, [file.before, file.command] as const)
    for (const t of [2500, 5000]) { await page.waitForTimeout(t); await shot(`end-ui-${t}`) }
    return
  }
  await page.addStyleTag({ content: '#ui{display:none!important}' })
  const advance = (s: number) => page.evaluate((d) => { const { stage } = window.hill as unknown as { stage: { hold: boolean; advance(s: number, step?: number): Promise<void> } }; stage.hold = true; return stage.advance(d, 1 / 25) }, s)
  for (const [state, times] of [['won', [5]], ['lost', [5]]] as const) {
    await page.evaluate((n) => window.openState(n), state)
    let now = 0
    for (const t of times) { await advance(t - now); now = t; await shot(`end-${state}-${t}`) }
  }
}
