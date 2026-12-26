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

/** Модель на снимке стоит с полями, у каждой своими. Находим её границы и растягиваем до края квадрата, низ ставим на низ. */
const fits = new Map<string, [transform: string, origin: string]>()
const probe = document.createElement('canvas')
function fit(el: HTMLImageElement) {
  let f = fits.get(el.src)
  if (!f) {
    const n = (probe.width = probe.height = 64), g = probe.getContext('2d', { willReadFrequently: true })!
    g.drawImage(el, 0, 0, n, n)
    const a = g.getImageData(0, 0, n, n).data
    let x0 = n, x1 = 0, y0 = n, y1 = 0
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (a[(y * n + x) * 4 + 3]! > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1) }
    if (x1 <= x0) return
    const cx = (x0 + x1) / 2 / n, low = y1 / n, k = Math.min(n / (x1 - x0), n / (y1 - y0), 2.2)
    f = [`translate(${((0.5 - cx) * 100).toFixed(1)}%, ${((1 - low) * 100).toFixed(1)}%) scale(${k.toFixed(3)})`, `${(cx * 100).toFixed(1)}% ${(low * 100).toFixed(1)}%`]
    fits.set(el.src, f)
  }
  el.style.transform = f[0]
  el.style.transformOrigin = f[1]
}

/** Снимок модели здания или руины. Пока модели нет, на её месте стоит значок занятия. */
export function thumb(id: string, occupation: Occupation, ruin = false, cls = ''): HTMLImageElement {
  const el = pic(`thumbs/${id}${ruin ? '_ruin' : ''}`, `thumb ${cls}`)
  const known = fits.get(el.src)
  if (known) { el.style.transform = known[0]; el.style.transformOrigin = known[1] }
  else el.addEventListener('load', () => { if (!el.classList.contains('no-model')) fit(el) }, { once: true })
  el.addEventListener('error', () => { el.src = art(`icons/${occupation}`); el.classList.add('no-model') }, { once: true })
  return el
}
