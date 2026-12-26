import type { RunResult } from '../../app/contract.ts'
import { LEGENDS } from '../../content/index.ts'
import type { EpochRecord, Era } from '../../core/types.ts'
import { icon, pic, thumb } from '../art.ts'
import { h, num, plural } from '../dom.ts'
import { building, doom, era, heritageText } from '../info.ts'
import { plate, type Desk, type Sheet } from './sheet.ts'

const COUNT: Record<number, string> = { 1: 'одну', 2: 'две', 3: 'три', 4: 'четыре', 5: 'пять' }
export interface Best { id: string; glory: number; era: Era }

/** Итог забега: холм стоит в музейной нише, слои раздвинуты, у каждого города своя бирка. */
export function resultScreen(desk: Desk, result: RunResult, best: Best | null): Sheet {
  const { game, hill } = desk, s = game.state!, won = result.won
  // Сдался посреди эпохи: недостроенный город тоже получает бирку.
  const history: readonly EpochRecord[] = s.history.some((r) => r.era === s.epoch) ? s.history : [...s.history, { era: s.epoch, glory: s.glory, goal: s.goal, doom: s.doom.id, built: 0, ruined: 0, lost: 0, heritage: s.stats.heritage - s.history.reduce((a, r) => a + r.heritage, 0) }], last = s.history.at(-1)
  const heritage = history.reduce((a, r) => a + r.heritage, 0), total = history.reduce((a, r) => a + r.glory, 0), short = last && last.glory < last.goal ? last.goal - last.glory : 0
  const tags = history.map((r) => {
    const ok = r.glory >= r.goal
    return h('div', { class: `city-tag${ok ? '' : ' failed'}`, 'data-era': r.era },
      pic(`props/era${r.era}`), h('div', null, h('b', null, era(r.era).name), h('span', { class: 'num' }, icon('glory'), num(r.glory), !ok && h('i', null, ` из ${num(r.goal)}`))), pic(`dooms/${r.doom}`, 'city-doom', doom(r.doom).name))
  })
  const title = won ? `Холм прошёл ${COUNT[s.epochs]} ${plural(s.epochs, 'эпоху', 'эпохи', 'эпох')}` : 'Город стал слоем истории'
  const text = won ? `${history.length} ${plural(history.length, 'город лежит', 'города лежат', 'городов лежат')} друг под другом. Музей гордится тобой.`
    : short ? `До цели не хватило ${num(short)} славы. Потомки найдут его руины.` : 'Раскопки закрыты. Холм подождёт тебя.'
  const legends = s.stats.legends.length, b = best && s.stats.bestScore <= best.glory ? building(best.id) : null
  const el = h('div', { class: `result ${won ? 'won' : 'lost'}` },
    h('div', { class: 'result-light' }), h('div', { class: 'result-frame' }),
    h('header', { class: 'result-head slab' }, pic(`keeper/${won ? 'glad' : 'calm'}`, 'result-face'), h('h1', null, title), h('p', null, text)),
    h('div', { class: 'city-tags' }, tags),
    result.opened.length > 0 && h('aside', { class: 'opened sheet' }, h('h2', null, 'Теперь в игре есть'), h('ul', null, result.opened.map((x) => h('li', null, x)))),
    h('footer', { class: 'result-foot' },
      h('div', { class: 'result-best' },
        b && best ? [h('span', { class: 'best-pic' }, thumb(b.id)), h('div', null, h('span', null, 'Лучшее здание'), h('b', null, b.name), h('span', { class: 'num' }, icon('glory'), num(best.glory)))]
          : h('div', null, h('span', null, 'Лучшее здание принесло'), h('b', { class: 'num' }, icon('glory'), num(s.stats.bestScore)))),
      h('div', { class: 'result-sum' },
        h('div', null, h('span', null, 'Слава всех эпох'), h('b', { class: 'num' }, num(total)), result.record && h('i', { class: 'record' }, 'Новый рекорд')),
        heritage > 0 && h('div', { class: 'result-heritage' }, heritageText(heritage, total, '')),
        h('div', null, h('span', null, 'Сложилось легенд места'), h('b', { class: 'num' }, legends, h('small', null, ` из ${LEGENDS.length}`)))),
      h('div', { class: 'result-tickets' },
        h('ul', null, result.tickets.map((t, i) => h('li', { style: { '--i': i } }, h('span', null, t.reason), h('b', { class: 'num' }, `+${t.n}`)))),
        h('div', { class: 'tickets-total' }, h('span', null, result.total ? 'Билеты в музей' : 'Билетов в этот раз нет'), result.total > 0 && h('b', { class: 'num' }, result.total, icon('ticket')))),
      h('div', { class: 'result-go' }, plate('enamel', 'В музей', () => desk.go('museum'), { cls: 'big' }), plate('leather', 'Новый забег', () => desk.go('camp')))))

  document.documentElement.classList.add('ended')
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
  return {
    el, closable: false, done: () => game.state?.phase !== 'won' && game.state?.phase !== 'lost',
    onClose: () => { cancelAnimationFrame(frame); document.documentElement.classList.remove('ended'); game.openLayers(false) },
  }
}
