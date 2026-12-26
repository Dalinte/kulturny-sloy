import type { Game, HillView } from '../../app/contract.ts'
import { onSettings, set, settings } from '../../app/settings.ts'
import { ERAS } from '../../content/index.ts'
import type { GameEvent, GameState } from '../../core/types.ts'
import { h } from '../dom.ts'
import { cell, union } from '../boxes.ts'
import { buildingGlance, buildingTip, landText, terrain, terrainTip } from '../info.ts'
import { hideTip, rich, showTip, tip, type Place, type Tip, type Zone } from '../tip.ts'
import { patch, slotsOf, viewOf, type View } from '../view.ts'
import { ARRIVES, ON_DESK, PIECES, type Lessons, type Piece } from './arrive.ts'
import { createBelt, blocked, slots, useDeed } from './belt.ts'
import { createCore, sums } from './core.ts'
import { createFates, fateKnown } from './fates.ts'
import { pulse, type Ctx, type Thing } from './ctx.ts'
import { createAim, createHand, createNotices, type Confirm } from './notes.ts'
import { createFinaleTag, createPlaque } from './plaque.ts'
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
  /** Что уже рассказано. Обучение подставляет себя сюда и зовёт arrange, когда урок пришёл или ушёл. */
  lessons: Lessons
  arrange(): void
}

/** Стол археолога вокруг холма: предметы, клавиши и связь с журналом. */
export function createHud(root: HTMLElement, game: Game, hill: HillView, confirm: Confirm): Hud {
  const notices = createNotices(), aim = createAim(), hand = createHand(), core = createCore(), trays = createTrays(), belt = createBelt()
  const wheel = createWheel(confirm), plaque = createPlaque(), showcase = createShowcase(confirm)
  const fates = createFates(), things: Thing[] = [fates, showcase, core, trays, belt, wheel, createFinaleTag(), plaque, aim, hand, notices as unknown as Thing]
  const speed = h('button', { class: 'round speed', 'aria-label': 'Скорость показа' }), undo = h('button', { class: 'round undo', 'aria-label': 'Отменить' }), menu = h('button', { class: 'round menu', 'aria-label': 'Пауза' })
  const el = h('div', { class: 'hud' }, h('div', { class: 'desk' }), things.map((t) => t.el), h('div', { class: 'corner' }, undo, speed, menu),
    h('div', { class: 'finale-line', role: 'status' }, h('b', null, 'Финал'), h('span', null, 'Каждая руина ещё раз приносит славу')))
  let view: View | null = null, playingWas = false, scoring = false, before: GameState | null = null

  const ctx: Ctx = { game, hill, get state() { return game.state! }, get before() { return before ?? game.state! }, get view() { return view! }, get scoring() { return scoring }, has: (piece) => has(piece) }
  const hud: Hud = { el, covered: () => false, onPause: () => {}, onCatalog: () => {}, view: () => view, lessons: { taught: (id) => game.profile.guide.includes(id), passed: (id) => game.profile.guide.includes(id) }, arrange: () => { if (bring(false)) for (const t of things) t.draw(ctx) } }

  // ───── Учебный забег: стол собирается по одному предмету ─────
  const arrived = new Set<Piece>()
  let table = ''
  const has = (piece: Piece) => !(game.state?.config.script && settings.hints) || arrived.has(piece)
  /** Приносит на стол то, чему пришло время. atOnce: забег только что открыли, всё нужное уже лежит на месте. */
  function bring(atOnce: boolean): boolean {
    const s = game.state
    if (!s || !view || (!atOnce && (game.playing || hud.covered()))) return false
    const had = PIECES.filter(has).length
    // Подсказки выключили: стол собран целиком и обратно не разбирается, даже если их включат снова.
    for (const p of PIECES) if (!settings.hints || ARRIVES[p](s, view, hud.lessons)) arrived.add(p)
    el.classList.toggle('still', atOnce)
    for (const [p, selector] of Object.entries(ON_DESK) as [Piece, string][]) {
      const away = !has(p), was = el.classList.contains(`no-${p}`)
      el.classList.toggle(`no-${p}`, away)
      if (was && !away && !atOnce) pulse(el.querySelector(selector)!, 'arrive')
    }
    if (atOnce) requestAnimationFrame(() => el.classList.remove('still'))
    return PIECES.filter(has).length !== had
  }
  onSettings(() => hud.arrange())

  function draw() {
    const s = game.state
    el.classList.toggle('off', !s)
    if (!s || (s.phase !== 'won' && s.phase !== 'lost')) el.classList.remove('finale', 'told')
    if (!s) { view = null; return }
    // Дело закончилось: труда нет или капсула уже спрятана. Инструмент возвращается в карман.
    const tool = !game.playing && game.hand?.kind === 'tool' && game.hand.tool !== 'restore' ? game.hand.tool : null
    if (tool && view && blocked(ctx, tool)) return game.take(null)
    // Пока журнал идёт, числа меняют события, а не новое состояние.
    if (!view || !game.playing) view = viewOf(game, s)
    if (!game.playing) { scoring = false; before = s }
    if (table !== s.config.seed) { table = s.config.seed; arrived.clear(); bring(true) }
    el.classList.toggle('playing', game.playing)
    el.classList.toggle('scoring', scoring)
    el.classList.toggle('layers-open', game.layersOpen)
    // Между эпохами холм открыт только ради реставрации: лотки и пояс не нужны.
    el.classList.toggle('aside', s.phase !== 'build' && !game.playing)
    for (const t of things) t.draw(ctx)
    undo.toggleAttribute('disabled', !game.canUndo)
    if (game.playing && !playingWas) { confirm.close(); stopLook(); hideTip() }
    playingWas = game.playing
  }
  game.on('change', draw)
  game.on('journal', ({ event, skipped }: { event: GameEvent; skipped: boolean }) => {
    if (!view) return
    if (event.type === 'generationEnded') { scoring = true; draw() }
    // Финал забега: холм раздвигается сам, стол уходит вниз и открывает все города. Табличка славы остаётся, в ней бегут цифры.
    if ((event.type === 'finaleScored' || (event.type === 'layerSettled' && event.era === game.state!.epochs)) && !el.classList.contains('finale')) {
      el.classList.add('finale')
      // Строка успевает сказать, откуда придёт слава, и уходит: под ней числа дальнего ряда.
      setTimeout(() => el.classList.add('told'), 1300)
    }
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

  // Здание или рельеф под мышью с пустыми руками: карточка с расчётом. Слои раздвинуты: короткая карточка сбоку от холма.
  let look = 0, seen = '', fresh = -1
  // Здание только что встало под мышью: карточка не закрывает его, пока мышь не уйдёт и не вернётся.
  game.on('did', (action) => { if (action === 'built' || action === 'upgraded') fresh = game.aim && 'plot' in game.aim ? game.aim.plot : -1 })
  const stopLook = () => { clearTimeout(look); seen = ''; hideTip(hud) }
  /** Что карточка не должна закрыть: само здание, его соседей и срез под ним, а при раздвинутых слоях весь холм. Потом предметы стола. */
  function zones(at: number): Zone[] {
    const s = game.state!, out: Zone[] = [], open = game.layersOpen, col = at % s.width, row = Math.floor(at / s.width)
    const add = (p: Place | null, cost: number) => { if (p?.w && p.h) out.push({ x: p.x, y: p.y, w: p.w, h: p.h, cost }) }
    const homes = s.plots.map((_, plot) => hill.place({ at: 'building', plot })), layers = ERAS.filter((e) => e.era <= s.epoch).map((e) => hill.place({ at: 'layer', era: e.era }))
    const whole = union([...homes, ...layers])
    add(whole, open ? 9 : 0.3)
    // Раздвинутый холм читают слева направо: карточка ждёт справа от него.
    if (open && whole) add({ x: 0, y: 0, w: whole.x, h: innerHeight }, 0.8)
    else {
      add(homes[at] ?? cell(hill, s, at), 16)
      const wide = game.core.rule(s, 'diagonal') > 0
      homes.forEach((p, i) => { const dx = Math.abs((i % s.width) - col), dy = Math.abs(Math.floor(i / s.width) - row); if (dx + dy === 1 || (wide && dx === 1 && dy === 1)) add(p, s.plots[i]!.building ? 8 : 1.5) })
      add(union(layers.map((p) => p && { x: p.x + ((p.w ?? 0) * col) / s.width, y: p.y, w: (p.w ?? 0) / s.width, h: p.h })), 5)
    }
    for (const [name, cost] of [['.plaque', 5], ['.finale-tag.on', 5], ['.core-tube', 4], ['.core', 1.5], ['.doom', 3], ['.summon.on', 2], ['.wheel', 3], ['.corner', 2], ['.case.on', 1], ['.trays', 1], ['.belt', 1]] as const) {
      const r = el.querySelector(name)?.getBoundingClientRect()
      if (r) add({ x: r.x, y: r.y, w: r.width, h: r.height }, cost)
    }
    return out
  }
  game.on('change', () => {
    const at = game.aim && 'plot' in game.aim ? game.aim.plot : -1, plot = game.state?.plots[at], b = plot?.building, open = game.layersOpen, land = plot?.terrain, strike = at >= 0 && game.state?.doom.plot === at, key = `${at}/${open}/${b?.uid}`
    if (at !== fresh) fresh = -1
    if (at === fresh || (!b && ((!land && !strike) || open)) || game.hand || game.playing || hud.covered()) { if (seen) stopLook(); return }
    if (seen === key) return
    stopLook()
    seen = key
    look = window.setTimeout(() => {
      // Пустой участок с рельефом: имя и действие.
      if (!b) {
        const place = game.state && cell(hill, game.state, at)
        if (place) showTip(strike ? { title: 'Сюда упадёт метеорит', text: `Столбец исчезнет вместе с руинами, и укрепление его не спасёт. Останется кратер.${land ? `\n${terrain(land).name}. ${landText(land)}` : ''}` } : terrainTip(land!), place, hud, zones(at))
        return
      }
      const place = hill.place({ at: 'building', plot: at }), row = game.city.find((x) => x.plot === at)
      if (!place || !game.state) return
      const fate = fateKnown(ctx) ? game.fates?.before[at] : undefined, t = buildingTip(b.id, { star: b.star, under: has('core'), fate }), card: Tip = open
        ? buildingGlance(b.id, b.star, row, fate)
        : { ...t, body: (found) => h('div', null, t.body!(found), strike && h('p', { class: 'strike' }, 'Сюда упадёт метеорит.'), row && sums(row, ctx), land && h('p', null, h('b', null, `${terrain(land).name}. `), rich(landText(land), found)), b.cursed && h('p', null, 'Дом проклят: славы не приносит, но соседям помогает.')) }
      showTip(card, place, hud, zones(at))
    }, open ? 760 : 480)
  })

  // Мышь на карточке катастрофы: над каждым домом видно, что его ждёт.
  const doom = wheel.el.querySelector<HTMLElement>('.doom')!
  for (const [kind, on] of [['pointerenter', true], ['pointerleave', false], ['focus', true], ['blur', false]] as const) doom.addEventListener(kind, () => fates.watch(on))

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
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') { if (!e.repeat && has('core')) game.openLayers(true); return }
    // Игрок только подсматривает за холмом с экрана выбора: дела ждут, пока он не вернётся.
    if (e.repeat || root.querySelector('.peek')) return
    if (/^Digit[1-9]$/.test(e.code)) { const i = Number(e.code.slice(5)) - 1; if (view?.trays[i] && !game.playing) game.take({ kind: 'tray', tray: i }); return }
    // Фокус снимаем: иначе пробел заодно нажмёт кнопку, по которой щёлкнули раньше.
    if (e.code === 'Space') { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); (el.querySelector('.wheel') as HTMLButtonElement).click(); return }
    if (e.code === 'KeyZ') return game.undo()
    if (e.code === 'KeyF') return nextSpeed()
    if (e.code === 'KeyC') return hud.onCatalog()
    if (e.code === 'KeyH') { if (game.state.config.features.includes('shop')) void game.send({ type: 'hire' }); return }
    const slot = has('belt') ? slots(ctx).find((s) => s.code === e.code) : undefined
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
