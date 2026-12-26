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
  // Длинный расчёт ложится в две колонки, иначе карточка выше экрана.
  return h('div', { class: `sums${merged.size > 11 ? ' two' : ''}` },
    line('Сила с таблички', String(b.base)), b.grown > 0 && line('Рост', `+${b.grown}`),
    [...merged.values()].map((p) => line(p.from.size > 1 ? `${p.name} ×${p.from.size}` : p.name, partText(p), p.verb)),
    line('Приносит славы', `${b.power} × ${b.percent}%${b.times > 1 ? ` × ${b.times}` : ''} = ${b.glory}`, 'total'))
}

/** Высота земли в трубе керна, в rem: на ней висят бирки. */
const MARKS_TALL = 19.1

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
    /** Сложилась легенда, а мышь не на холме: керн сам показывает этот столбец. */
    event(e, c) { if (e.type === 'legendFormed' && !c.game.aim) plot = e.plot },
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
          const t = thumb(shown.id, false, ghost ? 'ghost' : '')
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
          b && thumb(b.id, true), r.ruin?.star && icon('star', 'star'))
        if (r.ruin) tip(band, () => ruinTip(r.ruin!, helps ? `Помогает зданию сверху: ${by.get(r.layer)!.map(partText).join(', ')}.` : undefined), 60)
        else tip(band, () => ({ title: era(r.n as 1).name, text: 'Руин этой эпохи здесь нет.' }))
        return band
      }).reverse())

      // Вклад руин: одна бирка на эпоху с общей суммой. Подробности показывает сама руина по наведению.
      keyed(marks, JSON.stringify([key, parts]), () => {
        interface Sum { n: number; from: number; to: number; sum: Map<Part['verb'], number> }
        const total = rows.reduce((a, r) => a + (r.ruin ? 1 : 0.28), 0), groups: Sum[] = []
        let below = 0
        for (const r of rows) {
          if (groups.at(-1)?.n !== r.n) groups.push({ n: r.n, from: below, to: below, sum: new Map() })
          const g = groups.at(-1)!
          g.to = below += r.ruin ? 1 : 0.28
          for (const q of by.get(r.layer) ?? []) g.sum.set(q.verb, (g.sum.get(q.verb) ?? 0) + q.n)
        }
        // Сила и проценты стоят в одной строке, повторы во второй. Бирки не ложатся друг на друга: снизу вверх раздвигаем, сверху вниз возвращаем в трубу.
        const list = groups.filter((g) => g.sum.size).map((g) => {
          const line = (verbs: Part['verb'][]) => verbs.filter((v) => g.sum.get(v)).map((v) => h('span', { class: v }, partText({ verb: v, n: g.sum.get(v)! })))
          const lines = [line(['power', 'bonus']), line(['repeat'])].filter((x) => x.length)
          return { lines, tall: lines.length * 1.62 + 0.3, at: ((g.from + g.to) / 2 / total) * MARKS_TALL }
        }).filter((x) => x.lines.length)
        list.forEach((x, i) => { const low = list[i - 1]; x.at = Math.max(x.at, low ? low.at + (low.tall + x.tall) / 2 + 0.12 : x.tall / 2) })
        for (let i = list.length - 1; i >= 0; i--) { const x = list[i]!, up = list[i + 1]; x.at = Math.min(x.at, up ? up.at - (up.tall + x.tall) / 2 - 0.12 : MARKS_TALL - x.tall / 2) }
        return list.map((x) => h('div', { class: 'core-mark num', style: { bottom: `${(x.at - x.tall / 2).toFixed(2)}rem` } }, x.lines.map((l) => h('span', { class: 'core-line' }, l))))
      })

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
