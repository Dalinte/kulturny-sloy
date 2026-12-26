import { h } from './dom.ts'

// Подсказка по наведению. Термины в тексте пишутся как [[звон]] и через полсекунды раскрываются карточками рядом:
// игроку не надо ловить мышью вложенные подсказки.
export interface Tip {
  title?: string
  text?: string
  /** Готовая разметка между заголовком и текстом: числа, теги, картинка. В found складывай термины из rich(). */
  body?: (found: Set<string>) => Node
  /** Вид предмета и эпоха: от них зависит оформление бирки. */
  kind?: string
  era?: number
  /** Мелкая строка внизу: клавиша или цена. */
  foot?: string
  /** false: без карточек с терминами, подсказка нужна короткой. */
  terms?: false
}
export type Place = { x: number; y: number; w?: number; h?: number }
/** Место, которое подсказка старается не закрыть. cost это его важность: 1 обычный предмет стола, больше 5 закрывать нельзя. */
export interface Zone { x: number; y: number; w: number; h: number; cost: number }

const terms = new Map<string, { title: string; text: string }>()
/** Словарь терминов: ключ это слово в скобках [[...]]. Форма слова задаётся так: [[звон|звона]]. */
export function defineTerms(list: Record<string, { title: string; text: string }>) { for (const [k, v] of Object.entries(list)) terms.set(k, v) }

/** Подсказка с одним термином из словаря. */
export const termTip = (key: string): Tip => ({ ...terms.get(key) })

/** Объясняет термины из текста, который игрок уже видит. null, если объяснять нечего. */
export function termsTip(text: string): Tip | null {
  const keys = [...new Set([...text.matchAll(/\[\[([^\]|]+)/g)].map((m) => m[1]!))].filter((k) => terms.has(k))
  if (keys.length < 2) return keys[0] ? termTip(keys[0]) : null
  return { terms: false, body: () => h('div', null, keys.map((k) => h('p', null, h('b', null, `${terms.get(k)!.title}. `), rich(terms.get(k)!.text)))) }
}

/** Текст с терминами в узлы. found собирает встреченные термины. */
export function rich(text: string, found?: Set<string>): Node[] {
  return text.split(/(\[\[[^\]]+\]\])/).filter(Boolean).map((part) => {
    if (!part.startsWith('[[')) return document.createTextNode(part)
    const [key, shown] = part.slice(2, -2).split('|') as [string, string?]
    if (terms.has(key)) found?.add(key)
    else console.warn(`Нет термина «${key}» в словаре`)
    return h('b', { class: 'term' }, shown ?? key)
  })
}

const layer = h('div', { class: 'tips', 'aria-hidden': 'true' })
let timer = 0, watch = 0, later = 0, owner: unknown = null
/** Через столько приходят карточки терминов: сначала игрок читает саму подсказку. */
const TERMS_AFTER = 500
const GAP = 14, EDGE = 8

export interface Box { x: number; y: number; w: number; h: number }
export const meets = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
const inside = (b: Box) => b.x >= EDGE - 1 && b.y >= EDGE - 1 && b.x + b.w <= innerWidth - EDGE + 1 && b.y + b.h <= innerHeight - EDGE + 1
const clamp = (n: number, size: number, all: number) => Math.max(EDGE, Math.min(all - EDGE - size, n))
/** Урок обучения вместе с портретом: его не закрывает ни одна подсказка. */
function lesson(): Zone | null {
  const parts = [...document.querySelectorAll('.hint.on, .hint.on .hint-face')].map((e) => e.getBoundingClientRect())
  if (!parts.length) return null
  const x = Math.min(...parts.map((r) => r.left)), y = Math.min(...parts.map((r) => r.top))
  return { x: x - 6, y: y - 6, w: Math.max(...parts.map((r) => r.right)) - x + 12, h: Math.max(...parts.map((r) => r.bottom)) - y + 12, cost: 40 }
}

/** Перебирает места окна и берёт то, где закрыто меньше важного. При равных местах побеждает ближнее. */
export function free(near: Box, w: number, hgt: number, zones: readonly Zone[]): Box {
  const cx = near.x + near.w / 2, cy = near.y + near.h / 2, step = Math.max(6, innerWidth / 160), all = innerWidth * innerHeight
  let best = { x: EDGE, y: EDGE, w, h: hgt }, least = Infinity
  for (let x = EDGE; x <= Math.max(EDGE, innerWidth - w - EDGE); x += step) {
    for (let y = EDGE; y <= Math.max(EDGE, innerHeight - hgt - EDGE); y += step) {
      let cost = (Math.hypot(x + w / 2 - cx, y + hgt / 2 - cy) / innerWidth) * 6
      for (const z of zones) {
        const ox = Math.min(x + w, z.x + z.w) - Math.max(x, z.x), oy = Math.min(y + hgt, z.y + z.h) - Math.max(y, z.y)
        if (ox > 0 && oy > 0) cost += (z.cost * ox * oy * 1000) / all
      }
      if (cost < least) { least = cost; best = { x, y, w, h: hgt } }
    }
  }
  return best
}

/** Обычное место подсказки: над предметом, под ним или сбоку. Урок и край окна обходит. */
function beside(o: Box, w: number, hgt: number, hint: Zone | null): Box {
  const mx = clamp(o.x + o.w / 2 - w / 2, w, innerWidth), my = clamp(o.y + o.h / 2 - hgt / 2, hgt, innerHeight)
  const tries: Box[] = [{ x: mx, y: o.y - hgt - GAP, w, h: hgt }, { x: mx, y: o.y + o.h + GAP, w, h: hgt }, { x: o.x + o.w + GAP, y: my, w, h: hgt }, { x: o.x - w - GAP, y: my, w, h: hgt }]
  return tries.find((t) => inside(t) && !(hint && meets(t, hint))) ?? free(o, w, hgt, [...(hint ? [hint] : []), { ...o, cost: 8 }])
}

/** Карточки терминов встают рядом с подсказкой, если им есть место. Предмет, урок и важные места они не закрывают. */
function explain(keys: readonly string[], main: Box, o: Box, zones: readonly Zone[]) {
  const side = h('div', { class: 'tip-side' }, keys.map((k) => { const t = terms.get(k)!; return h('div', { class: 'tip tip-term' }, h('div', { class: 'tip-title' }, t.title), h('p', null, t.text.replace(/\[\[([^\]|]+)\|?([^\]]*)\]\]/g, (_, a, b) => b || a))) }))
  layer.append(side)
  const w = side.offsetWidth, hgt = side.offsetHeight, hint = lesson(), y = clamp(main.y, hgt, innerHeight), x = clamp(main.x, w, innerWidth), air = GAP * 0.7
  const tries: Box[] = [{ x: main.x + main.w + air, y, w, h: hgt }, { x: main.x - w - air, y, w, h: hgt }, { x, y: main.y + main.h + air, w, h: hgt }, { x, y: main.y - hgt - air, w, h: hgt }]
  const spot = tries.find((t) => inside(t) && !meets(t, o) && ![...(hint ? [hint] : []), ...zones.filter((z) => z.cost >= 3)].some((z) => meets(t, z)))
  if (!spot) return side.remove()
  side.style.left = `${Math.round(spot.x - main.x)}px`
  side.style.top = `${Math.round(spot.y - main.y)}px`
  side.classList.add('on')
}

/** Показать подсказку у точки или прямоугольника экрана. Для предметов сцены вызывай её сам и передай zones: что нельзя закрывать. */
export function showTip(tip: Tip, place: Place, by: unknown = null, zones?: readonly Zone[]) {
  owner = by
  // Предмет могли перерисовать прямо под мышью, тогда pointerleave не придёт.
  clearInterval(watch)
  clearTimeout(later)
  if (by instanceof Element) watch = window.setInterval(() => { if (!by.isConnected) hideTip(by) }, 200)
  if (!layer.isConnected) document.body.append(layer)
  const found = new Set<string>()
  const text = tip.text ? tip.text.split('\n').map((line) => h('p', null, rich(line, found))) : null
  const main = h('div', { class: `tip tip-${tip.kind ?? 'plain'}`, 'data-era': tip.era }, tip.title && h('div', { class: 'tip-title' }, tip.title), tip.body?.(found), text, tip.foot && h('div', { class: 'tip-foot' }, tip.foot))
  layer.replaceChildren(main)
  layer.classList.add('on')
  const o: Box = { x: place.x, y: place.y, w: place.w ?? 0, h: place.h ?? 0 }, hint = lesson(), w = main.offsetWidth, hgt = main.offsetHeight
  const spot = zones ? free(o, w, hgt, [...zones, ...(hint ? [hint] : [])]) : beside(o, w, hgt, hint)
  layer.style.transform = `translate(${Math.round(spot.x)}px, ${Math.round(spot.y)}px)`
  const keys = tip.terms === false ? [] : [...found].slice(0, 3)
  if (keys.length) later = window.setTimeout(() => explain(keys, spot, o, zones ?? []), TERMS_AFTER)
}
export function hideTip(by: unknown = null) {
  if (by !== null && by !== owner) return
  clearTimeout(timer)
  clearTimeout(later)
  clearInterval(watch)
  layer.classList.remove('on')
  owner = null
}

/** Подсказка для элемента интерфейса: по наведению и по фокусу с клавиатуры. zones: что она не должна закрыть. */
export function tip(el: HTMLElement, make: () => Tip | null, delay = 140, zones?: () => readonly Zone[]) {
  const open = (wait: number) => {
    clearTimeout(timer)
    timer = window.setTimeout(() => {
      const t = el.isConnected ? make() : null, r = el.getBoundingClientRect()
      if (t) showTip(t, { x: r.x, y: r.y, w: r.width, h: r.height }, el, zones?.())
    }, wait)
  }
  el.addEventListener('pointerenter', () => open(delay))
  el.addEventListener('pointerleave', () => { clearTimeout(timer); hideTip(el) })
  el.addEventListener('focus', () => { if (el.matches(':focus-visible')) open(0) })
  el.addEventListener('blur', () => hideTip(el))
  el.addEventListener('click', () => hideTip(el))
}
