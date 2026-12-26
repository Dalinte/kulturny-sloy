import { icon } from '../art.ts'
import { h } from '../dom.ts'
import { stage, type Desk, type Sheet } from './sheet.ts'

/** Фасад музея: имя игры высечено на фризе, кнопки висят вывесками между колоннами. */
export function titleScreen(desk: Desk): Sheet {
  const { game } = desk, left = h('nav', { class: 'signs left' }), right = h('nav', { class: 'signs right' })
  const sign = (text: string, act: () => void, extra?: Node | false) => h('button', { class: 'sign', onclick: act }, h('span', null, text), extra)
  const el = stage('title',
    [20.5, 39.2, 60.4, 79.4].map((x, i) => h('i', { class: 'lantern', style: { left: `${x}%`, '--i': i } })), h('i', { class: 'door-light' }),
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
