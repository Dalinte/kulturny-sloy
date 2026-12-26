// Проверка: после показа, целиком или с пропуском в любой момент, холм точно такой же, как построенный заново из состояния.
// SHOT_BUILD=scene npm run shot -- --steps tools/steps/scene-skip.ts --query "?state=stone-4"      ONLY=doom-fire,finale проверить только их
import { readdirSync, readFileSync } from 'node:fs'
import type { Page } from 'playwright-core'

export default async (page: Page) => {
  await page.waitForFunction('window.ready')
  const names = readdirSync('tests/fixtures').filter((f) => f.startsWith('journal-')).map((f) => f.slice(8, -5)).filter((n) => !process.env.ONLY || process.env.ONLY.split(',').includes(n))
  let bad = 0
  for (const name of names) {
    const file = JSON.parse(readFileSync(`tests/fixtures/journal-${name}.json`, 'utf8'))
    const out = await page.evaluate(async ([before, command]) => {
      /* eslint-disable @typescript-eslint/no-explicit-any */
      const g = window.game as any, h = window.hill as any, { stage } = h, r = (n: number) => Math.round(n * 1000) / 1000 || 0, v = (o: any) => [r(o.x), r(o.y), r(o.z)].join(' ')
      const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms))
      const print = () => {
        const list: string[] = []
        for (const p of [...h.pieces.values()].sort((a: any, b: any) => a.uid - b.uid)) list.push(`${p.uid} ${p.id} уч.${p.plot} ${p.ruin ? 'руина' : 'дом'} [${v(p.group.position)}] поворот [${v(p.group.rotation)}] масштаб ${r(p.group.scale.x)} модель [${v(p.model.position)}|${v(p.model.rotation)}|${v(p.model.scale)}] ${p.group.visible && p.model.visible ? '' : 'скрыт'} ${p.star ? 'звезда' : ''} ${[...p.extras.keys()].sort().join('+')} ${p.cursed ? 'проклят' : ''} окраска:${p.model.userData.coat ? 'своя' : 'общая'} этаж ${[...h.floors].find(([, f]: any) => f.things === p.group.parent)?.[0] ?? 'НЕТ'}`)
        for (const [era, f] of h.floors) list.push(`этаж ${era} ${r(f.group.position.y)}`)
        list.push(`слоёв ${h.depth}, раздвижение ${h.open}, корень ${v(h.root.position)}, рисование ${stage.draw ? 'СВОЁ' : 'обычное'}, лишнее ${h.dooms.bag.children.length + h.dooms.air.children.length}, огни ${h.signs.state.startsWith('удар') && h.lamp.intensity > 0.3 && h.lamp.intensity < 1.9 ? 'дрожит отсвет метки' : h.lamp.intensity}, долина ${r(h.world.land.position.y)}, горизонт ${/won|lost/.test(g.state.phase) ? 'качается вместе с камерой' : r(h.world.far.position.y)}`)
        list.push(`знаки: ${h.signs.state}`)
        list.push('предметы ' + h.props.children.map((c: any) => `${c.name}@${v(c.position)}`).sort().join('; '))
        return list
      }
      const report: string[] = [], events = g.core.apply(before, command), struck = events.events.find((e: any) => e.type === 'doomStruck')?.t ?? 0, end = events.duration
      stage.hold = true
      for (const at of [0.05, struck + 1.1, struck + 2.7, end - 0.5, Infinity]) {
        if (at !== Infinity && at > end) continue
        g.load(structuredClone(before))
        void g.send(command)
        if (at === Infinity) { for (let i = 0; i < 40 && g.playing; i++) { await stage.advance(i ? 0.5 : end + 1.5, 1 / 20); await wait(5) } }
        else { await stage.advance(Math.max(0.05, at), 1 / 20); g.skip(); await wait(5) }
        // Слои и камера доезжают, остатки движений не должны ничего сдвинуть.
        await stage.advance(2.2, 1 / 20)
        const shown = print()
        h.reset(g.state)
        h.update(g)
        await stage.advance(2.2, 1 / 20)
        const fresh = print(), diff = shown.flatMap((line: string, i: number) => (line === fresh[i] ? [] : [`    было:  ${line}\n    нужно: ${fresh[i]}`]))
        if (g.playing) diff.push('    показ не закончился')
        if (diff.length || shown.length !== fresh.length) report.push(`  ${at === Infinity ? 'целиком' : `пропуск на ${r(at)} с`}: расхождений ${diff.length}\n${diff.slice(0, 3).join('\n')}`)
      }
      stage.hold = false
      return report
    }, [file.before, file.command] as const)
    if (out.length) bad++
    console.log(`${out.length ? '✗' : '✓'} ${name}${out.length ? '\n' + out.join('\n') : ''}`)
  }
  if (bad) throw new Error(`Холм разошёлся с состоянием в ${bad} журналах`)
}
