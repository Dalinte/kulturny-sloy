import { HILLS, STEPS, TRADITIONS, describe } from '../../content/index.ts'
import type { TraditionId } from '../../core/types.ts'
import { icon, pic } from '../art.ts'
import { h, num, plural } from '../dom.ts'
import { exhibit } from '../info.ts'
import { rich, tip } from '../tip.ts'
import { plate, stage, type Desk, type Sheet } from './sheet.ts'

/** Вторая волна: восемь знамён и пять холмов. Крюки и подставки ставит игра, на картинке их нет. */
const WIDE = TRADITIONS.length > 4 || HILLS.length > 3
export const CAMP = WIDE ? 'camp-wide' : 'camp'
/** Крюки на балке и подставки на столе, в процентах ширины. */
const HOOKS = WIDE ? TRADITIONS.map((_, i) => 14.6 + i * 8.7) : [28.9, 42.95, 57.2, 71.45], STANDS = WIDE ? [16.2, 33.1, 50, 66.9, 83.8] : [25.8, 49.9, 74.3]
const MODELS: Record<string, string> = { knoll: 'hillKnoll', river: 'hillRiver', ore: 'hillOre', peat: 'hillPeat', ridge: 'hillRidge' }
const PICK = 'sloy.camp'

/** Сборы в палатке: макет холма на столе, два знамени на балке, ступень сложности на краю стола. */
export function campScreen(desk: Desk): Sheet {
  const { game } = desk, owned = (id?: string) => !id || game.profile.exhibits.includes(id)
  const saved = (() => { try { return JSON.parse(localStorage.getItem(PICK) ?? '{}') as { hill?: string; pair?: TraditionId[]; step?: number } } catch { return {} } })()
  const free = TRADITIONS.filter((t) => owned(t.from)).map((t) => t.id)
  let hill = HILLS.find((x) => x.id === saved.hill && owned(x.from))?.id ?? HILLS.filter((x) => owned(x.from)).at(-1)!.id
  let pair = (saved.pair ?? []).filter((t) => free.includes(t))
  for (const t of free) if (pair.length < 2 && !pair.includes(t)) pair.push(t)
  let step = saved.step ?? 0
  const top = () => { const r = game.profile.hills[hill]; return r?.won ? Math.min(STEPS.length, r.step + 1) : 0 }
  const el = stage(CAMP)
  const where = (id: string) => `Открывает экспонат «${exhibit(id).name}» в музее. Цена ${exhibit(id).price} ${plural(exhibit(id).price, 'билет', 'билета', 'билетов')}.`

  function start() {
    try { localStorage.setItem(PICK, JSON.stringify({ hill, pair, step })) } catch { /* без сохранения выбор просто не запомнится */ }
    game.start({ hill, step, traditions: [pair[0]!, pair[1]!] })
  }
  function draw() {
    step = Math.min(step, top())
    const banners = TRADITIONS.map((t, i) => {
      const open = owned(t.from), on = pair.includes(t.id)
      const b = h('button', { class: `banner${open ? '' : ' locked'}`, 'aria-pressed': String(on), 'aria-disabled': String(!open), style: { left: `${HOOKS[i]}%`, '--i': i }, onclick: () => {
        if (!open || on) return
        // Третье знамя снимает то, которое висит дольше.
        pair = [pair[1]!, t.id]
        draw()
      } }, pic(`banners/${t.id}`), h('span', { class: 'banner-name' }, open ? t.name : 'Закрыто'), on && h('span', { class: 'banner-seal' }, icon('star')))
      tip(b, () => ({ title: t.name, text: open ? t.text : where(t.from!), foot: open ? (on ? 'Идёт с тобой в забег.' : 'Нажми, чтобы взять с собой.') : undefined }))
      return b
    })
    const hills = HILLS.map((x, i) => {
      const open = owned(x.from), best = game.profile.hills[x.id], on = x.id === hill
      const b = h('button', { class: `mockup${open ? '' : ' locked'}`, 'aria-pressed': String(on), 'aria-disabled': String(!open), style: { left: `${STANDS[i]}%` }, onclick: () => { if (open) { hill = x.id; draw() } } },
        h('span', { class: 'mockup-light' }), WIDE && pic('props/turntable', 'turntable'), pic(`exhibits/${MODELS[x.id]}`),
        h('span', { class: 'mockup-label' }, on && h('span', { class: 'mockup-seal' }, icon('star')), h('b', null, x.name), open
          ? [h('span', null, `${x.epochs} ${plural(x.epochs, 'эпоха', 'эпохи', 'эпох')} и ${x.width * x.height} ${plural(x.width * x.height, 'участок', 'участка', 'участков')}`), best && h('span', { class: 'mockup-best' }, best.won && icon('star'), `Рекорд ${num(best.best)}`)]
          : h('span', null, 'Откроется в музее')))
      tip(b, () => ({ title: x.name, text: open ? `${x.text} Эпоха длится ${x.generations} поколений.` : where(x.from!), foot: open ? `Победа принесёт ${x.tickets} ${plural(x.tickets, 'билет', 'билета', 'билетов')}.` : undefined }))
      return b
    })
    const max = top()
    const stairs = h('div', { class: 'stairs' }, h('span', { class: 'stairs-word' }, 'Ступень сложности'),
      h('div', { class: 'stairs-row' }, Array.from({ length: STEPS.length + 1 }, (_, n) => {
        const open = n <= max, s = STEPS[n - 1]
        const b = h('button', { class: `stair${open ? '' : ' locked'}`, 'aria-pressed': String(n === step), 'aria-disabled': String(!open), style: { '--n': n }, onclick: () => { if (open) { step = n; draw() } } }, h('b', { class: 'num' }, n))
        tip(b, () => ({ title: s ? `${n}. ${s.name}` : 'Обычная сложность', text: s ? (n > 1 ? `${describe(s.text, s.effects)} Прошлые ступени тоже действуют.` : describe(s.text, s.effects)) : 'Без дополнительных условий.', foot: open ? undefined : n === 1 ? 'Откроется после победы на этом холме.' : `Откроется после победы на ступени ${n - 1}.` }))
        return b
      })))
    const note = h('div', { class: 'pair-note sheet' }, h('h2', null, 'Твои традиции'), pair.map((id) => { const t = TRADITIONS.find((x) => x.id === id)!; return h('p', null, h('b', null, `${t.name}. `), rich(t.text)) }))
    el.replaceChildren(...(WIDE ? HOOKS.map((x) => h('i', { class: 'hook', style: { left: `${x}%` } })) : []), ...banners, note, ...hills, stairs, plate('enamel', 'Начать раскопки', start, { cls: 'big camp-go' }), plate('leather', 'Вернуться', () => desk.back(), { cls: 'camp-back' }))
  }
  draw()
  return { el, closable: true }
}
