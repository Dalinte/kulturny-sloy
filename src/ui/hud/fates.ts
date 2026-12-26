import type { Fate } from '../../core/types.ts'
import { icon } from '../art.ts'
import { h } from '../dom.ts'
import { FATE } from '../info.ts'
import type { Ctx, Thing } from './ctx.ts'

/** В первой эпохе первого забега игрок ещё не знает ни о руинах, ни о звёздах. */
export const fateKnown = ({ state }: Ctx) => state.phase === 'build' && !(state.config.script && state.epoch === 1)

/**
 * Знаки над домами: что сделает с каждым катастрофа, если придёт этим вечером.
 * Все сразу видны, пока в руке укрепление или капсула и пока мышь стоит на карточке катастрофы.
 * В последнем поколении знак сам горит над теми, кто погибнет.
 */
export function createFates(): Thing & { watch(on: boolean): void } {
  const el = h('div', { class: 'fate-marks', 'aria-hidden': 'true' }), marks = new Map<number, HTMLElement>()
  let ctx: Ctx | undefined, frame = 0, watched = false
  function follow() {
    frame = marks.size ? requestAnimationFrame(follow) : 0
    const size = innerHeight * 0.05, placed: { x: number; y: number }[] = [], line = document.querySelector('.hand.on .hand-text')?.getBoundingClientRect()
    // Ближние дома выше дальних на экране не стоят, поэтому начинаем с них. Дальний знак уступает место и сдвигается вбок.
    for (const [plot, mark] of [...marks].sort((a, b) => b[0] - a[0])) {
      const p = ctx!.hill.place({ at: 'building', plot })
      mark.style.visibility = p ? '' : 'hidden'
      if (!p) continue
      // Высокий дом достаёт до строки с заданием инструмента: знак опускается под неё.
      const x = p.x + (p.w ?? 0) / 2, under = line && x > line.left - size / 2 && x < line.right + size / 2 ? line.bottom : 0, y = Math.max(p.y, under + innerHeight * 0.06)
      const spot = [0, -0.55, 0.55, -1.05, 1.05].map((k) => ({ x: x + k * size, y })).find((a) => placed.every((b) => Math.abs(a.x - b.x) >= size || Math.abs(a.y - b.y) >= size)) ?? { x, y }
      placed.push(spot)
      mark.style.transform = `translate(${Math.round(spot.x)}px, ${Math.round(spot.y)}px) translate(-50%, -100%)`
    }
  }
  function draw(c: Ctx) {
    ctx = c
    const { game, view } = c, tool = game.hand?.kind === 'tool' ? game.hand.tool : null
    const all = watched || tool === 'fortify' || tool === 'capsule', last = view.generation >= view.generations
    const fates = !game.playing && fateKnown(c) && (all || last) ? game.fates : null, want = new Map<number, Fate>()
    // Над участком под мышью стоит табличка прогноза, она говорит то же самое словами.
    const aimed = game.command && game.aim && 'plot' in game.aim ? game.aim.plot : -1
    if (fates) for (const [plot, fate] of Object.entries(fates.after)) if ((all || fate === 'lost') && Number(plot) !== aimed) want.set(Number(plot), fate)
    for (const [plot, mark] of marks) if (want.get(plot) !== mark.dataset.fate) { mark.remove(); marks.delete(plot) }
    for (const [plot, fate] of want) if (!marks.has(plot)) { const mark = h('div', { class: `fate-mark ${fate}`, 'data-fate': fate, 'data-plot': plot }, h('span', null, icon(FATE[fate].icon))); marks.set(plot, mark); el.append(mark) }
    if (marks.size && !frame) follow()
  }
  return { el, draw, watch(on) { if (watched === on) return; watched = on; if (ctx?.game.state) draw(ctx) } }
}
