import { settings } from '../../app/settings.ts'
import type { GameEvent } from '../../core/types.ts'
import { icon, pic } from '../art.ts'
import { h, num } from '../dom.ts'
import { doom, doomSigns, era } from '../info.ts'
import { SIDE_NAME, disc } from '../hud/wheel.ts'
import type { Sheet } from './sheet.ts'

/** Начало эпохи: колесо поворачивается, видны цель, катастрофа и набеги. Гаснет само, щелчок торопит. signs: игрок уже знает о звёздах. */
export function epochScreen(e: Extract<GameEvent, { type: 'epochStarted' }>, newcomer: boolean, signs: boolean, close: () => void): Sheet {
  const wheel = h('div', { class: 'big-wheel' }), d = doom(e.doom.id), info = era(e.epoch)
  const el = h('div', { class: 'epoch-screen', onclick: () => close() },
    wheel, h('div', { class: 'epoch-pointer' }),
    h('div', { class: 'epoch-card' },
      h('h1', null, info.name),
      h('div', { class: 'epoch-row' }, icon('glory'), h('p', null, 'Набери ', h('b', { class: 'num' }, num(e.goal)), ' славы до катастрофы')),
      h('div', { class: 'epoch-row' }, pic(`dooms/${e.doom.id}`, 'epoch-doom'), h('div', null, h('p', null, 'Эпоху закончит ', h('b', null, d.name.toLowerCase())), signs && doomSigns(e.doom.id, true))),
      e.raids.length > 0 && h('div', { class: 'epoch-row' }, icon('raid'), h('p', null, 'Набеги придут ', e.raids.map((r) => `${r.sides.map((s) => SIDE_NAME[s]).join(' и ')} в поколении ${r.generation}`).join(', '))),
      info.work && h('div', { class: 'epoch-row' }, icon(info.work), h('p', null, h('b', null, `${info.workName}. `), info.workText))),
    h('p', { class: 'epoch-skip' }, 'Нажми, чтобы начать'))
  // Колесо стоит на прошлой эпохе и поворачивается к новой.
  wheel.append(disc(Math.max(1, e.epoch - 1)))
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const now = disc(e.epoch), old = wheel.firstElementChild as HTMLElement
    old.style.setProperty('--turn', now.style.getPropertyValue('--turn'))
    old.querySelectorAll('.wheel-sign').forEach((s, i) => { s.className = now.querySelectorAll('.wheel-sign')[i]!.className })
  }))
  // Новичок успевает прочитать цель, опытный игрок не ждёт.
  const timer = window.setTimeout(close, (newcomer ? 7000 : 3000) / Math.min(2, settings.speed))
  el.addEventListener('keydown', (x) => { if (x.code === 'Space' || x.code === 'Enter') { x.preventDefault(); close() } })
  return { el, closable: true, onClose: () => clearTimeout(timer) }
}
