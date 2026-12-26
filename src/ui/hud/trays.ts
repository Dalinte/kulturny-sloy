import { icon, pic, thumb } from '../art.ts'
import { h, plural } from '../dom.ts'
import { building, buildingTip } from '../info.ts'
import { MATERIALS, OCCUPATIONS } from '../../content/index.ts'
import type { Gift } from '../../core/types.ts'
import { tip, type Zone } from '../tip.ts'
import type { Ctx, Thing } from './ctx.ts'

export const GIFT_ICON: Record<Gift['kind'], string> = { coins: 'coin', labor: 'labor', star: 'star', find: 'gift' }
export function giftText(g: Gift): string {
  if (g.kind === 'coins') return `${g.n} ${plural(g.n, 'монета', 'монеты', 'монет')}`
  if (g.kind === 'labor') return g.n === 1 ? 'единица труда' : `${g.n} ${plural(g.n, 'единица', 'единицы', 'единиц')} труда`
  if (g.kind === 'star') return 'звезда этому зданию'
  return 'находка на выбор'
}

/** Лотки с моделями: выбрать можно щелчком, клавишей или перетащить на холм. */
export function createTrays(): Thing {
  const el = h('section', { class: 'trays', 'aria-label': 'Лотки' })
  let ctx: Ctx, key = '', deal = 0

  function tray(i: number) {
    const t = ctx.view.trays[i]
    if (!t) return h('div', { class: 'tray empty', style: { '--i': i } }, pic('desk/tray', 'tray-box'))
    const b = building(t.id)
    const btn = h('button', { class: 'tray', 'data-tray': i, style: { '--i': i }, 'aria-label': `${b.name}, сила ${b.power}, ${OCCUPATIONS[b.occupation].name}, ${MATERIALS[b.material].name}` },
      pic('desk/tray', 'tray-box'), thumb(b.id, false, 'tray-model'),
      h('span', { class: 'tray-tag' }, h('span', { class: `tray-name${b.name.length > 16 ? ' long' : ''}` }, b.name), h('span', { class: 'tray-meta' }, h('span', { class: 'tray-power num' }, icon('power'), b.power), icon(b.occupation), icon(b.material), b.buries && icon('layers', 'buries'))),
      h('kbd', { class: 'tray-key' }, i + 1),
      t.gift && h('span', { class: `tray-gift ${t.gift.kind}` }, icon(GIFT_ICON[t.gift.kind]), t.gift.kind !== 'star' && h('b', { class: 'num' }, t.gift.n)),
      h('span', { class: 'tray-up' }, icon('star'), 'Можно улучшить'))
    tip(btn, () => buildingTip(t.id, { star: t.gift?.kind === 'star', under: ctx.has('core'), foot: [t.gift && `В лотке лежит дар: ${giftText(t.gift)}.`, ctx.has('star') && twin(t.id) && 'Такое же здание уже стоит в городе. Поставь на него, и оно получит звезду.'].filter(Boolean).join(' ') || undefined }), 260, () => around(btn))
    btn.addEventListener('click', (e) => { if (e.detail === 0 || !dragged) ctx.game.take({ kind: 'tray', tray: i }) })
    btn.addEventListener('pointerdown', (e) => { if (e.button === 0) grab(e, i) })
    return btn
  }
  /** Карточка лотка не ложится на соседние лотки, пояс и табло: ей остаётся место над холмом. */
  const around = (own: HTMLElement): Zone[] => [...document.querySelectorAll('.tray[data-tray], .belt, .plaque, .wheel, .doom, .core-tube, .core-legends.on')].map((e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, cost: e === own ? 16 : e.classList.contains('tray') ? 9 : 5 } })
  const twin = (id: string) => ctx.state.plots.some((p) => p.building?.id === id && !p.building.star)

  /** Длинное имя сжимаем до ширины бумаги на бирке: мельче 13 пикселей буквы делать нельзя. */
  function fitNames() {
    for (const name of el.querySelectorAll<HTMLElement>('.tray-name')) {
      const room = name.parentElement!.clientWidth * 0.85, width = name.offsetWidth
      name.style.transform = width > room ? `scaleX(${Math.max(0.72, room / width).toFixed(3)})` : ''
    }
  }
  addEventListener('resize', fitNames)
  void document.fonts.ready.then(fitNames)

  // Перетаскивание: потянул лоток на холм и отпустил над участком.
  let dragged = false
  function grab(down: PointerEvent, i: number) {
    dragged = false
    const move = (e: PointerEvent) => {
      if (dragged || Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) < 12) return
      dragged = true
      const hand = ctx.game.hand
      if (!(hand?.kind === 'tray' && hand.tray === i)) ctx.game.take({ kind: 'tray', tray: i })
    }
    const up = (e: PointerEvent) => {
      removeEventListener('pointermove', move)
      removeEventListener('pointerup', up)
      if (!dragged) return
      setTimeout(() => { dragged = false }, 0)
      const over = document.elementFromPoint(e.clientX, e.clientY), aim = ctx.game.aim
      if (over instanceof HTMLCanvasElement && aim) ctx.game.click(aim)
    }
    addEventListener('pointermove', move)
    addEventListener('pointerup', up)
  }

  return {
    el,
    draw(c) {
      ctx = c
      const { view, game } = c, count = Math.max(view.trays.length, view.built ? 3 : 0)
      const now = JSON.stringify([c.state.config.seed, view.trays, count])
      if (now !== key) {
        key = now
        el.style.setProperty('--n', String(Math.max(3, count)))
        el.dataset.n = String(count)
        el.replaceChildren(...Array.from({ length: count }, (_, i) => tray(i)))
        fitNames()
      }
      const hand = game.hand
      for (const btn of el.querySelectorAll<HTMLElement>('[data-tray]')) {
        const i = Number(btn.dataset.tray), on = hand?.kind === 'tray' && hand.tray === i
        btn.setAttribute('aria-pressed', String(on))
        btn.classList.toggle('twin', c.has('star') && twin(view.trays[i]!.id))
      }
      el.classList.toggle('built', view.built)
    },
    event(e, c, skipped) {
      if (e.type !== 'offered' || skipped) return
      deal++
      el.classList.remove('deal')
      this.draw(c)
      void el.offsetWidth
      el.classList.add('deal')
      const n = deal
      setTimeout(() => { if (n === deal) el.classList.remove('deal') }, 900)
    },
  }
}
