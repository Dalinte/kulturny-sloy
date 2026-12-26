import { icon } from '../art.ts'
import { h } from '../dom.ts'
import { stage, type Desk, type Sheet } from './sheet.ts'

/** Звёзды на вечернем небе: мерцают поверх нарисованных. */
const STARS = [[57.5, 2.1], [61.2, 5.4], [66.8, 1.6], [74.9, 3.2], [81.3, 1.4], [86.2, 5.1], [92.4, 2.6], [96.7, 6.3]] as const

/** Фасад музея: имя игры высечено на фризе, кнопки висят вывесками между колоннами. */
export function titleScreen(desk: Desk): Sheet {
  const { game } = desk, left = h('nav', { class: 'signs left' }), right = h('nav', { class: 'signs right' })
  const sign = (text: string, act: () => void, extra?: Node | false) => h('button', { class: 'sign', onclick: act }, h('span', null, text), extra)
  const el = stage('title',
    [20.5, 39.2, 60.4, 79.4].map((x, i) => h('i', { class: 'lantern', style: { left: `${x}%`, '--i': i } })), h('i', { class: 'door-light' }), STARS.map(([x, y], i) => h('i', { class: 'twinkle', style: { left: `${x}%`, top: `${y}%`, '--i': i } })), Array.from({ length: 9 }, (_, i) => h('i', { class: 'mote', style: { '--i': i, '--x': `${(i * 37) % 100}%` } })),
    h('h1', { class: 'game-name' }, 'Культурный слой'), left, right)
  function draw() {
    const { profile } = game
    left.replaceChildren(...[
      game.hasSave && sign('Продолжить', () => game.resume()),
      sign('Новый забег', () => { if (game.hasSave) desk.confirm('Прошлый забег ещё не закончен. Начать новый и забыть старый?', 'Начать новый', () => desk.go('camp'), left.lastElementChild as HTMLElement); else desk.go('camp') }),
    ].filter((x): x is HTMLButtonElement => !!x))
    right.replaceChildren(sign('Музей', () => desk.go('museum'), profile.tickets > 0 && h('b', { class: 'num sign-tickets' }, icon('ticket'), profile.tickets)), sign('Справочник', () => desk.go('catalog')), sign('Настройки', () => desk.go('pause')))
    left.dataset.n = String(left.childElementCount)
  }
  draw()
  el.classList.add('instant')
  return { el, draw, closable: false }
}
