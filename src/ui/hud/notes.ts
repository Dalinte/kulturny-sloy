import { REFUSALS } from '../../content/index.ts'
import type { GameEvent, LegendId } from '../../core/types.ts'
import type { Tool } from '../../app/contract.ts'
import { art, icon, pic } from '../art.ts'
import { h, num } from '../dom.ts'
import { FATE, building, doom, fateChange, findSet, landText, legend, legendText, partText, terrain, tradition } from '../info.ts'
import { rich } from '../tip.ts'
import { SIDE_NAME } from './wheel.ts'
import type { Ctx, Thing } from './ctx.ts'

/** Записка с вопросом рядом с предметом. Закрывается щелчком мимо и Esc. */
export function createConfirm(root: HTMLElement) {
  let open: HTMLElement | null = null
  const close = () => { open?.remove(); open = null }
  addEventListener('pointerdown', (e) => { if (open && !open.contains(e.target as Node)) close() }, true)
  addEventListener('keydown', (e) => { if (open && e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); close() } }, true)
  return Object.assign((text: string, ok: string, act: () => void, near: HTMLElement) => {
    close()
    const yes = h('button', { class: 'plate enamel small', onclick: () => { close(); act() } }, ok), no = h('button', { class: 'plate leather small', onclick: close }, 'Отмена')
    const box = h('div', { class: 'ask', role: 'dialog' }, h('p', null, text), h('div', { class: 'ask-row' }, yes, no))
    root.append(box)
    const r = near.getBoundingClientRect(), w = box.offsetWidth, hgt = box.offsetHeight
    const y = r.top - hgt - 14 > 8 ? r.top - hgt - 14 : r.bottom + 14
    box.style.left = `${Math.max(12, Math.min(innerWidth - w - 12, r.left + r.width / 2 - w / 2))}px`
    box.style.top = `${Math.max(8, Math.min(innerHeight - hgt - 8, y))}px`
    open = box
    yes.focus({ preventScroll: true })
  }, { close, get open() { return open !== null } })
}

export type Confirm = ReturnType<typeof createConfirm>

/** Эти дела берегут будущую руину: табличка говорит о судьбе здания. */
const SAVES = new Set<string>(['fortify', 'capsule'])
/** Пользу от этих дел видно не сразу. */
const LATER = new Set<string>([...SAVES, 'station', 'shaft'])

/** Бирка у участка под мышью: сколько прибавит щелчок или почему он не сработает. */
export function createAim(): Thing {
  const el = h('div', { class: 'aim', 'aria-hidden': 'true' })
  let frame = 0, ctx: Ctx
  const follow = () => {
    const aim = ctx.game.aim, place = aim && (el.classList.contains('on') ? ctx.hill.place('plot' in aim ? { at: 'plot', plot: aim.plot } : { at: 'side', side: aim.side }) : null)
    if (place) el.style.transform = `translate(${Math.round(place.x + (place.w ?? 0) / 2)}px, ${Math.round(place.y)}px) translate(-50%, -100%)`
    el.style.visibility = place ? '' : 'hidden'
    if (el.classList.contains('on')) frame = requestAnimationFrame(follow)
  }
  return {
    el,
    draw(c) {
      ctx = c
      const { game } = c, f = game.forecast, no = game.refusal, out: Node[] = [], land: Node[] = []
      if (!game.playing && game.hand?.kind === 'tool' && game.hand.tool === 'move' && game.hand.from === undefined && game.aim && 'plot' in game.aim) out.push(h('span', null, c.state.plots[game.aim.plot]!.building ? 'Взять это здание' : 'Сначала выбери здание'))
      if (!game.playing && game.aim && game.command) {
        if (no) out.push(h('span', { class: 'aim-no' }, REFUSALS[no]))
        else if (f) {
          const d = f.after - f.before + f.glory, last = game.finale, extra = last ? last.after - last.before : 0
          const sum = (word: string, n: number) => h('span', { class: `aim-glory num ${n > 0 ? 'up' : n < 0 ? 'down' : ''}` }, h('small', null, word), icon('glory'), `${n > 0 ? '+' : n < 0 ? '−' : ''}${num(Math.abs(n))}`)
          const type = game.command.type, spot = ('plot' in game.command ? game.command.plot : undefined) ?? -1
          // Место удара известно всю эпоху: на нём ничего не уцелеет.
          const to = type === 'move' && 'to' in game.command ? game.command.to : spot, doomed = to >= 0 && c.state.doom.plot === to
          if (doomed && !SAVES.has(type)) land.push(h('span', { class: 'aim-land strike' }, 'Сюда упадёт метеорит'))
          const fates = SAVES.has(type) ? game.fates : null, was = fates?.before[spot], will = fates?.after[spot], saved = !!was && !!will && was !== will
          if (saved) out.push(h('span', { class: 'aim-fate', 'data-fate': will }, icon(FATE[will].icon), fateChange(was, will, !!c.state.plots[spot]!.building?.star)))
          // Прибавку одного здания сцена пишет сама. Здесь итог города, когда меняется не только оно.
          const idle = d === 0 && !f.coins && !f.legends.length && !extra && !saved
          if (f.changes.length > 1 || f.glory || (idle && !LATER.has(type))) out.push(sum('Весь город', d))
          else if (idle) out.push(h('span', { class: 'aim-land' }, doomed && SAVES.has(type) ? 'Метеорит снесёт и укреплённое здание' : type === 'station' && !c.state.plots.some((p) => p.building?.station) ? 'Поставь вторую станцию, и эти два дома станут соседями' : 'Пока ничего не меняет'))
          if (extra) out.push(sum(c.view.epoch === c.view.epochs ? 'Финал' : 'Катастрофа', extra))
          if (f.coins) out.push(h('span', { class: 'aim-coins num' }, icon('coin'), `${f.coins > 0 ? '+' : '−'}${Math.abs(f.coins)}`))
          // Одна легенда в двух столбцах сразу: называем её один раз.
          for (const formed of [true, false]) for (const id of new Set(f.legends.filter((l) => l.formed === formed).map((l) => l.id))) {
            const n = f.legends.filter((l) => l.formed === formed && l.id === id).length
            out.push(h('span', { class: `aim-legend ${formed ? 'up' : 'down'}` }, pic(`seals/${id}`), `${legend(id).name}${n > 1 ? ` ×${n}` : ''}${formed ? '' : ' распадётся'}`))
          }
          // Рельеф меняет число, поэтому называет себя: и тот, на который встанет здание, и тот, что рядом.
          const at = game.command.type === 'build' ? game.command.plot : game.command.type === 'move' ? game.command.to : -1, own = c.state.plots[at]?.terrain
          if (own) land.push(h('span', { class: 'aim-land' }, h('b', null, `${terrain(own).name}. `), rich(landText(own))))
          if (at >= 0) for (const p of f.parts) if (p.from.at === 'terrain' && p.from.plot !== at) { const id = c.state.plots[p.from.plot]?.terrain; if (id) land.push(h('span', { class: 'aim-land' }, h('b', null, `${terrain(id).name} рядом: `), `${partText(p)} славы`)) }
        }
      }
      el.replaceChildren(...(out.length ? [h('div', { class: 'aim-row' }, out)] : []), ...land)
      const on = out.length + land.length > 0
      if (on !== el.classList.contains('on')) { el.classList.toggle('on', on); cancelAnimationFrame(frame); if (on) follow() }
      else if (on) { cancelAnimationFrame(frame); follow() }
    },
  }
}

const HOLDING: Partial<Record<Tool, string>> = {
  dig: 'Выбери свободный участок с руинами', move: 'Выбери здание, потом свободный участок', fortify: 'Выбери здание, которое нужно укрепить', capsule: 'Выбери здание, в котором спрячешь капсулу',
  wall: 'Выбери сторону холма', station: 'Выбери здание для станции', shaft: 'Выбери участок с руинами', restore: 'Выбери участок: его верхняя руина получит звезду',
}
/** Инструмент в руке: значок ходит за мышью, сверху написано, что делать дальше. */
export function createHand(): Thing {
  const tool = h('img', { class: 'hand-tool', alt: '' }), text = h('div', { class: 'hand-text' }), el = h('div', { class: 'hand', 'aria-hidden': 'true' }, tool, text)
  addEventListener('pointermove', (e) => { tool.style.transform = `translate(${e.clientX}px, ${e.clientY}px)` })
  return {
    el,
    draw({ game }) {
      const hand = game.playing ? null : game.hand, on = hand?.kind === 'tool'
      el.classList.toggle('on', on)
      if (!on) return
      const src = art(`icons/${hand.tool === 'restore' ? 'star' : hand.tool}`)
      if (tool.src !== src) tool.src = src
      text.textContent = hand.tool === 'move' && hand.from !== undefined ? 'Выбери свободный участок' : HOLDING[hand.tool]!
    },
  }
}

/** «Рынок, Кузница ×2»: одинаковые здания считаем, а не повторяем. */
function robbedNames(plots: readonly number[], c: Ctx) {
  const count = new Map<string, number>()
  for (const p of plots) { const b = c.before.plots[p]?.building; if (b) count.set(building(b.id).name, (count.get(building(b.id).name) ?? 0) + 1) }
  return [...count].map(([name, n]) => (n > 1 ? `${name} ×${n}` : name)).join(', ')
}

/** Полоска сообщений между витриной и табличкой: одно событие за раз. */
export function createNotices(): Thing {
  const el = h('div', { class: 'notices', role: 'status' }), queue: (() => HTMLElement)[] = []
  let busy = false
  function next() {
    const make = queue.shift()
    if (!make) { busy = false; return }
    busy = true
    const box = make()
    el.replaceChildren(box)
    requestAnimationFrame(() => box.classList.add('on'))
    setTimeout(() => { box.classList.remove('on'); setTimeout(next, 220) }, queue.length ? 1500 : 3000)
  }
  const say = (picture: Node | null, title: string, text?: string) => {
    queue.push(() => h('div', { class: 'notice' }, picture, h('div', null, h('b', null, title), text && h('p', null, rich(text)))))
    if (queue.length > 3) queue.shift()
    if (!busy) next()
  }
  const shown = new Set<LegendId>()
  return Object.assign({
    el,
    draw() {},
    event(e: GameEvent, c: Ctx, skipped: boolean) {
      if (skipped) return
      if (e.type === 'legendFormed') { const l = legend(e.id); say(pic(`seals/${e.id}`), `Сложилась легенда места: ${l.name}`, e.first || !shown.has(e.id) ? legendText(l) : undefined); shown.add(e.id) }
      if (e.type === 'setCompleted') { const s = findSet(e.id); say(icon('gift'), `Собран набор «${s.name}»`) }
      if (e.type === 'raided') say(pic('icons/raid'), e.held ? 'Набег отбит' : `Набег пришёл ${e.sides.map((s) => SIDE_NAME[s]).join(' и ')}`, e.robbed.length ? `Без славы остались: ${robbedNames(e.robbed, c)}.` : 'Город цел и приносит славу.')
      if (e.type === 'foreignersCame') say(pic(`banners/${e.tradition}`), `На холм пришла чужая традиция: ${tradition(e.tradition).name}`, 'Их здания появятся в лотках новой эпохи.')
      if (e.type === 'doomStruck') say(pic(`dooms/${e.doom.id}`), doom(e.doom.id).name, doom(e.doom.id).text)
    },
  }, { say })
}
