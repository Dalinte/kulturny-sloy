import { h, num, plural } from '../dom.ts'
import { icon } from '../art.ts'
import { stepTip } from '../info.ts'
import { termTip, tip } from '../tip.ts'
import { eraName } from '../view.ts'
import { pulse, type Ctx, type Thing } from './ctx.ts'
import { Odometer } from './odometer.ts'

const signed = (n: number) => (n ? `${n > 0 ? '+' : '−'}${num(Math.abs(n))}` : '')

/** Латунная табличка: слава эпохи, цель и сколько принесёт это поколение. */
export function createPlaque(): Thing {
  const odo = new Odometer(), goal = h('span', { class: 'plaque-goal num' }), name = h('span', { class: 'plaque-era' })
  const now = h('i', { class: 'bar-now' }), next = h('i', { class: 'bar-next' }), more = h('i', { class: 'bar-more' })
  const bar = h('div', { class: 'bar' }, more, next, now, h('i', { class: 'bar-glass' }))
  const gain = h('b', { class: 'num' }), delta = h('span', { class: 'plaque-delta num' }), coins = h('span', { class: 'plaque-coins num' })
  const word = h('span'), need = h('span', { class: 'plaque-need num' })
  const line = h('div', { class: 'plaque-gain' }, word, gain, delta, coins, need)
  const el = h('section', { class: 'plaque', 'aria-label': 'Слава', tabindex: '0' },
    h('div', { class: 'plaque-in' }, h('div', { class: 'plaque-head' }, name), h('div', { class: 'plaque-count' }, icon('glory'), odo.el, goal), bar, line), h('span', { class: 'step-seal num', tabindex: '0' }))
  const seal = el.lastElementChild as HTMLElement
  let ctx: Ctx
  tip(seal, () => stepTip(ctx.state.config.step, 'Эта ступень действует весь забег.'))
  /** Сколько ещё нужно и по сколько выходит за каждое оставшееся поколение, считая это. В последней эпохе часть закроет финал. */
  const rest = ({ view, game }: Ctx) => {
    const left = Math.max(0, view.goal - view.glory), finale = game.finale?.before ?? 0, n = view.generations - view.generation + 1
    return { left, finale, n, each: Math.ceil(Math.max(0, left - finale) / Math.max(1, n)) }
  }
  const pace = (c: Ctx) => {
    const { left, finale, n, each } = rest(c)
    if (!left) return 'Цель достигнута, город войдёт в историю.'
    const last = n === 1 ? 'Осталось одно поколение.' : `Это по ${num(each)} за каждое из ${n} ${plural(n, 'поколения', 'поколений', 'поколений')}.`
    return `До цели осталось ${num(left)}. ${finale ? `${c.view.epoch === c.view.epochs ? 'Финал' : 'Катастрофа'} добавит ${num(finale)}. ${each ? last.replace('Это', 'Остальное') : 'Этого хватит.'}` : last}`
  }
  tip(el, () => {
    const { view, state } = ctx
    return {
      title: 'Слава эпохи', text: `Набрано ${num(view.glory)} из ${num(view.goal)}. ${state.phase === 'build' ? pace(ctx) : ''}`,
      foot: state.history.length ? state.history.map((r) => `${eraName(r.era)}: ${num(r.glory)}`).join('\n') : undefined,
    }
  })
  return {
    el,
    draw(c) {
      ctx = c
      const { view, game, state } = c, f = game.forecast
      name.textContent = eraName(view.epoch)
      seal.classList.toggle('on', state.config.step > 0)
      seal.textContent = String(state.config.step)
      odo.set(view.glory)
      el.classList.toggle('long', Math.max(view.glory, view.goal) >= 1e4)
      goal.textContent = `из ${num(view.goal)}`
      // Ядро считает поколение до конца: вместе с ростом и набегом.
      const base = (f ?? game.core.forecast(state, { type: 'endGeneration' })).before, after = f ? f.after : base, part = (n: number) => `${Math.max(0, Math.min(1, n / view.goal)) * 100}%`
      const quiet = game.playing || state.phase !== 'build'
      // Последнее поколение: слава катастрофы тоже идёт в цель.
      const end = !quiet && view.generation >= view.generations ? game.finale : null, low = base + (end?.before ?? 0), high = after + (end?.after ?? 0)
      now.style.width = part(view.glory)
      next.style.width = quiet ? '0%' : part(view.glory + Math.min(low, high) + (f?.glory ?? 0))
      more.style.width = quiet || !f || high <= low ? '0%' : part(view.glory + high + f.glory)
      el.classList.toggle('done', view.glory >= view.goal)
      gain.textContent = num(base)
      const d = f ? after - base + f.glory : 0
      delta.textContent = signed(d)
      delta.className = `plaque-delta num ${d > 0 ? 'up' : 'down'}${d ? ' on' : ''}`
      // Нужно вдвое больше, чем приносит город: говорим об этом прямо на табличке, пока рука пуста. Новичка в первой эпохе не пугаем.
      const { each, n } = rest(c), late = !quiet && n > 1 && each > base * 2 && view.generation > 1 && !(state.config.script && view.epoch === 1)
      word.textContent = late ? 'Принесёт' : 'Поколение принесёт'
      need.textContent = late && !f ? `нужно ${num(each)}` : ''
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

/** Бирка под табличкой: сколько славы добавит финал, а в других эпохах катастрофа в последнем поколении, и что меняет команда. */
export function createFinaleTag(): Thing {
  const sum = h('b', { class: 'num' }), delta = h('b', { class: 'num' })
  const word = h('span'), el = h('section', { class: 'finale-tag', 'aria-label': 'Слава катастрофы', tabindex: '0' }, word, h('div', null, icon('glory'), sum, delta))
  let last = true
  tip(el, () => last ? { ...termTip('финал'), foot: 'Эта слава тоже идёт в цель последней эпохи.' } : { title: 'Катастрофа добавит славу', text: 'Последние слова зданий и находки принесут её, когда город станет руинами. Она тоже идёт в цель эпохи.' })
  return {
    el,
    draw({ game, view }) {
      const f = game.playing ? null : game.finale
      el.classList.toggle('on', !!f && f.before + f.after > 0)
      if (!f) return
      last = view.epoch === view.epochs
      word.textContent = last ? 'Финал добавит' : 'Катастрофа добавит'
      sum.textContent = num(f.before)
      delta.textContent = signed(f.after - f.before)
      delta.className = `num ${f.after > f.before ? 'up' : 'down'}`
    },
  }
}
