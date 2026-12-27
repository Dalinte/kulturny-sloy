import { css } from './art.ts'
import { h } from './dom.ts'

const LAMPS = [20.5, 39.2, 60.4, 79.4]

/**
 * Музей ещё закрыт: фасад тёмный, и фонари загораются по одному, пока грузятся модели.
 * Зови до createHill. createUi сам уберёт этот экран, когда покажет настоящий фасад или холм.
 */
export function showLoading(root: HTMLElement, files = 6) {
  const lamps = LAMPS.map((x, i) => h('i', { class: 'lantern', style: { left: `${x}%`, '--i': i } }))
  const el = h('div', { class: 'loading', role: 'status' }, h('div', { class: 'stage title', style: { '--picture': css('screens/title') } }, h('i', { class: 'door-light' }), lamps, h('h1', { class: 'game-name' }, 'Культурный слой'), h('p', { class: 'loading-word' }, 'Зажигаем фонари')))
  let done = 0
  const paint = () => { el.style.setProperty('--k', String(Math.min(1, done / files))); lamps.forEach((l, i) => l.classList.toggle('lit', done / files >= (i + 1) / (LAMPS.length + 1))) }
  // Сколько моделей уже приехало, говорит сам браузер: сцене об этом экране знать не нужно.
  const watch = new PerformanceObserver((list) => { done += list.getEntries().filter((e) => e.name.endsWith('.glb')).length; paint(); if (done >= files) watch.disconnect() })
  watch.observe({ type: 'resource', buffered: true })
  paint()
  root.append(el)
  return el
}
/** Свет зажёгся: тёмный фасад растворяется в настоящем. */
export function hideLoading(root: HTMLElement) {
  const el = root.querySelector<HTMLElement>('.loading')
  if (!el) return
  el.classList.add('open')
  setTimeout(() => el.remove(), 700)
}

const TROUBLES = {
  graphics: { title: 'Браузер не смог включить трёхмерную графику', text: 'Включи аппаратное ускорение в настройках браузера и обнови страницу. Если не поможет, открой игру в другом браузере.' },
  files: { title: 'Не все экспонаты доехали до музея', text: 'Проверь соединение с интернетом и обнови страницу.' },
}
/** Игра не загрузилась: вместо вечного ожидания говорим, что случилось и что делать. */
export function showTrouble(root: HTMLElement, what: keyof typeof TROUBLES) {
  const el = root.querySelector<HTMLElement>('.loading'), { title, text } = TROUBLES[what]
  if (!el) return
  el.querySelector('.loading-word')?.remove()
  el.append(h('div', { class: 'trouble slab', role: 'alert' }, h('h2', null, title), h('p', null, text), h('button', { class: 'plate enamel', onclick: () => location.reload() }, 'Обновить страницу')))
  el.querySelector('button')!.focus()
}
