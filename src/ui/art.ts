import type { Occupation } from '../core/types.ts'
import { h } from './dom.ts'

// Картинки интерфейса лежат в public/ui. Исходники и нарезка: art/images.
const BASE = new URL(import.meta.env.BASE_URL + 'ui/', document.baseURI).href
export const art = (path: string) => `${BASE}${path}.webp`
/** Для свойств CSS: адрес полный, поэтому не зависит от того, в каком файле лежит стиль. */
export const css = (path: string) => `url("${art(path)}")`

export const pic = (path: string, cls = '', alt = '') => h('img', { src: art(path), class: cls, alt, draggable: 'false', decoding: 'async' })
/** Значок: занятие, материал, инструмент, монета, труд и так далее. */
export const icon = (name: string, cls = '') => pic(`icons/${name}`, `ic ${cls}`)

/** Снимок модели здания или руины. Пока модели нет, на её месте стоит значок занятия. */
export function thumb(id: string, occupation: Occupation, ruin = false, cls = ''): HTMLImageElement {
  const el = pic(`thumbs/${id}${ruin ? '_ruin' : ''}`, `thumb ${cls}`)
  el.addEventListener('error', () => { el.src = art(`icons/${occupation}`); el.classList.add('no-model') }, { once: true })
  return el
}
