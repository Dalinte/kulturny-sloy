import { h } from './dom.ts'
import { free, meets, rich, type Box, type Place, type Zone } from './tip.ts'

// Обучение: подсказка стоит рядом с предметом, о котором говорит, и гаснет, когда игрок сделал нужное.
// Мышь проходит сквозь неё, ловят её только кнопки. Лотки, кнопки и участок под мышью она обходит.
export interface Step {
  /** Уникальное имя: показанные шаги хранятся в профиле и второй раз не приходят. */
  id: string
  text: string
  /** Где стоит предмет. null означает «ещё не на экране», тогда подсказка ждёт. Функция вызывается каждый кадр. */
  at: () => Place | null
  /** Имя действия, после которого шаг закончен. Его сообщает игра через guide.did(). Без него есть кнопка «Понятно». */
  until?: string
  /** Затемнить всё, кроме предмета. */
  spot?: boolean
  /** Что обвести, если это не сам предмет: например, каждый свободный участок рядом. */
  marks?: () => readonly Place[]
  /** Портрет того, кто говорит. */
  face?: string
  /** Что нельзя закрывать. cost от HARD: нельзя совсем, меньше: жалко. */
  avoid?: () => readonly Zone[]
  /** С какой стороны предмета встать, если там есть место. Без этого сверху, потом снизу. */
  side?: Side
}
type Side = 'top' | 'bottom' | 'left' | 'right'
/** Места такой важности подсказка не закрывает никогда. */
export const HARD = 20
/** Столько подсказка висит, чтобы считать её прочитанной. */
const READ = 2500
/** Столько раз урок уходит, не дождавшись дела, и возвращается. Дальше игрок обходится без него. */
const PATIENCE = 4
const GAP = 26, EDGE = 8

export class Guide {
  enabled = true
  private queue: Step[] = []
  private now: Step | null = null
  private since = 0
  /** Подсказки, которые сняли до того, как игрок сделал нужное: показ прячет их раньше, чем игра сообщит о действии. */
  private readonly dropped = new Map<string, Step>()
  private readonly tries = new Map<string, number>()
  private frame = 0
  private spotAt: { x: number; y: number; side: Side | 'none'; item: string } | null = null
  private checked = 0
  private readonly bubble = h('div', { class: 'hint', role: 'status' })
  private readonly rings = [h('div', { class: 'spot' })]
  private readonly seen: Set<string>
  private readonly save: (seen: string[]) => void

  constructor(seen: string[], save: (seen: string[]) => void) { this.seen = new Set(seen); this.save = save }

  /** Поставить шаги в очередь. Уже показанные пропускаются. */
  add(...steps: Step[]) {
    if (!this.enabled) return
    this.queue.push(...steps.filter((s) => !this.seen.has(s.id) && s !== this.now && !this.queue.some((q) => q.id === s.id)))
    if (!this.now) this.next()
  }
  /** Игра сообщает о действии: 'placed', 'launched'. */
  did(action: string) {
    for (const [id, step] of this.dropped) if (step.until === action) this.pass(id)
    // Реплику без действия игрок уже прочитал и пошёл дальше: держать её незачем.
    if (this.now && (this.now.until === action || (!this.now.until && this.read))) this.done()
  }
  has(id: string) { return this.seen.has(id) }
  get active() { return this.now?.id ?? null }
  private get read() { return performance.now() - this.since > READ }
  /** Игрок уже знает это сам: подсказка больше не придёт. */
  pass(...ids: string[]) {
    const fresh = ids.filter((id) => !this.seen.has(id))
    for (const id of ids) this.dropped.delete(id)
    if (!fresh.length) return
    for (const id of fresh) this.seen.add(id)
    this.save([...this.seen])
  }
  /** Повод прошёл, а игрок ничего не сделал: подсказка уходит и вернётся при следующем поводе. */
  drop() {
    if (this.now) {
      const { id, until } = this.now, n = (this.tries.get(id) ?? 0) + 1
      this.tries.set(id, n)
      if (this.read && (!until || n > PATIENCE)) this.pass(id)
      else this.dropped.set(id, this.now)
    }
    this.now = null
    this.queue = []
    this.hide()
  }
  /** Кнопка внутри подсказки, которая выключает обучение. */
  onQuiet: () => void = () => {}
  reset() { this.dropped.clear(); this.tries.clear(); this.seen.clear(); this.save([]) }

  private done() {
    if (this.now) this.pass(this.now.id)
    this.now = null
    this.hide()
    window.setTimeout(() => this.next(), 260)
  }
  private hide() { cancelAnimationFrame(this.frame); this.bubble.classList.remove('on'); for (const r of this.rings) r.classList.remove('on') }
  private next() {
    if (this.now) return
    const step = (this.now = this.queue.shift() ?? null)
    if (!step) return
    this.dropped.delete(step.id)
    this.since = performance.now()
    this.spotAt = null
    this.bubble.replaceChildren(...(step.face ? [h('img', { class: 'hint-face', src: step.face, alt: '' })] : []), h('p', null, rich(step.text)), h('div', { class: 'hint-row' }, step.until ? null : h('button', { class: 'plate enamel small hint-ok', onclick: () => this.done() }, 'Понятно'), h('button', { class: 'hint-off', onclick: () => this.onQuiet() }, 'Не подсказывать')))
    this.rings[0]!.classList.toggle('dim', !!step.spot)
    document.body.append(...this.rings, this.bubble)
    const follow = () => {
      this.frame = requestAnimationFrame(follow)
      const p = step.at()
      this.bubble.classList.toggle('on', !!p)
      this.ring(p ? step.marks?.() ?? [p] : [])
      if (!p) return
      const o: Box = { x: p.x, y: p.y, w: p.w ?? 0, h: p.h ?? 0 }
      this.put(step, o)
    }
    follow()
  }
  private ring(marks: readonly Place[]) {
    while (this.rings.length < marks.length) { const r = h('div', { class: 'spot' }); this.rings.push(r); document.body.append(r) }
    this.rings.forEach((r, i) => {
      const p = marks[i]
      r.classList.toggle('on', !!p)
      if (p) Object.assign(r.style, { left: `${p.x - 8}px`, top: `${p.y - 8}px`, width: `${(p.w ?? 0) + 16}px`, height: `${(p.h ?? 0) + 16}px` })
    })
  }

  /** Стоит на месте, пока место годится: предмет не сдвинулся и ничего важного под подсказкой нет. */
  private put(step: Step, o: Box) {
    const time = performance.now(), item = [o.x, o.y, o.w, o.h, innerWidth, innerHeight].map(Math.round).join(), last = this.spotAt
    if (last && last.item === item && time - this.checked < 90) return
    this.checked = time
    const w = this.bubble.offsetWidth, hgt = this.bubble.offsetHeight, face = this.bubble.querySelector<HTMLElement>('.hint-face'), out = face ? -face.offsetLeft : 0
    const zones: Zone[] = [...(step.avoid?.() ?? []), { ...o, cost: HARD }]
    /** Место вместе с портретом, который торчит слева. */
    const full = (x: number, y: number): Box => ({ x: x - out, y, w: w + out, h: hgt })
    const price = (b: Box) => {
      if (b.x < EDGE - 1 || b.y < EDGE - 1 || b.x + b.w > innerWidth - EDGE + 1 || b.y + b.h > innerHeight - EDGE + 1) return Infinity
      let sum = 0
      for (const z of zones) if (meets(b, z)) { if (z.cost >= HARD) return Infinity; sum += (z.cost * (Math.min(b.x + b.w, z.x + z.w) - Math.max(b.x, z.x)) * (Math.min(b.y + b.h, z.y + z.h) - Math.max(b.y, z.y))) / (b.w * b.h) }
      return sum
    }
    const fits = (n: number, size: number, low: number, high: number) => Math.max(low, Math.min(high - size, n))
    const mx = fits(o.x + o.w / 2 - w / 2, w, EDGE + out, innerWidth - EDGE), my = fits(o.y + o.h / 2 - hgt / 2, hgt, EDGE, innerHeight - EDGE)
    const tries: [Side, number, number][] = [['top', mx, o.y - hgt - GAP], ['bottom', mx, o.y + o.h + GAP], ['right', o.x + o.w + GAP + out, my], ['left', o.x - w - GAP, my]]
    let best = { x: 0, y: 0, side: 'none' as Side | 'none', cost: Infinity }
    for (const [i, [side, x, y]] of tries.entries()) { const cost = price(full(x, y)) + (side === step.side ? 0 : 0.2 + i * 0.05); if (cost < best.cost) best = { x, y, side, cost } }
    // Рядом с предметом тесно: встаём на свободное место поодаль, без хвостика. Рамка всё равно показывает предмет.
    if (best.cost > 1.5) { const b = free(o, w + out, hgt, zones), cost = Math.min(price(b), 900) + 1.5; if (cost < best.cost) best = { x: b.x + out, y: b.y, side: 'none', cost } }
    if (last && last.item === item && price(full(last.x, last.y)) < best.cost + 2.5) return
    this.spotAt = { x: best.x, y: best.y, side: best.side, item }
    const { x, y, side } = best, flat = side === 'top' || side === 'bottom'
    // Первое место занимаем сразу, дальше подсказка отъезжает плавно.
    this.bubble.classList.toggle('new', !last)
    this.bubble.dataset.side = side
    this.bubble.style.setProperty('--tail', flat ? `${Math.max(24, Math.min(w - 24, o.x + o.w / 2 - x))}px` : `${Math.max(24, Math.min(hgt - 24, o.y + o.h / 2 - y))}px`)
    this.bubble.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`
  }
}
