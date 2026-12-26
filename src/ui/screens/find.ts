import { DIG_EMPTY_COINS } from '../../content/index.ts'
import type { FindId } from '../../core/types.ts'
import { pic } from '../art.ts'
import { h, plural } from '../dom.ts'
import { find, findTerms } from '../info.ts'
import { tip } from '../tip.ts'
import { sellText } from '../hud/showcase.ts'
import { byNumber, findCard, peek, plate, type Desk, type Sheet } from './sheet.ts'

/** Ящик с соломой: выбрать одну находку. Витрина полна: сначала решить, что продать. */
export function findScreen(desk: Desk): Sheet {
  const { game } = desk, choice = game.state!.choice!, shop = game.state!.config.features.includes('shop')
  let taken: number | null = null
  const body = h('div', { class: 'find-body' }), el = h('div', { class: 'find-screen' }, h('div', { class: 'crate' }, pic('screens/crate', 'crate-pic')), body)
  const take = (index: number | null, replace?: number) => void game.send({ type: 'takeFind', index, ...(replace === undefined ? {} : { replace }) })

  function draw() {
    const s = game.state!, owned = s.finds
    const pick = (id: FindId, i: number) => {
      const item = h('button', { class: 'find-item', style: { '--i': i }, onclick: () => { if (game.core.check(s, { type: 'takeFind', index: i }) === 'showcaseFull') { taken = i; draw() } else take(i) } }, findCard(id, owned))
      tip(item, () => findTerms(id), 420)
      return item
    }
    if (taken === null) {
      const one = choice.options.length === 1
      const from = one ? { dig: 'Под землёй лежала находка', gift: 'Вместе со зданием тебе достался дар', omen: 'Предзнаменование принесло дар', effect: 'В гробнице лежала находка' }[choice.from]
        : { dig: 'Под землёй лежали вещи. Возьми одну.', gift: 'Дар ждёт тебя. Возьми одну вещь.', omen: 'Предзнаменование принесло дар. Возьми одну вещь.', effect: 'В гробнице нашлись вещи. Возьми одну.' }[choice.from]
      body.replaceChildren(h('h2', null, from, one && choice.from === 'dig' && h('small', { class: 'find-note' }, 'Чем старше руина, тем больше вещей на выбор.')), h('div', { class: 'find-row', 'data-n': choice.options.length }, choice.options.map(pick)),
        ...(one ? [plate('enamel', 'Взять находку', () => body.querySelector<HTMLElement>('.find-item')!.click(), { cls: 'big' })] : []),
        plate('leather', shop ? `Не брать и получить ${DIG_EMPTY_COINS} ${plural(DIG_EMPTY_COINS, 'монету', 'монеты', 'монет')}` : 'Ничего не брать', () => take(null), { cls: 'find-skip' }))
    } else {
      const id = choice.options[taken]!
      body.replaceChildren(h('h2', null, shop ? 'Витрина полна. Выбери находку, которую продашь.' : 'Витрина полна. Выбери находку, которую уберёшь.'),
        h('div', { class: 'swap' }, h('div', { class: 'swap-new' }, pic(`finds/${id}`), h('b', null, find(id).name)),
          h('div', { class: 'find-row small', style: { '--n': owned.length } }, owned.map((old, i) => h('button', { class: 'find-item', style: { '--i': i }, onclick: () => take(taken, i) }, findCard(old, owned, shop && h('span', { class: 'find-sell' }, `Продать за ${sellText(old)}`)))))),
        plate('leather', 'Вернуться к выбору', () => { taken = null; draw() }, { cls: 'find-skip' }))
    }
  }
  draw()
  el.append(peek(() => el))
  byNumber(el, '.find-item')
  return { el, closable: false, done: () => game.state?.choice !== choice && !game.playing }
}
