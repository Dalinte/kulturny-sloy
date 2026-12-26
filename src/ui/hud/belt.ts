import { ERAS, HIRE, REFUSALS } from '../../content/index.ts'
import type { Tool } from '../../app/contract.ts'
import type { Command, GameState, Refusal } from '../../core/types.ts'
import { icon, pic } from '../art.ts'
import { h, num, plural } from '../dom.ts'
import { tip } from '../tip.ts'
import { keyed, pulse, type Ctx, type Thing } from './ctx.ts'

type Deed = Exclude<Tool, 'restore'> | 'refresh'
interface Slot { deed: Deed; key: string; code: string; name: string; text: string }
const COMMON: readonly Slot[] = [
  { deed: 'dig', key: 'Q', code: 'KeyQ', name: 'Раскопать', text: 'Достаёт верхнюю [[руина|руину]] свободного участка и меняет её на [[находка|находку]]. Руина исчезает.' },
  { deed: 'move', key: 'W', code: 'KeyW', name: 'Перенести', text: 'Переставляет здание на любой свободный участок. [[рост|Рост]] и [[звезда]] едут вместе с ним.' },
  { deed: 'refresh', key: 'E', code: 'KeyE', name: 'Обновить', text: 'Меняет все здания в лотках на новые.' },
  { deed: 'fortify', key: 'R', code: 'KeyR', name: 'Укрепить', text: 'Обносит здание лесами. Ему не страшны набег и катастрофа.' },
]
const CAPSULE: Slot = { deed: 'capsule', key: 'Y', code: 'KeyY', name: 'Капсула', text: 'Прячет в здании капсулу времени. Она добавит [[звезда|звезду]] его [[руина|руине]] или спасёт дом, который погиб бы. Капсула одна на эпоху.' }
const WORK_NAME = { wall: 'Стена', station: 'Станция', shaft: 'Шахта' } as const

export function slots(c: Ctx): Slot[] {
  const work = ERAS[c.view.epoch - 1]!
  return [...COMMON.filter((s) => (s.deed !== 'dig' && s.deed !== 'fortify') || c.has(s.deed)), ...(c.state.config.features.includes('capsule') ? [CAPSULE] : []),
    ...(work.work && c.has('work') ? [{ deed: work.work, key: 'T', code: 'KeyT', name: WORK_NAME[work.work], text: work.workText! }] : [])]
}

/** Ответ зависит только от состояния, а спрашивают его на каждое движение мыши. */
const answers = new WeakMap<GameState, Map<Deed, Refusal | null>>()
/** Почему дело сейчас недоступно, если участок ещё не выбран. */
export function blocked(c: Ctx, deed: Deed): Refusal | null {
  const known = answers.get(c.state) ?? new Map<Deed, Refusal | null>()
  answers.set(c.state, known)
  if (!known.has(deed)) known.set(deed, reason(c, deed))
  return known.get(deed)!
}
function reason(c: Ctx, deed: Deed): Refusal | null {
  const { game, state } = c, plots = state.plots.map((_, i) => i)
  if (deed === 'refresh') return game.core.check(state, { type: 'refresh' })
  const all: Command[] = deed === 'wall' ? (['back', 'right', 'front', 'left'] as const).map((side) => ({ type: 'wall', side }))
    : deed === 'move' ? plots.flatMap((from) => (state.plots[from]!.building ? plots.filter((to) => !state.plots[to]!.building).slice(0, 1).map((to): Command => ({ type: 'move', from, to })) : []))
      : plots.map((plot) => ({ type: deed, plot }))
  const reasons = all.map((x) => game.core.check(state, x))
  if (reasons.includes(null)) return null
  // Самая полезная причина: сначала труд и время, потом всё остальное.
  return (['wrongPhase', 'chooseFindFirst', 'noLabor', 'tooEarly', 'alreadyDone', 'noRuin', 'plotEmpty', 'plotTaken'] as const).find((r) => reasons.includes(r)) ?? reasons[0] ?? 'badIndex'
}

/** Почему дело недоступно, словами самого дела. */
const WHY: Partial<Record<Deed, Partial<Record<Refusal, string>>>> = {
  dig: { noRuin: 'Под холмом пока нет руин.', buildingAbove: 'Все руины лежат под зданиями. Освободи участок.' },
  move: { badIndex: 'Переносить пока нечего.', plotTaken: 'На холме нет свободных участков.' },
  fortify: { plotEmpty: 'Укреплять пока нечего.', alreadyDone: 'Все здания уже укреплены.' },
  capsule: { plotEmpty: 'Прятать капсулу пока негде.', alreadyDone: 'Капсула этой эпохи уже спрятана.' },
  wall: { alreadyDone: 'Стены стоят со всех сторон.' }, station: { plotEmpty: 'Станции пока негде встать.', alreadyDone: 'Станции стоят у всех зданий.' }, shaft: { noRuin: 'Под холмом пока нет руин.', alreadyDone: 'Шахты пробиты везде, где есть руины.' },
}
const why = (deed: Deed, no: Refusal) => WHY[deed]?.[no] ?? REFUSALS[no]

export function useDeed(c: Ctx, deed: Deed) {
  if (deed === 'refresh') void c.game.send({ type: 'refresh' })
  else c.game.take({ kind: 'tool', tool: deed })
}

/** Пояс с инструментами: слева труд, в петлях дела, справа кошелёк. */
export function createBelt(): Thing {
  const labor = h('div', { class: 'belt-labor', tabindex: '0' }), pockets = h('div', { class: 'belt-pockets' })
  const coins = h('span', { class: 'purse-coins', tabindex: '0' }), price = h('span', { class: 'hire-price num' })
  const hire = h('button', { class: 'plate enamel hire' }, h('span', { class: 'hire-word' }, 'Нанять рабочих'), h('span', { class: 'hire-deal' }, h('span', { class: 'hire-gain num' }, '+1', icon('labor')), 'за', price, h('kbd', null, 'H')))
  const purse = h('div', { class: 'purse' }, coins, hire)
  const el = h('section', { class: 'belt', 'aria-label': 'Пояс с инструментами' }, labor, pockets, purse)
  let ctx: Ctx, key = '', shownCoins = -1

  hire.addEventListener('click', () => void ctx.game.send({ type: 'hire' }))
  tip(labor, () => ({ title: 'Труд', text: 'Уходит на раскопки, переносы и другие дела. К следующему поколению остаток сгорает.', foot: ctx.state.config.features.includes('shop') && ctx.game.core.rule(ctx.state, 'laborCoins') > 0 ? 'Останется хотя бы одна единица, и город получит монету.' : undefined }))
  tip(coins, () => ({ title: 'Кошелёк', text: 'На монеты можно нанять рабочих сразу или купить вещи у антиквара между эпохами.' }))
  tip(hire, () => { const no = ctx.game.core.check(ctx.state, { type: 'hire' }), n = ctx.game.core.hirePrice(ctx.state); return { title: 'Нанять рабочих', text: no ? REFUSALS[no] : `Плата ${n} ${plural(n, 'монета', 'монеты', 'монет')}. Город сразу получит единицу [[труд|труда]]. Каждый наём дороже прошлого на монету, а в новом поколении цена снова станет ${HIRE.price}.`, foot: 'Клавиша H' } })

  function pocket(s: Slot) {
    const btn = h('button', { class: 'pocket', 'data-deed': s.deed }, pic('desk/pocket', 'pocket-back'), icon(s.deed, 'pocket-tool'), pic('desk/pocket-front', 'pocket-front'), h('span', { class: 'pocket-name' }, s.name), h('span', { class: 'pocket-cost' }), h('kbd', null, s.key))
    btn.addEventListener('click', () => {
      const no = blocked(ctx, s.deed)
      if (no) { pulse(btn, 'no'); if (no === 'noLabor') pulse(labor, 'no'); return }
      useDeed(ctx, s.deed)
    })
    tip(btn, () => {
      const no = blocked(ctx, s.deed), cost = ctx.game.core.laborCost(ctx.state, s.deed as 'dig')
      return { title: ERAS[ctx.view.epoch - 1]!.work === s.deed ? ERAS[ctx.view.epoch - 1]!.workName! : s.name, text: s.text + (no ? `\n${why(s.deed, no)}` : ''), foot: `${cost ? 'Тратит единицу труда' : 'Сейчас бесплатно'}. Клавиша ${s.key}` }
    }, 260)
    return btn
  }

  return {
    el,
    draw(c) {
      ctx = c
      const { view, game, state } = c, list = slots(c), shop = state.config.features.includes('shop')
      const now = list.map((s) => s.deed).join()
      if (now !== key) {
        // В учебном забеге новый карман пришивают на глазах.
        const had = key && state.config.script && c.has('belt') ? key.split(',') : null
        key = now
        pockets.replaceChildren(...list.map((s) => { const p = pocket(s); if (had && !had.includes(s.deed)) p.classList.add('sewn'); return p }))
      }
      for (const btn of pockets.children as unknown as HTMLElement[]) {
        const deed = btn.dataset.deed as Deed
        // Короткий показ постройки пояс не гасит, иначе он мигает после каждого щелчка.
        if (!game.playing || c.scoring) btn.setAttribute('aria-disabled', String(c.scoring || !!blocked(c, deed)))
        btn.setAttribute('aria-pressed', String(game.hand?.kind === 'tool' && game.hand.tool === deed))
        const cost = game.core.laborCost(state, deed as 'dig'), box = btn.querySelector<HTMLElement>('.pocket-cost')!
        keyed(box, String(cost), () => (cost ? [icon('labor')] : [h('i', null, 'даром')]))
      }
      keyed(labor, String(view.labor), () => [
        h('span', { class: 'belt-word' }, 'Труд'),
        h('span', { class: 'picks' }, view.labor > 5 ? [icon('labor'), h('b', { class: 'num' }, `×${view.labor}`)] : view.labor ? Array.from({ length: view.labor }, () => icon('labor')) : h('i', { class: 'spent' }, 'потрачен')),
      ])
      purse.classList.toggle('on', shop)
      if (shop) {
        if (shownCoins !== view.coins) {
          if (shownCoins >= 0) pulse(coins, view.coins > shownCoins ? 'gain' : 'loss')
          shownCoins = view.coins
          coins.replaceChildren(icon('purse', 'purse-pic'), h('b', { class: 'num' }, num(view.coins)))
        }
        const n = game.core.hirePrice(state), no = c.scoring || (!game.playing && !!game.core.check(state, { type: 'hire' }))
        keyed(price, String(n), () => [String(n), icon('coin')])
        hire.toggleAttribute('disabled', no)
      }
    },
  }
}
