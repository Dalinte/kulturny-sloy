import type { RunResult } from '../../app/contract.ts'
import { HILLS, LEGENDS } from '../../content/index.ts'
import type { Era } from '../../core/types.ts'
import { icon, pic, thumb } from '../art.ts'
import { h, num, plural } from '../dom.ts'
import { building, doom, era } from '../info.ts'
import { plate, type Desk, type Sheet } from './sheet.ts'

export interface Best { id: string; glory: number; era: Era }

/** Итог забега: холм стоит в музейной нише, слои раздвинуты, у каждого города своя бирка. */
export function resultScreen(desk: Desk, result: RunResult, best: Best | null): Sheet {
  const { game, hill } = desk, s = game.state!, history = s.history, last = history.at(-1), won = result.won
  const total = history.reduce((a, r) => a + r.glory, 0), short = last && last.glory < last.goal ? last.goal - last.glory : 0
  const tags = history.map((r) => {
    const ok = r.glory >= r.goal
    return h('div', { class: `city-tag${ok ? '' : ' failed'}`, 'data-era': r.era },
      pic(`props/era${r.era}`), h('div', null, h('b', null, era(r.era).name), h('span', { class: 'num' }, icon('glory'), num(r.glory), !ok && h('i', null, ` из ${num(r.goal)}`))), pic(`dooms/${r.doom}`, 'city-doom', doom(r.doom).name))
  })
  const title = won ? 'Холм прошёл через все эпохи' : 'Город стал слоем истории'
  const text = won ? `${history.length} ${plural(history.length, 'город лежит', 'города лежат', 'городов лежат')} друг под другом. Музей гордится тобой.`
    : short ? `До цели не хватило ${num(short)} славы. Потомки найдут его руины.` : 'Раскопки закрыты. Холм подождёт тебя.'
  const legends = s.stats.legends.length, b = best && s.stats.bestScore <= best.glory ? building(best.id) : null
  const el = h('div', { class: `result ${won ? 'won' : 'lost'}` },
    h('div', { class: 'result-light' }), h('div', { class: 'result-frame' }),
    h('header', { class: 'result-head' }, h('h1', null, title), h('p', null, text)),
    h('div', { class: 'city-tags' }, tags),
    h('footer', { class: 'result-foot' },
      h('div', { class: 'result-best' },
        b && best ? [h('span', { class: 'best-pic' }, thumb(b.id, b.occupation)), h('div', null, h('span', null, 'Лучшее здание'), h('b', null, b.name), h('span', { class: 'num' }, icon('glory'), `${num(best.glory)} за поколение`))]
          : h('div', null, h('span', null, 'Лучшее здание принесло'), h('b', { class: 'num' }, icon('glory'), `${num(s.stats.bestScore)} за поколение`))),
      h('div', { class: 'result-sum' },
        h('div', null, h('span', null, 'Слава всех эпох'), h('b', { class: 'num' }, num(total)), result.record && h('i', { class: 'record' }, 'Новый рекорд холма')),
        h('div', null, h('span', null, 'Легенды места'), h('b', { class: 'num' }, legends, h('small', null, ` из ${LEGENDS.length}`)))),
      h('div', { class: 'result-tickets' },
        h('ul', null, result.tickets.map((t, i) => h('li', { style: { '--i': i } }, h('span', null, t.reason), h('b', { class: 'num' }, `+${t.n}`, icon('ticket'))))),
        !result.tickets.length && h('p', null, 'Билетов в этот раз нет.'),
        h('div', { class: 'tickets-total' }, h('span', null, `${plural(result.total, 'Билет', 'Билета', 'Билетов')} в музей`), h('b', { class: 'num' }, result.total, icon('ticket')))),
      h('div', { class: 'result-go' },
        result.opened.length > 0 && h('p', { class: 'opened' }, icon('gift'), h('span', null, 'Открылось: ', result.opened.map((x) => x[0]!.toLowerCase() + x.slice(1)).join(', '), '.')),
        plate('enamel', 'В музей', () => desk.go('museum'), { cls: 'big' }), plate('leather', 'Новый забег', () => desk.go('camp')))))

  game.openLayers(true)
  // Бирки держатся у своих слоёв: пока слои раздвигаются, место меняется каждый кадр.
  let frame = 0
  const follow = () => {
    frame = requestAnimationFrame(follow)
    history.forEach((r, i) => {
      const p = hill.place({ at: 'layer', era: r.era }), tag = tags[i]!
      tag.classList.toggle('on', !!p)
      if (p) tag.style.transform = `translate(${Math.round(Math.max(innerWidth * 0.12, p.x - tag.offsetWidth - 10))}px, ${Math.round(p.y + (p.h ?? 0) / 2)}px) translateY(-50%)`
    })
  }
  follow()
  return { el, closable: false, onClose: () => { cancelAnimationFrame(frame); game.openLayers(false) } }
}
export const hillName = (id: string) => HILLS.find((x) => x.id === id)!.name
