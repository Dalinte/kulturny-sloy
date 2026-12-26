import { h, num } from '../dom.ts'
import { icon } from '../art.ts'
import { tip } from '../tip.ts'
import { eraName } from '../view.ts'
import { pulse, type Ctx, type Thing } from './ctx.ts'
import { Odometer } from './odometer.ts'

/** Латунная табличка: слава эпохи, цель и сколько принесёт это поколение. */
export function createPlaque(): Thing {
  const odo = new Odometer(), goal = h('span', { class: 'plaque-goal num' }), name = h('span', { class: 'plaque-era' })
  const now = h('i', { class: 'bar-now' }), next = h('i', { class: 'bar-next' }), more = h('i', { class: 'bar-more' })
  const bar = h('div', { class: 'bar' }, next, more, now, h('i', { class: 'bar-glass' }))
  const gain = h('b', { class: 'num' }), delta = h('span', { class: 'plaque-delta num' }), coins = h('span', { class: 'plaque-coins num' })
  const line = h('div', { class: 'plaque-gain' }, h('span', null, 'Поколение принесёт'), gain, delta, coins)
  const el = h('section', { class: 'plaque', 'aria-label': 'Слава', tabindex: '0' },
    h('div', { class: 'plaque-in' }, h('div', { class: 'plaque-head' }, name), h('div', { class: 'plaque-count' }, icon('glory'), odo.el, goal), bar, line))
  let ctx: Ctx
  tip(el, () => {
    const { view, state } = ctx
    return {
      title: 'Слава эпохи', text: `Набрано ${num(view.glory)} из ${num(view.goal)}. Набери цель раньше катастрофы, и город войдёт в историю.`,
      foot: state.history.length ? state.history.map((r) => `${eraName(r.era)}: ${num(r.glory)}`).join('\n') : undefined,
    }
  })
  return {
    el,
    draw(c) {
      ctx = c
      const { view, game, state } = c, f = game.forecast, city = game.city.reduce((a, b) => a + b.glory, 0)
      name.textContent = eraName(view.epoch)
      odo.set(view.glory)
      el.classList.toggle('long', Math.max(view.glory, view.goal) >= 1e4)
      goal.textContent = `из ${num(view.goal)}`
      const base = f ? f.before : city, after = f ? f.after : base, part = (n: number) => `${Math.max(0, Math.min(1, n / view.goal)) * 100}%`
      const quiet = game.playing || state.phase !== 'build'
      now.style.width = part(view.glory)
      next.style.width = quiet ? '0%' : part(view.glory + Math.min(base, after) + (f?.glory ?? 0))
      more.style.width = quiet || !f || after <= base ? '0%' : part(view.glory + after + f.glory)
      el.classList.toggle('done', view.glory >= view.goal)
      gain.textContent = num(base)
      const d = f ? after - base + f.glory : 0
      delta.textContent = d ? `${d > 0 ? '+' : '−'}${num(Math.abs(d))}` : ''
      delta.className = `plaque-delta num ${d > 0 ? 'up' : 'down'}${d ? ' on' : ''}`
      coins.replaceChildren(...(f?.coins ? [`${f.coins > 0 ? '+' : '−'}${Math.abs(f.coins)}`, icon('coin')] : []))
      line.classList.toggle('off', quiet)
    },
    event(e, c, skipped) {
      if (e.type === 'scored' || e.type === 'gloryGained' || e.type === 'finaleScored' || e.type === 'cityScored') {
        odo.set(e.total, skipped)
        now.style.width = `${Math.min(1, e.total / c.view.goal) * 100}%`
        if (!skipped) pulse(el, 'hit')
        if (e.total >= c.view.goal && !el.classList.contains('done')) { el.classList.add('done'); if (!skipped) pulse(el, 'reached') }
      }
    },
  }
}
