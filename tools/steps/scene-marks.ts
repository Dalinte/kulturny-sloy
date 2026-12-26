// Числа в полёте: журналы проигрываются шагами по 1/20 секунды, и каждый раз проверяется, не закрыла ли одна подпись другую.
// SHOT_BUILD=scene npm run shot -- --steps tools/steps/scene-marks.ts --query "?state=stone-4"        MARKS=finale,generation
import { readFileSync } from 'node:fs'
import type { Page } from 'playwright-core'

export default async (page: Page, shot: (name: string) => Promise<void>) => {
  await page.waitForFunction('window.ready')
  await page.addStyleTag({ content: '#ui{display:none!important}' })
  for (const name of (process.env.MARKS ?? 'finale,generation,doom-meteor,doom-invasion').split(',')) {
    const file = JSON.parse(readFileSync(`tests/fixtures/journal-${name}.json`, 'utf8'))
    const run = (stop: number) => page.evaluate(async ([before, command, until]) => {
      const g = window.game as typeof window.game & { load(s: unknown): void }, { stage } = window.hill as unknown as { stage: { hold: boolean; advance(s: number, step?: number): Promise<void> } }
      stage.hold = true
      g.load(before)
      await stage.advance(0.5, 0.1)
      const end = g.core.apply(before, command).duration + 1.2
      void g.send(command)
      let worst = { t: 0, part: 0, pair: '' }, bad = 0, steps = 0, most = 0
      for (let t = 0; t < Math.min(end, until); t += 0.05) {
        await stage.advance(0.05, 0.05)
        const list = [...document.querySelectorAll<HTMLElement>('.mark')].filter((e) => Number(e.style.opacity) > 0.5).map((e) => {
          // Меряем сами буквы: у рамки строки сверху и снизу есть воздух.
          const r = e.getBoundingClientRect(), air = r.height * 0.14
          return { text: e.textContent ?? '', x: r.x, y: r.y + air, w: r.width, h: r.height - air * 2 }
        })
        most = Math.max(most, list.length)
        steps++
        let part = 0, pair = ''
        list.forEach((a, i) => list.slice(i + 1).forEach((b) => {
          const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y), k = w > 0 && h > 0 ? (w * h) / Math.min(a.w * a.h, b.w * b.h) : 0
          if (k > part) { part = k; pair = `${a.text} и ${b.text}` }
        }))
        if (part > 0.1) bad++
        if (part > worst.part) worst = { t: Math.round(t * 100) / 100, part, pair }
      }
      if (until > 900) g.skip()
      return { worst, bad, steps, most }
    }, [file.before, file.command, stop] as const)
    const r = await run(999)
    console.log(`${r.bad ? '✗' : '✓'} ${name}: до ${r.most} чисел сразу, наложений ${r.bad} из ${r.steps} кадров${r.worst.part > 0.01 ? `, худшее ${Math.round(r.worst.part * 100)}% на ${r.worst.t} с: ${r.worst.pair}` : ''}`)
    const last = name === 'finale' ? 9.05 : r.worst.t || 1.5
    await run(last)
    await shot(`marks-${name}`)
    await page.evaluate(() => { window.game.skip(); (window.hill as unknown as { stage: { hold: boolean } }).stage.hold = false })
  }
}
