import type { Game, HillView } from '../../app/contract.ts'
import { settings, set } from '../../app/settings.ts'
import type { GameEvent, GameState } from '../../core/types.ts'
import { h } from '../dom.ts'
import { buildingTip } from '../info.ts'
import { hideTip, showTip, tip } from '../tip.ts'
import { patch, slotsOf, viewOf, type View } from '../view.ts'
import { createBelt, blocked, slots, useDeed } from './belt.ts'
import { createCore, sums } from './core.ts'
import { pulse, type Ctx, type Thing } from './ctx.ts'
import { createAim, createHand, createNotices, type Confirm } from './notes.ts'
import { createPlaque } from './plaque.ts'
import { createShowcase } from './showcase.ts'
import { createTrays } from './trays.ts'
import { createWheel } from './wheel.ts'

export interface Hud {
  el: HTMLElement
  /** Экран закрывает стол: клавиши холма молчат. */
  covered: () => boolean
  onPause: () => void
  onCatalog: () => void
  view(): View | null
}

/** Стол археолога вокруг холма: предметы, клавиши и связь с журналом. */
export function createHud(root: HTMLElement, game: Game, hill: HillView, confirm: Confirm): Hud {
  const notices = createNotices(), aim = createAim(), hand = createHand(), core = createCore(), trays = createTrays(), belt = createBelt()
  const wheel = createWheel(confirm), plaque = createPlaque(), showcase = createShowcase(confirm)
  const things: Thing[] = [showcase, core, trays, belt, wheel, plaque, aim, hand, notices as unknown as Thing]
  const speed = h('button', { class: 'round speed', 'aria-label': 'Скорость показа' }), undo = h('button', { class: 'round undo', 'aria-label': 'Отменить' }), menu = h('button', { class: 'round menu', 'aria-label': 'Пауза' })
  const el = h('div', { class: 'hud' }, h('div', { class: 'desk' }), things.map((t) => t.el), h('div', { class: 'corner' }, undo, speed, menu))
  let view: View | null = null, playingWas = false, scoring = false, before: GameState | null = null

  const ctx: Ctx = { game, hill, get state() { return game.state! }, get before() { return before ?? game.state! }, get view() { return view! }, get scoring() { return scoring } }
  const hud: Hud = { el, covered: () => false, onPause: () => {}, onCatalog: () => {}, view: () => view }

  function draw() {
    const s = game.state
    el.classList.toggle('off', !s)
    if (!s) { view = null; return }
    // Дело закончилось: труда нет или капсула уже спрятана. Инструмент возвращается в карман.
    const tool = !game.playing && game.hand?.kind === 'tool' && game.hand.tool !== 'restore' ? game.hand.tool : null
    if (tool && view && blocked(ctx, tool)) return game.take(null)
    // Пока журнал идёт, числа меняют события, а не новое состояние.
    if (!view || !game.playing) view = viewOf(game, s)
    if (!game.playing) { scoring = false; before = s }
    el.classList.toggle('playing', game.playing)
    el.classList.toggle('scoring', scoring)
    el.classList.toggle('layers-open', game.layersOpen)
    // Между эпохами холм открыт только ради реставрации: лотки и пояс не нужны.
    el.classList.toggle('aside', s.phase !== 'build' && !game.playing)
    for (const t of things) t.draw(ctx)
    undo.toggleAttribute('disabled', !game.canUndo)
    if (game.playing && !playingWas) { confirm.close(); stopLook() }
    playingWas = game.playing
  }
  game.on('change', draw)
  game.on('journal', ({ event, skipped }: { event: GameEvent; skipped: boolean }) => {
    if (!view) return
    if (event.type === 'generationEnded') { scoring = true; draw() }
    const changed = patch(view, event)
    if (event.type === 'epochStarted') view.slots = slotsOf(game, game.state!)
    if (changed && event.type !== 'scored') for (const t of things) if (t !== plaque) t.draw(ctx)
    if (event.type === 'epochStarted') plaque.draw(ctx)
    for (const t of things) t.event?.(event, ctx, skipped)
  })
  game.on('refused', ({ reason }) => {
    pulse(aim.el, 'no')
    if (reason === 'noLabor') { const l = belt.el.querySelector('.belt-labor'); if (l) pulse(l, 'no') }
    if (reason === 'noCoins') { const l = belt.el.querySelector('.purse-coins'); if (l) pulse(l, 'no') }
  })

  // Здание под мышью с пустыми руками: карточка с расчётом.
  let look = 0, seen = -1
  const stopLook = () => { clearTimeout(look); seen = -1; hideTip(hud) }
  game.on('change', () => {
    const at = game.aim && 'plot' in game.aim ? game.aim.plot : -1, b = at >= 0 ? game.state?.plots[at]?.building : null
    if (!b || game.hand || game.playing || hud.covered()) { if (seen >= 0) stopLook(); return }
    if (seen === at) return
    stopLook()
    seen = at
    look = window.setTimeout(() => {
      const place = hill.place({ at: 'plot', plot: at }), row = game.city.find((x) => x.plot === at)
      if (!place || !game.state) return
      const t = buildingTip(b.id, { star: b.star })
      showTip({ ...t, kind: 'building', body: (found) => h('div', null, t.body!(found), row && sums(row, ctx), b.cursed && h('p', null, 'Дом проклят: славы не приносит, но соседям помогает.')) }, place, hud)
    }, 480)
  })

  // ───── Клавиши ─────
  undo.addEventListener('click', () => game.undo())
  tip(undo, () => ({ title: 'Отменить', text: 'Возвращает холм на шаг назад. Раскоп, новые лотки и конец поколения отменить нельзя.', foot: 'Клавиша Z' }))
  tip(speed, () => ({ title: 'Скорость показа', text: 'Ускоряет подсчёт славы и катастрофы.', foot: 'Клавиша F' }))
  tip(menu, () => ({ title: 'Пауза', foot: 'Клавиша Esc' }))
  const nextSpeed = () => set({ speed: settings.speed === 1 ? 2 : settings.speed === 2 ? 4 : 1 })
  speed.addEventListener('click', nextSpeed)
  menu.addEventListener('click', () => hud.onPause())
  addEventListener('contextmenu', (e) => { if (game.state) { e.preventDefault(); game.take(null) } })
  addEventListener('keydown', (e) => {
    if (!game.state || hud.covered() || confirm.open || e.ctrlKey || e.metaKey || e.altKey) return
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') { if (!e.repeat) game.openLayers(true); return }
    // Игрок только подсматривает за холмом с экрана выбора: дела ждут, пока он не вернётся.
    if (e.repeat || root.querySelector('.peek')) return
    if (/^Digit[1-9]$/.test(e.code)) { const i = Number(e.code.slice(5)) - 1; if (view?.trays[i] && !game.playing) game.take({ kind: 'tray', tray: i }); return }
    // Фокус снимаем: иначе пробел заодно нажмёт кнопку, по которой щёлкнули раньше.
    if (e.code === 'Space') { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); (el.querySelector('.wheel') as HTMLButtonElement).click(); return }
    if (e.code === 'KeyZ') return game.undo()
    if (e.code === 'KeyF') return nextSpeed()
    if (e.code === 'KeyC') return hud.onCatalog()
    if (e.code === 'KeyH') { if (game.state.config.features.includes('shop')) void game.send({ type: 'hire' }); return }
    const slot = slots(ctx).find((s) => s.code === e.code)
    if (slot && !game.playing) { const no = blocked(ctx, slot.deed); if (no) (el.querySelector(`[data-deed="${slot.deed}"]`) as HTMLElement).click(); else useDeed(ctx, slot.deed) }
  })
  addEventListener('keyup', (e) => { if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') game.openLayers(false) })
  addEventListener('blur', () => { if (game.layersOpen) game.openLayers(false) })
  // Esc сначала кладёт здание обратно, и только потом открывает паузу.
  addEventListener('keydown', (e) => { if (e.code === 'Escape' && game.state && game.hand && !hud.covered()) { e.preventDefault(); game.take(null) } }, true)

  root.append(el)
  draw()
  return hud
}
