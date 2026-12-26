// Кадры журнала в точные моменты. Время сцены идёт по команде, поэтому снимок не опаздывает и не ждёт настоящих секунд.
//   JOURNAL='doom-fire:0.6,1.6,2.8,4.2;finale:3,9' SHOT_BUILD=scene npm run shot -- --steps tools/steps/journal.ts --query "?state=stone-4"
//   '@shop+leaveShop:0.4,1.2' берёт записанное состояние state-shop и выполняет команду без параметров
//   '#knoll-fire:1,2' новый забег на этом холме, полный город первой эпохи и сразу эта катастрофа
//   Секунды катастрофы считаются от удара (doomStruck), у остальных журналов от начала.
//   FULL=1   застроить пустые участки, чтобы катастрофе было что рушить
//   UI=1     оставить интерфейс, иначе он спрятан
//   SHEET=1  собрать кадры в один лист .shots/sheet-<имя>.png
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import type { Page } from 'playwright-core'
import { BUILDINGS } from '../../src/content/index.ts'
import { core } from '../../src/core/index.ts'
import type { Command, DoomId, GameState } from '../../src/core/types.ts'

interface Stand { stage: { hold: boolean; advance(s: number, step?: number): Promise<void> } }
type Open<T> = { -readonly [K in keyof T]: T[K] }

const SHEET = `import sys
from PIL import Image
out, cols, files = sys.argv[1], 3, sys.argv[2:]
W, H = 800, 450
rows = (len(files) + cols - 1) // cols
sheet = Image.new('RGB', (cols * W + (cols - 1) * 6, rows * H + (rows - 1) * 6), '#111')
for i, f in enumerate(files): sheet.paste(Image.open(f).convert('RGB').resize((W, H), Image.LANCZOS), ((i % cols) * (W + 6), (i // cols) * (H + 6)))
sheet.save(out)`

export default async (page: Page, shot: (name: string) => Promise<void>) => {
  if (!process.env.UI) await page.addStyleTag({ content: '#ui{display:none!important}' })
  await page.waitForFunction('window.ready')
  const advance = (s: number) => page.evaluate((d) => (window.hill as unknown as Stand).stage.advance(d, 1 / 30), s)
  for (const one of (process.env.JOURNAL ?? 'build:0.3,0.8').split(';')) {
    const [name, times] = one.split(':') as [string, string], read = (file: string) => JSON.parse(readFileSync(`tests/fixtures/${file}.json`, 'utf8')), [kept, type] = name.slice(1).split('+')
    const fresh = () => { const [hill, doom] = name.slice(1).split('-') as [string, DoomId], s = structuredClone(core.createRun({ seed: 'кадр', hill, step: 0, traditions: ['priests', 'smiths'], features: ['shop', 'omens'], dooms: ['fire', 'eruption'], finds: [], exhibits: [] }).state) as Open<GameState>; s.generation = core.rule(s, 'generations'); s.glory = s.goal; s.doom = { id: doom, plot: 4, crack: 1 }; return s }
    const file = (name.startsWith('#') ? { before: fresh(), command: { type: 'endGeneration' } } : name.startsWith('@') ? { before: read(`state-${kept}`), command: type === 'chooseOmen' ? { type, index: 0 } : { type } } : read(`journal-${name}`)) as { before: Open<GameState>; command: Command }, before = file.before
    if (process.env.FULL || name.startsWith('#')) {
      const pool = BUILDINGS.filter((b) => b.era === before.epoch).map((b) => b.id)
      let i = 0
      before.plots = before.plots.map((p, k) => (p.building || k % 7 === 5 ? p : { ...p, building: { uid: before.nextUid++, id: pool[i++ % pool.length]!, star: k % 2 === 0, grown: 0, fortified: false, capsule: false, station: false, cursed: false } }))
    }
    const struck = await page.evaluate(async ([state, command, doom]) => {
      const g = window.game as typeof window.game & { load(s: unknown): void }, { stage } = window.hill as unknown as Stand
      stage.hold = true
      g.load(state)
      await stage.advance(1, 1 / 20)
      const at = g.core.apply(state, command).events.find((e) => e.type === 'doomStruck')?.t ?? 0
      void g.send(command)
      if (at && doom) await stage.advance(at, 1 / 20)
      return at
    }, [before, file.command, /^(doom|#)/.test(name)] as const)
    let now = 0
    const files: string[] = []
    for (const t of times.split(',').map(Number)) {
      await advance(Math.max(0.02, t - now))
      now = t
      await shot(`j-${name.replace('#', '')}-${t}`)
      files.push(`.shots/j-${name.replace('#', '')}-${t}.png`)
    }
    if (process.env.SHEET) { execFileSync('python3', ['-c', SHEET, `.shots/sheet-${name.replace('#', '')}.png`, ...files]); console.log(`.shots/sheet-${name}.png, удар на ${struck} с`) }
    await page.evaluate(async () => { const { stage } = window.hill as unknown as Stand; window.game.skip(); stage.hold = false; for (let i = 0; i < 200 && window.game.playing; i++) await new Promise((ok) => setTimeout(ok, 20)) })
  }
}
