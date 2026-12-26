import { h } from './dom.ts'
import { rich, type Place } from './tip.ts'

// Обучение: подсказка стоит рядом с предметом, о котором говорит, и гаснет, когда игрок сделал нужное.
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
  /** Портрет того, кто говорит. */
  face?: string
  /** Соседний предмет, который подсказка не должна закрыть: она встанет над ним. */
  over?: () => Place | null
  /** С какой стороны предмета встать, если там есть место. Без этого сверху, потом снизу. */
  side?: 'left' | 'right'
}

export class Guide {
  enabled = true
  private queue: Step[] = []
  private now: Step | null = null
  private dropped: Step | null = null
  private frame = 0
  private readonly bubble = h('div', { class: 'hint', role: 'status' })
  private readonly ring = h('div', { class: 'spot' })
  private readonly seen: Set<string>
  private readonly save: (seen: string[]) => void

  constructor(seen: string[], save: (seen: string[]) => void) { this.seen = new Set(seen); this.save = save }

  /** Поставить шаги в очередь. Уже показанные пропускаются. */
  add(...steps: Step[]) {
    if (!this.enabled) return
    this.queue.push(...steps.filter((s) => !this.seen.has(s.id) && s !== this.now && !this.queue.some((q) => q.id === s.id)))
    if (!this.now) this.next()
  }
  /** Игра сообщает о действии: 'placed', 'launched'. Оно приходит после показа, а подсказку на время показа снимают, поэтому помним и снятую. */
  did(action: string) {
    if (this.now?.until === action) return this.done()
    if (this.dropped?.until !== action) return
    this.seen.add(this.dropped.id)
    this.dropped = null
    this.save([...this.seen])
  }
  has(id: string) { return this.seen.has(id) }
  get active() { return this.now?.id ?? null }
  /** Повод прошёл, а игрок ничего не сделал: подсказка уходит и вернётся при следующем поводе. */
  drop() { this.dropped = this.now ?? this.dropped; this.now = null; this.queue = []; this.hide() }
  /** Кнопка внутри подсказки, которая выключает обучение. */
  onQuiet: () => void = () => {}
  /** Пропустить обучение целиком. */
  skip() { for (const s of [...(this.now ? [this.now] : []), ...this.queue]) this.seen.add(s.id); this.save([...this.seen]); this.queue = []; this.now = null; this.hide() }
  reset() { this.dropped = null; this.seen.clear(); this.save([]) }

  private done() {
    if (this.now) { this.seen.add(this.now.id); this.save([...this.seen]) }
    this.now = null
    this.hide()
    window.setTimeout(() => this.next(), 260)
  }
  private hide() { cancelAnimationFrame(this.frame); this.bubble.classList.remove('on'); this.ring.classList.remove('on') }
  private next() {
    if (this.now) return
    const step = (this.now = this.queue.shift() ?? null)
    if (!step) return
    this.dropped = null
    this.bubble.replaceChildren(...(step.face ? [h('img', { class: 'hint-face', src: step.face, alt: '' })] : []), h('p', null, rich(step.text)), h('div', { class: 'hint-row' }, step.until ? null : h('button', { class: 'plate enamel small hint-ok', onclick: () => this.done() }, 'Понятно'), h('button', { class: 'hint-off', onclick: () => this.onQuiet() }, 'Не подсказывать')))
    this.ring.classList.toggle('dim', !!step.spot)
    document.body.append(this.ring, this.bubble)
    const face = this.bubble.querySelector<HTMLElement>('.hint-face')
    const follow = () => {
      this.frame = requestAnimationFrame(follow)
      const p = step.at()
      this.bubble.classList.toggle('on', !!p)
      this.ring.classList.toggle('on', !!p)
      if (!p) return
      const w = p.w ?? 0, hgt = p.h ?? 0, bw = this.bubble.offsetWidth, bh = this.bubble.offsetHeight, gap = 26
      // Сверху, снизу или сбоку: где подсказка не закроет сам предмет.
      const roof = Math.min(p.y, step.over?.()?.y ?? p.y), edge = face ? 10 - face.offsetLeft : 12
      const fits = step.side === 'left' ? p.x - gap - bw - (edge - 12) > 8 : step.side === 'right' && p.x + w + gap + edge - 12 + bw < innerWidth - 8
      const side = fits ? step.side! : roof - bh - gap > 8 ? 'top' : p.y + hgt + gap + bh < innerHeight - 8 ? 'bottom' : p.x + w + gap + bw < innerWidth - 8 ? 'right' : 'left', flat = side === 'top' || side === 'bottom'
      const x = flat ? Math.max(edge, Math.min(innerWidth - bw - 12, p.x + w / 2 - bw / 2)) : side === 'right' ? p.x + w + gap + edge - 12 : p.x - bw - gap
      const y = side === 'top' ? roof - bh - gap : side === 'bottom' ? p.y + hgt + gap : Math.max(12, Math.min(innerHeight - bh - 12, p.y + hgt / 2 - bh / 2))
      this.bubble.dataset.side = side
      this.bubble.style.setProperty('--tail', flat ? `${Math.max(24, Math.min(bw - 24, p.x + w / 2 - x))}px` : `${Math.max(24, Math.min(bh - 24, p.y + hgt / 2 - y))}px`)
      this.bubble.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`
      Object.assign(this.ring.style, { left: `${p.x - 8}px`, top: `${p.y - 8}px`, width: `${w + 16}px`, height: `${hgt + 16}px` })
    }
    follow()
  }
}
