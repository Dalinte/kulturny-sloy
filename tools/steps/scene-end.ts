// Итог забега: холм стоит раздвинутый, прошлые города зажигаются, при поражении туман. SHOT_BUILD=scene npm run shot -- --steps tools/steps/scene-end.ts --query "?state=stone-4"
import type { Page } from 'playwright-core'

export default async (page: Page, shot: (name: string) => Promise<void>) => {
  if (!process.env.UI) await page.addStyleTag({ content: '#ui{display:none!important}' })
  const advance = (s: number) => page.evaluate((d) => { const { stage } = window.hill as unknown as { stage: { hold: boolean; advance(s: number, step?: number): Promise<void> } }; stage.hold = true; return stage.advance(d, 1 / 25) }, s)
  for (const [state, times] of [['won', [1.2, 5]], ['lost', [5]]] as const) {
    await page.evaluate((n) => window.openState(n), state)
    let now = 0
    for (const t of times) { await advance(t - now); now = t; await shot(`end-${state}-${t}`) }
  }
}
