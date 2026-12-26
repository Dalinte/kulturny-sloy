import { settings } from '../../app/settings.ts'
import type { GameEvent } from '../../core/types.ts'
import { icon, pic } from '../art.ts'
import { h, num } from '../dom.ts'
import { doom, doomPlace, doomSigns, era, stepLine } from '../info.ts'
import { SIDE_NAME, disc } from '../hud/wheel.ts'
import type { Sheet } from './sheet.ts'

type Raids = Extract<GameEvent, { type: 'epochStarted' }>['raids']
/** «Набеги придут справа, в поколениях 3 и 6». Если стороны разные, у каждой своё поколение. */
function raidText(raids: Raids) {
  const from = raids.map((r) => r.sides.map((s) => SIDE_NAME[s]).join(' и ')), and = (x: readonly (string | number)[]) => (x.length > 1 ? `${x.slice(0, -1).join(', ')} и ${x.at(-1)}` : `${x[0]}`)
  if (raids.length === 1) return `Набег придёт ${from[0]} в поколении ${raids[0]!.generation}`
  return new Set(from).size === 1 ? `Набеги придут ${from[0]}, в поколениях ${and(raids.map((r) => r.generation))}` : `Набеги придут ${raids.map((r, i) => `${from[i]} в поколении ${r.generation}`).join(', ')}`
}

/** Начало эпохи: колесо поворачивается, видны цель, катастрофа и набеги. Гаснет само, щелчок торопит. epochs и width: сколько у холма эпох и столбцов. step: ступень сложности. newcomer: первые забеги. signs: игрок уже знает о звёздах. */
export function epochScreen(e: Extract<GameEvent, { type: 'epochStarted' }>, o: { epochs: number; width: number; step: number; newcomer: boolean; signs: boolean }, close: () => void): Sheet {
  const wheel = h('div', { class: 'big-wheel' }), d = doom(e.doom.id), info = era(e.epoch)
  const el = h('div', { class: 'epoch-screen', onclick: () => close() },
    wheel, h('div', { class: 'epoch-pointer' }),
    h('div', { class: 'epoch-card' },
      h('h1', null, info.name),
      h('div', { class: 'epoch-row' }, icon('glory'), h('p', null, 'Набери ', h('b', { class: 'num' }, num(e.goal)), ' славы до катастрофы', o.newcomer && e.epoch === 1 && h('small', { class: 'epoch-note' }, 'Здания приносят славу в конце каждого поколения.'))),
      h('div', { class: 'epoch-row' }, pic(`dooms/${e.doom.id}`, 'epoch-doom'), h('div', null, h('p', null, 'Эпоху закончит ', h('b', null, d.name.toLowerCase())), o.signs && doomSigns(e.doom.id, true, doomPlace(e.doom, o.width)))),
      e.raids.length > 0 && h('div', { class: 'epoch-row' }, icon('raid'), h('p', null, raidText(e.raids))),
      info.work && h('div', { class: 'epoch-row' }, icon(info.work), h('p', null, h('b', null, `${info.workName}. `), info.workText)),
      o.step > 0 && h('div', { class: 'epoch-row' }, h('span', { class: 'step-seal on num' }, o.step), h('p', { class: 'step-line' }, stepLine(o.step)))),
    h('p', { class: 'epoch-skip' }, 'Нажми, чтобы начать'))
  // Колесо стоит на прошлой эпохе и поворачивается к новой.
  wheel.append(disc(Math.max(1, e.epoch - 1), o.epochs))
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const now = disc(e.epoch, o.epochs), old = wheel.firstElementChild as HTMLElement
    old.style.setProperty('--turn', now.style.getPropertyValue('--turn'))
    old.querySelectorAll('.wheel-sign').forEach((s, i) => { s.className = now.querySelectorAll('.wheel-sign')[i]!.className })
  }))
  // Новичок успевает прочитать цель, опытный игрок не ждёт.
  const timer = window.setTimeout(close, (o.newcomer ? 7000 : 3000) / Math.min(2, settings.speed))
  el.addEventListener('keydown', (x) => { if (x.code === 'Space' || x.code === 'Enter') { x.preventDefault(); close() } })
  return { el, closable: true, onClose: () => clearTimeout(timer) }
}
