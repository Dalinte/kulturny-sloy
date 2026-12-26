import type { Breakdown, LegendId, Part, Ruin } from '../../core/types.ts'
import { art, icon, pic, thumb } from '../art.ts'
import { h, num, plural } from '../dom.ts'
import { building, buildingTip, era, legend, legendTip, partText, refName, ruinTip, terrain, terrainTip, yields } from '../info.ts'
import { tip } from '../tip.ts'
import { keyed, type Ctx, type Thing } from './ctx.ts'
import { fateKnown } from './fates.ts'

const OWN = 'Своё действие'
/** Расчёт здания: что прибавило силу, что проценты и сколько вышло. */
export function sums(b: Breakdown, c: Ctx, parts: readonly Part[] = b.parts) {
  const line = (name: string, value: string, cls = '') => h('div', { class: `sum ${cls}` }, h('span', null, name), h('b', { class: 'num' }, value))
  // Одинаковые источники складываем: «Стена ×2» это две стены, а два действия одной руины идут одной строкой.
  const merged = new Map<string, { name: string; verb: Part['verb']; n: number; from: Set<string> }>()
  for (const p of parts) {
    const name = p.from.at === 'building' && p.from.plot === b.plot ? OWN : refName(p.from, c.state.plots, c.state.finds), key = `${name}/${p.verb}`, row = merged.get(key) ?? { name, verb: p.verb, n: 0, from: new Set<string>() }
    row.n += p.n
    row.from.add(JSON.stringify(p.from))
    merged.set(key, row)
  }
  // Три группы с итогом у каждой: сила, проценты, повторы. Своё действие дома стоит в группе первым и выделено.
  const group = (verb: Part['verb'], title: string, total: string, first: string[] = []) => {
    const own = [...merged.values()].filter((p) => p.verb === verb && (verb !== 'repeat' || p.n > 0)).sort((x, y) => Number(y.name === OWN) - Number(x.name === OWN))
    if (!own.length && first.length < 2) return first.length ? line('Сила с таблички', total) : null
    const words: Node[] = [...first.map((x) => h('span', null, x)), ...own.map((p) => h(p.name === OWN ? 'b' : 'span', null, `${p.from.size > 1 ? `${p.name} ×${p.from.size}` : p.name} ${partText(p)}`))]
    return h('div', { class: 'sum-group' }, line(title, total, verb), h('p', null, words.flatMap((w, i) => (i ? [', ', w] : [w]))))
  }
  const cursed = [...merged.values()].find((p) => p.verb === 'repeat' && p.n < 0), whole = b.once * b.times
  return h('div', { class: 'sums' },
    group('power', 'Сила', String(b.power), [`с таблички ${b.base}`, ...(b.grown > 0 ? [`рост +${b.grown}`] : [])]),
    group('bonus', 'Проценты', `${b.percent}%`),
    group('repeat', 'Повторы', `×${b.times}`),
    cursed && line(cursed.name, partText(cursed), 'robbed'),
    line('Приносит славы', cursed ? '0' : `${b.power} × ${b.percent}%${b.times > 1 ? ` × ${b.times}` : ''} = ${num(whole)}`, 'total'),
    b.robbed && [line('Заберёт набег', `−${num(whole)}`, 'robbed'), line('Останется', '0', 'total')])
}

/** Высота земли в трубе керна, в rem: на ней висят бирки. */
const MARKS_TALL = 19.1
/** Больше стольких руин по одной в полосе уже не разглядеть. */
const BANDS = 5
/** Высота пустой эпохи: тонкая прослойка земли. */
const BARE = 0.28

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
          tip(box, () => { const now = ctx.game.city.find((b) => b.plot === plot), fates = fateKnown(ctx) ? ctx.game.fates : null; return buildingTip(shown.id, { star: !!p.building?.star || !!raises, fate: fates?.[ghost ? 'after' : 'before'][plot], foot: now && !ghost ? yields(now) : undefined }) })
          out.push(box)
        } else out.push(h('div', { class: 'core-empty' }, aimed ? 'Участок свободен' : 'Наведи на участок'))
        if (p.terrain) { const t = p.terrain, b = h('div', { class: 'core-terrain' }, icon(t), h('span', null, terrain(t).name)); tip(b, () => terrainTip(t)); out.push(b) }
        return out
      })

      // Слои снизу вверх. Пока руин немного, у каждой своя полоса. Столбец глубже: полоса одна на эпоху, а руины лежат в ней рядом.
      interface Item { ruin: Ruin; layer: number }
      interface Band { n: number; items: Item[]; tall: number }
      const all: Item[] = p.ruins.map((ruin, layer) => ({ ruin, layer })), eraOf = (x: Item) => building(x.ruin.id).era as number, many = all.length > BANDS
      // Погребённые в текущей эпохе лежат под самым городом.
      const depth = Math.max(state.epoch - 1, ...all.map(eraOf), 0)
      const bands = Array.from({ length: depth }, (_, k) => k + 1).flatMap((n): Band[] => {
        const own = all.filter((x) => eraOf(x) === n)
        if (!own.length) return [{ n, items: [], tall: BARE }]
        return many ? [{ n, items: own, tall: new Set(own.map((x) => x.ruin.id)).size > 3 ? 1.7 : 1 }] : own.map((x) => ({ n, items: [x], tall: 1 }))
      })
      const by = new Map<number, Part[]>()
      for (const q of parts) if (q.from.at === 'ruin' && q.from.plot === plot) by.set(q.from.layer, [...(by.get(q.from.layer) ?? []), q])
      soil.classList.toggle('empty', all.length === 0)
      const key = JSON.stringify([plot, bands.map((b) => [b.n, b.items.map((x) => [x.ruin.uid, x.ruin.star, by.get(x.layer)?.map(partText)])])])
      keyed(soil, key, () => bands.map((b, at) => {
        // Одинаковые руины одной эпохи стоят один раз, рядом сколько их.
        const kinds = new Map<string, Item[]>()
        for (const x of b.items) { const k = `${x.ruin.id}/${x.ruin.star}`; kinds.set(k, [...(kinds.get(k) ?? []), x]) }
        const band = h('div', { class: `core-band${b.items.length ? '' : ' bare'}${b.items.some((x) => by.has(x.layer)) ? ' helps' : ''}`, 'data-era': b.n, style: { '--tex': `url("${art('strata/' + b.n)}")`, '--c': kinds.size > 3 ? Math.ceil(kinds.size / 2) : kinds.size || 1, flex: b.tall, 'z-index': bands.length - at } },
          [...kinds.values()].map((list) => {
            const { ruin } = list[0]!, sum = new Map<Part['verb'], number>()
            for (const x of list) for (const q of by.get(x.layer) ?? []) sum.set(q.verb, (sum.get(q.verb) ?? 0) + q.n)
            const el = h('span', { class: `core-ruin${sum.size ? ' helps' : ''}` }, thumb(ruin.id, true), ruin.star && icon('star', 'star'), list.length > 1 && h('b', { class: 'core-count num' }, `×${list.length}`))
            const help = [...sum].map(([verb, n]) => partText({ verb, n })).join(', ')
            tip(el, () => ruinTip(ruin, [list.length > 1 && `Здесь ${list.length} ${plural(list.length, 'такая руина', 'такие руины', 'таких руин')}.`, help && `${list.length > 1 ? 'Вместе помогают' : 'Помогает'} зданию сверху: ${help}.`].filter(Boolean).join(' ') || undefined), 60)
            return el
          }))
        if (!b.items.length) tip(band, () => ({ title: era(b.n as 1).name, text: 'Руин этой эпохи здесь нет.' }))
        return band
      }).reverse())

      // Вклад руин: одна бирка на эпоху с общей суммой. Подробности показывает сама руина по наведению.
      keyed(marks, JSON.stringify([key, parts]), () => {
        interface Sum { n: number; from: number; to: number; sum: Map<Part['verb'], number> }
        const total = bands.reduce((a, b) => a + b.tall, 0), groups: Sum[] = []
        let below = 0
        for (const b of bands) {
          if (groups.at(-1)?.n !== b.n) groups.push({ n: b.n, from: below, to: below, sum: new Map() })
          const g = groups.at(-1)!
          g.to = below += b.tall
          for (const x of b.items) for (const q of by.get(x.layer) ?? []) g.sum.set(q.verb, (g.sum.get(q.verb) ?? 0) + q.n)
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
