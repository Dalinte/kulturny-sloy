import type { HillView } from '../app/contract.ts'
import type { GameState } from '../core/types.ts'
import type { Place } from './tip.ts'

// Прямоугольники холма на экране: для рамок обучения и для подсказок, которые обходят важное.

/** Общая рамка вокруг нескольких мест. */
export function union(list: readonly (Place | null | undefined)[]): Place | null {
  const own = list.filter((p): p is Place => !!p)
  if (!own.length) return null
  const x = Math.min(...own.map((p) => p.x)), y = Math.min(...own.map((p) => p.y))
  return { x, y, w: Math.max(...own.map((p) => p.x + (p.w ?? 0))) - x, h: Math.max(...own.map((p) => p.y + (p.h ?? 0))) - y }
}
/** Клетка на земле. Коробка участка от сцены выше: в неё входит место под здание, и рамка вокруг неё выглядит как полторы клетки. */
export function cell(hill: HillView, s: GameState, plot: number): Place | null {
  const back = plot >= s.width, p = hill.place({ at: 'plot', plot }), next = hill.place({ at: 'plot', plot: back ? plot - s.width : plot + s.width })
  if (!p || !next) return p
  const low = p.y + (p.h ?? 0), deep = Math.abs(low - next.y - (next.h ?? 0)) * (back ? 1 : 0.92)
  return { x: p.x, y: low - deep, w: p.w, h: deep }
}
/** Весь верх холма. */
export const ground = (hill: HillView, s: GameState) => union(s.plots.map((_, i) => cell(hill, s, i)))
