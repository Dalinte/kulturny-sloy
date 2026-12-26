import { FINDS, FIND_SETS, PRICES } from '../../content/index.ts'
import { pic } from '../art.ts'
import { h, plural } from '../dom.ts'
import { find, findTip } from '../info.ts'
import { tip } from '../tip.ts'
import { keyed, type Ctx, type Thing } from './ctx.ts'

export const sellPrice = (id: string) => PRICES.sell[find(id).rarity]
export const sellText = (id: string) => { const n = sellPrice(id); return `${n} ${plural(n, 'монету', 'монеты', 'монет')}` }
/** Наборы, которые собраны целиком. */
export const fullSets = (finds: readonly string[]) => FIND_SETS.filter((s) => FINDS.filter((f) => f.set === s.id).every((f) => finds.includes(f.id))).map((s) => s.id)

/** Витрина с находками: пустые места видны бархатом. Щелчок предлагает продать. */
export function createShowcase(confirm: (text: string, ok: string, act: () => void, near: HTMLElement) => void): Thing {
  const row = h('div', { class: 'case-row' })
  const el = h('section', { class: 'case', 'aria-label': 'Витрина' }, pic('desk/case-left', 'case-cap'), row, pic('desk/case-right', 'case-cap'))
  let ctx: Ctx, run = ''
  /** Находки, которые уже стояли: новая падает на бархат сверху. */
  let known: Set<string> | null = null
  function cell(i: number) {
    const id = ctx.view.finds[i]
    if (!id) {
      const empty = h('div', { class: 'case-cell', tabindex: '0' })
      tip(empty, () => ({ title: 'Свободное место', text: 'Раскопай [[руина|руину]], и найденная вещь встанет сюда. С каждой эпохой витрина становится больше.' }))
      return empty
    }
    const f = find(id), whole = f.set && fullSets(ctx.view.finds).includes(f.set)
    const btn = h('button', { class: `case-cell full ${f.rarity}${whole ? ' whole' : ''}${known && !known.has(id) ? ' fresh' : ''}`, 'data-find': id, 'aria-label': f.name }, pic(`finds/${id}`))
    btn.addEventListener('click', () => {
      const shop = ctx.state.config.features.includes('shop')
      if (!ctx.game.core.check(ctx.state, { type: 'sellFind', slot: i })) confirm(shop ? `Продать находку «${f.name}» за ${sellText(id)}?` : `Убрать из витрины находку «${f.name}»?`, shop ? 'Продать' : 'Убрать', () => void ctx.game.send({ type: 'sellFind', slot: i }), btn)
    })
    tip(btn, () => findTip(id, { owned: ctx.view.finds, foot: ctx.state.config.features.includes('shop') ? `Нажми, чтобы продать за ${sellText(id)}.` : undefined }))
    return btn
  }
  return {
    el,
    draw(c) {
      ctx = c
      const n = Math.max(c.view.slots, c.view.finds.length)
      el.classList.toggle('on', n > 0)
      if (run !== c.state.config.seed) { run = c.state.config.seed; known = null }
      keyed(row, JSON.stringify([run, c.view.finds, n]), () => { const cells = Array.from({ length: n }, (_, i) => cell(i)); known = new Set(c.view.finds); return cells })
    },
  }
}
