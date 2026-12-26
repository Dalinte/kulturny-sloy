import { REFUSALS } from '../../content/index.ts'
import type { ShopItem } from '../../core/types.ts'
import { icon, pic, thumb } from '../art.ts'
import { h, num, plural } from '../dom.ts'
import { building, buildingTip, find, findTip, tradition } from '../info.ts'
import { sellText } from '../hud/showcase.ts'
import { slotsOf } from '../view.ts'
import { pulse } from '../hud/ctx.ts'
import { tip } from '../tip.ts'
import { findCard, peek, plate, stage, type Desk, type Sheet } from './sheet.ts'

/** Лавка антиквара: пять ниш с товаром, на прилавке звонок, кошелёк и своя витрина. */
export function shopScreen(desk: Desk): Sheet {
  const { game } = desk, shelf = h('div', { class: 'shelf' }), counter = h('div', { class: 'counter' }), bell = h('button', { class: 'bell-spot', 'aria-label': 'Обновить товар', onclick: () => { if (!game.core.check(game.state!, { type: 'refreshShop' })) void game.send({ type: 'refreshShop' }) } }), el = stage('shop', shelf, counter, bell)
  tip(bell, () => ({ title: 'Позвонить', text: 'Антиквар выложит другой товар.', foot: `Цена ${game.state?.shop?.refreshPrice ?? 0}` }))
  const price = (n: number, sold = false) => h('span', { class: 'price num' }, sold ? 'Продано' : [String(n), icon('coin')])

  function buy(item: ShopItem, i: number, at: HTMLElement) {
    const s = game.state!, no = game.core.check(s, { type: 'buy', item: i, plot: 0 })
    if (item.kind === 'restore') return s.coins < item.price ? pulse(at, 'no') : desk.game.take({ kind: 'tool', tool: 'restore' })
    if (no === 'showcaseFull') return desk.confirm(`${REFUSALS.showcaseFull} Щёлкни по ней внизу, на своей витрине.`, 'Понятно', () => pulse(counter.querySelector('.own')!, 'no'), at)
    if (no) return pulse(at, 'no')
    void game.send({ type: 'buy', item: i })
  }
  function niche(item: ShopItem | undefined, i: number, locked?: { name: string; text: string }) {
    const s = game.state!
    if (!item) {
      const shut = h('div', { class: 'niche shut', tabindex: '0' }, locked && h('span', { class: 'niche-shut' }, locked.name))
      if (locked) tip(shut, () => ({ title: locked.name, text: locked.text }))
      return shut
    }
    const poor = s.coins < item.price, sold = item.kind !== 'restore' && item.sold
    const btn = h('button', { class: `niche ${item.kind}${sold ? ' sold' : ''}${poor ? ' poor' : ''}`, onclick: (e: Event) => buy(item, i, e.currentTarget as HTMLElement) })
    if (sold) btn.setAttribute('disabled', '')
    if (item.kind === 'find') { btn.append(...findCard(item.id, s.finds).filter(Boolean) as Node[], price(item.price, sold)); tip(btn, () => findTip(item.id, { owned: s.finds, foot: poor && !sold ? REFUSALS.noCoins : undefined }), 420) }
    else if (item.kind === 'project') {
      const b = building(item.id)
      btn.append(h('span', { class: 'find-pic project' }, pic('desk/label', 'blueprint'), thumb(b.id, b.occupation)), h('span', { class: 'find-label' }, h('b', { class: 'find-name' }, b.name), h('span', { class: 'rarity' }, `чужой проект, ${tradition(b.tradition!).name.toLowerCase()}`), h('span', { class: 'find-text' }, 'Здание сразу ляжет в лоток и ещё дважды попадётся в новой эпохе.')), price(item.price, sold))
      tip(btn, () => buildingTip(item.id), 420)
    } else {
      btn.append(h('span', { class: 'find-pic' }, pic('exhibits/restorer')), h('span', { class: 'find-label' }, h('b', { class: 'find-name' }, 'Реставрация'), h('span', { class: 'find-text' }, 'Верхняя руина участка получит звезду. Участок выберешь на холме.')), price(item.price))
    }
    return btn
  }
  let had: readonly string[] | null = null
  function draw() {
    const s = game.state
    if (!s?.shop) return
    const items = s.shop.items, at = (kind: ShopItem['kind']) => items.findIndex((x) => x.kind === kind), has = (f: 'projects' | 'restore') => s.config.features.includes(f)
    const finds = items.map((x, i) => ({ x, i })).filter((x) => x.x.kind === 'find')
    shelf.replaceChildren(
      ...Array.from({ length: 3 }, (_, i) => niche(finds[i]?.x, finds[i]?.i ?? -1)),
      niche(items[at('project')], at('project'), { name: 'Чужие проекты', text: has('projects') ? 'Для этой эпохи чужих проектов не нашлось.' : 'Их привезут, когда в музее появится архив проектов.' }),
      niche(items[at('restore')], at('restore'), { name: 'Реставрация', text: 'Мастер появится, когда в музее будет стол реставратора.' }))
    const again = plate('leather', 'Обновить товар', () => void game.send({ type: 'refreshShop' }), { icon: 'refresh', cls: 'again' })
    again.append(h('span', { class: 'price num' }, String(s.shop.refreshPrice), icon('coin')))
    again.toggleAttribute('disabled', !!game.core.check(s, { type: 'refreshShop' }))
    const slots = slotsOf(game, s), before = had
    had = s.finds
    counter.replaceChildren(
      h('div', { class: 'counter-purse' }, icon('purse'), h('b', { class: 'num' }, num(s.coins)), h('span', null, plural(s.coins, 'монета', 'монеты', 'монет'))),
      h('div', { class: 'own' }, h('span', { class: 'own-word' }, 'Твоя витрина'), h('div', { class: 'own-row' }, Array.from({ length: Math.max(slots, s.finds.length) }, (_, i) => {
        const id = s.finds[i]
        if (!id) return h('span', { class: 'case-cell' })
        const c = h('button', { class: `case-cell full ${find(id).rarity}${before && !before.includes(id) ? ' fresh' : ''}`, onclick: (e: Event) => desk.confirm(`Продать находку «${find(id).name}» за ${sellText(id)}?`, 'Продать', () => void game.send({ type: 'sellFind', slot: i }), e.currentTarget as HTMLElement) }, pic(`finds/${id}`))
        tip(c, () => findTip(id, { owned: s.finds, foot: `Нажми, чтобы продать за ${sellText(id)}.` }))
        return c
      }))),
      again, plate('enamel', 'Начать новую эпоху', () => void game.send({ type: 'leaveShop' }), { cls: 'leave' }))
  }
  draw()
  el.append(peek(() => el))
  return { el, draw, closable: false, done: () => game.state?.phase !== 'shop' }
}
