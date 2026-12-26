import type { Breakdown, LegendId, Part, Ruin } from '../../core/types.ts'
import { art, icon, pic, thumb } from '../art.ts'
import { h } from '../dom.ts'
import { building, buildingTip, era, legend, legendTip, partText, refName, ruinTip, terrain, terrainTip } from '../info.ts'
import { tip } from '../tip.ts'
import { keyed, type Ctx, type Thing } from './ctx.ts'

/** Расчёт здания строками: что прибавило силу, что проценты и сколько вышло. */
export function sums(b: Breakdown, c: Ctx, parts: readonly Part[] = b.parts) {
  const line = (name: string, value: string, cls = '') => h('div', { class: `sum ${cls}` }, h('span', null, name), h('b', { class: 'num' }, value))
  // Одинаковые источники складываем: «Стена ×2» это две стены, а два действия одной руины идут одной строкой.
  const merged = new Map<string, { name: string; verb: Part['verb']; n: number; from: Set<string> }>()
  for (const p of parts) {
    const name = refName(p.from, c.state.plots, c.state.finds), key = `${name}/${p.verb}`, row = merged.get(key) ?? { name, verb: p.verb, n: 0, from: new Set<string>() }
    row.n += p.n
    row.from.add(JSON.stringify(p.from))
    merged.set(key, row)
  }
  return h('div', { class: 'sums' },
    line('Сила с таблички', String(b.base)), b.grown > 0 && line('Рост', `+${b.grown}`),
    [...merged.values()].map((p) => line(p.from.size > 1 ? `${p.name} ×${p.from.size}` : p.name, partText(p), p.verb)),
    line('Приносит славы', `${b.power} × ${b.percent}%${b.times > 1 ? ` × ${b.times}` : ''} = ${b.glory}`, 'total'))
}

/** Керн: стеклянный столб, который показывает участок сверху донизу. */
export function createCore(): Thing {
  const soil = h('div', { class: 'core-soil' }), top = h('div', { class: 'core-top' }), marks = h('div', { class: 'core-marks' })
  const legends = h('div', { class: 'core-legends' })
  const layers = h('button', { class: 'core-open', 'aria-pressed': 'false' }, icon('layers'), h('span', null, 'Раздвинуть слои'))
  const el = h('section', { class: 'core', 'aria-label': 'Керн' },
    h('div', { class: 'core-tube' }, top, soil), pic('desk/core', 'core-glass'), marks, layers, legends)
  /** Участок остаётся в керне, пока мышь не покажет на другой: иначе до слоёв не дотянуться. */
  let plot = 0, run = '', read = -1, readTimer = 0, ctx: Ctx

  layers.addEventListener('click', () => ctx.game.openLayers(!ctx.game.layersOpen))
  tip(layers, () => ({ title: ctx.game.layersOpen ? 'Сложить слои' : 'Раздвинуть слои', text: 'Поднимает город и показывает руины каждой эпохи.', foot: 'Удерживай Shift' }))

  return {
    el,
    draw(c) {
      ctx = c
      const { game, state } = c
      if (run !== state.config.seed) { run = state.config.seed; plot = Math.max(0, state.plots.findIndex((p) => p.ruins.length || p.building)) }
      const aim = game.aim
      if (aim && 'plot' in aim) plot = aim.plot
      const p = state.plots[plot] ?? state.plots[0]!, aimed = !!aim && 'plot' in aim
      layers.setAttribute('aria-pressed', String(game.layersOpen))
      layers.lastElementChild!.textContent = game.layersOpen ? 'Сложить слои' : 'Раздвинуть слои'

      const forecast = game.forecast, command = game.command
      const ghost = command?.type === 'build' && command.plot === plot ? state.trays[command.tray]?.id : undefined
      const raises = ghost && p.building?.id === ghost && !p.building.star
      const row = game.city.find((b) => b.plot === plot)
      const parts = forecast && command && 'plot' in command && command.plot === plot ? forecast.parts : (row?.parts ?? [])

      // Сверху стоит здание или призрак того, что в руке.
      const shown = ghost ? building(ghost) : p.building ? building(p.building.id) : null
      keyed(top, JSON.stringify([plot, aimed || !!shown, ghost, p.building?.id, p.building?.star, p.terrain, game.refusal]), () => {
        const out: Node[] = []
        if (shown) {
          const t = thumb(shown.id, shown.occupation, false, ghost ? 'ghost' : '')
          const box = h('div', { class: `core-building${ghost && game.refusal ? ' refused' : ''}` }, t, (p.building?.star || raises) && icon('star', 'star'))
          tip(box, () => { const now = ctx.game.city.find((b) => b.plot === plot); return buildingTip(shown.id, { star: !!p.building?.star || !!raises, foot: now && !ghost ? `Сейчас приносит ${now.glory} славы за поколение.` : undefined }) })
          out.push(box)
        } else out.push(h('div', { class: 'core-empty' }, aimed ? 'Участок свободен' : 'Наведи на участок'))
        if (p.terrain) { const t = p.terrain, b = h('div', { class: 'core-terrain' }, icon(t), h('span', null, terrain(t).name)); tip(b, () => terrainTip(t)); out.push(b) }
        return out
      })

      // Слои снизу вверх. В одной эпохе у столбца может быть несколько руин.
      const eras = Array.from({ length: Math.max(0, state.epoch - 1) }, (_, i) => i + 1)
      interface Row { n: number; ruin: Ruin | null; layer: number }
      const rows = eras.flatMap((n): Row[] => {
        const own = p.ruins.map((ruin, layer) => ({ ruin, layer })).filter((x) => building(x.ruin.id).era === n)
        return own.length ? own.map((x) => ({ n, ...x })) : [{ n, ruin: null, layer: -1 }]
      })
      // Погребённые в текущей эпохе лежат под самым городом.
      rows.push(...p.ruins.map((ruin, layer) => ({ n: building(ruin.id).era as number, ruin, layer })).filter((x) => x.n >= state.epoch))
      const full = rows.filter((r) => r.ruin).length, size = Math.max(full, 1)
      const by = new Map<number, Part[]>()
      for (const q of parts) if (q.from.at === 'ruin' && q.from.plot === plot) by.set(q.from.layer, [...(by.get(q.from.layer) ?? []), q])
      soil.style.setProperty('--rows', String(size))
      soil.classList.toggle('tight', size > 5)
      soil.classList.toggle('empty', full === 0)
      const key = JSON.stringify([plot, rows.map((r) => [r.n, r.ruin?.uid, r.ruin?.star, by.get(r.layer)?.map(partText)])])
      keyed(soil, key, () => rows.map((r) => {
        const b = r.ruin && building(r.ruin.id), helps = by.has(r.layer)
        const band = h('div', { class: `core-band${r.ruin ? '' : ' bare'}${helps ? ' helps' : ''}`, 'data-era': r.n, 'data-layer': r.layer, style: { '--tex': `url("${art('strata/' + r.n)}")` } },
          b && thumb(b.id, b.occupation, true), r.ruin?.star && icon('star', 'star'))
        if (r.ruin) tip(band, () => ruinTip(r.ruin!, helps ? `Помогает зданию сверху: ${by.get(r.layer)!.map(partText).join(', ')}.` : undefined), 60)
        else tip(band, () => ({ title: era(r.n as 1).name, text: 'Руин этой эпохи здесь нет.' }))
        return band
      }).reverse())

      // Вклад руин висит бирками на латунном стержне напротив слоя.
      keyed(marks, JSON.stringify([key, parts]), () => {
        const total = rows.reduce((a, r) => a + (r.ruin ? 1 : 0.28), 0)
        let below = 0
        return rows.flatMap((r) => {
          const h0 = r.ruin ? 1 : 0.28, mid = below + h0 / 2
          below += h0
          const own = by.get(r.layer)
          return own ? [h('div', { class: 'core-mark num', style: { '--at': (mid / total).toFixed(4) } }, own.map((q) => h('span', { class: q.verb }, partText(q))))] : []
        })
      })
      marks.style.setProperty('--rows', String(size))

      // Легенды места: собранные золотом, почти собранные силуэтом.
      const formed = new Set<LegendId>(state.legends[plot] ?? []), change = new Map((forecast?.legends ?? []).filter((x) => x.plot === plot).map((x) => [x.id, x.formed]))
      const list = [
        ...[...formed].map((id) => ({ id, note: change.get(id) === false ? 'распадётся' : 'собрана', cls: change.get(id) === false ? 'breaks' : 'formed' })),
        ...[...change].filter(([id, ok]) => ok && !formed.has(id)).map(([id]) => ({ id, note: 'сложится', cls: 'forms' })),
        ...game.hints.filter((x) => !formed.has(x.id) && !change.has(x.id)).map((x) => ({ id: x.id, note: `${x.have} из ${x.need}`, cls: 'hint-only' })),
      ].slice(0, 4)
      legends.classList.toggle('on', list.length > 0)
      if (list.length) keyed(legends, JSON.stringify(list), () => list.map((x) => {
        const row = h('div', { class: `core-legend ${x.cls}`, tabindex: '0' }, pic(`seals/${x.id}`), h('span', { class: 'core-legend-name' }, legend(x.id).name), h('span', { class: 'core-legend-note' }, x.note))
        tip(row, () => legendTip(x.id))
        return row
      }))
      // Игрок задержался на участке с руинами: значит, керн он увидел.
      const reading = aimed && p.ruins.length && !game.playing ? plot : -1
      if (reading !== read) { read = reading; clearTimeout(readTimer); if (reading >= 0) readTimer = window.setTimeout(() => game.did('coreRead'), 900) }
    },
  }
}
