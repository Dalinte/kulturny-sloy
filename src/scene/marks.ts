import * as THREE from 'three'
import type { Stage } from './stage.ts'
import './scene.css'

interface Mark { el: HTMLElement; at: THREE.Vector3; age: number; life: number; rise: number; w: number; h: number; dx: number; push: number; sum?: { key: string; n: number } }
interface Box { x: number; y: number; w: number; h: number }
const cross = (a: Box, b: Box, gap: number) => a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h && b.y < a.y + a.h

/** Подписи над предметами сцены. Живут в DOM, поэтому буквы всегда чёткие. */
export class Marks {
  private readonly layer = document.createElement('div')
  private readonly list = new Set<Mark>()
  private readonly stage: Stage
  private running = false

  constructor(stage: Stage) {
    this.stage = stage
    this.layer.className = 'marks'
    stage.canvas.after(this.layer)
  }

  /** Подпись всплывает и гаснет сама. life = Infinity: стоит, пока её не снимут. dx сдвигает её вправо в своих ширинах, size меняет размер букв. */
  add(at: THREE.Vector3, text: string, kind = '', life = 1.1, rise = 0.55, dx = 0, size = 1): () => void {
    const el = document.createElement('div')
    el.className = `mark ${kind}`
    el.textContent = text
    if (size !== 1) el.style.setProperty('--size', size.toFixed(2))
    this.layer.append(el)
    const mark: Mark = { el, at: at.clone(), age: 0, life, rise, w: el.offsetWidth, h: el.offsetHeight, dx, push: 0 }
    this.list.add(mark)
    if (Number.isFinite(life)) this.float(0)
    else this.sync()
    this.run()
    return () => { this.remove(mark); this.sync() }
  }
  /** Прибавки к одному предмету складываются в одно число: второе и третье срабатывание не громоздит подписи. */
  count(key: string, at: THREE.Vector3, n: number, kind: string, life = 1.1, rise = 0.4, size = 1) {
    let total = n
    for (const m of [...this.list]) if (m.sum?.key === key) { total += m.sum.n; this.remove(m) }
    this.add(at, `${total > 0 ? '+' : '−'}${Math.abs(total).toLocaleString('ru')}`, kind, life, rise, 0, size)
    const last = [...this.list].at(-1)
    if (last) last.sum = { key, n: total }
  }
  clear() { for (const m of [...this.list]) this.remove(m) }

  /** Камера сдвинулась или подписей стало больше: стоящие подписи расходятся и не выходят за экран. */
  sync() {
    const W = this.stage.canvas.clientWidth, H = this.stage.canvas.clientHeight, taken: Box[] = []
    this.float(0)
    for (const m of this.list) {
      if (Number.isFinite(m.life)) continue
      const p = this.stage.project(m.at), box = { x: THREE.MathUtils.clamp(p.x - m.w / 2 + m.dx * m.w, 6, W - m.w - 6), y: THREE.MathUtils.clamp(p.y - m.h, 6, H - m.h - 6), w: m.w, h: m.h }
      for (let i = 0; i < 12; i++) {
        const hit = taken.find((t) => box.x < t.x + t.w + 4 && t.x < box.x + box.w + 4 && box.y < t.y + t.h + 2 && t.y < box.y + box.h + 2)
        if (!hit) break
        const up = hit.y - box.h - 3
        box.y = up > 6 ? up : hit.y + hit.h + 3
      }
      taken.push(box)
      m.el.style.transform = `translate(${box.x.toFixed(1)}px, ${box.y.toFixed(1)}px)`
      m.el.style.opacity = '1'
    }
  }

  private remove(m: Mark) { m.el.remove(); this.list.delete(m) }
  /**
   * Летящие числа не закрывают друг друга: новое встаёт у своего дома, а старые уступают ему и уходят выше.
   * Пока новое проступает из прозрачности, старое успевает подняться.
   */
  private float(dt: number) {
    const W = this.stage.canvas.clientWidth, taken: Box[] = [], list = [...this.list].filter((m) => Number.isFinite(m.life)).reverse()
    for (const m of list) {
      const k = m.age / m.life, p = this.stage.project(m.at.clone().add(new THREE.Vector3(0, m.rise * (1 - (1 - k) ** 3), 0)))
      const box = { x: THREE.MathUtils.clamp(p.x - m.w / 2, 6, Math.max(6, W - m.w - 6)), y: p.y - m.h * 0.94, w: m.w, h: m.h * 0.86 }, home = box.y
      for (let i = 0; i < 12; i++) { const hit = taken.find((t) => cross(box, t, 8)); if (!hit) break; box.y = hit.y - box.h - 3 }
      taken.push(box)
      m.push += (home - box.y - m.push) * (1 - Math.exp(-dt * 48))
      // Вытесненное за верхний край гаснет раньше.
      if (p.y - m.push < m.h && dt) m.age += dt * 1.5
      const fade = k < 0.12 ? (k / 0.12) ** 1.8 : k > 0.65 ? (1 - k) / 0.35 : 1, pop = k < 0.18 ? 0.6 + (k / 0.18) * 0.5 : k < 0.3 ? 1.1 - ((k - 0.18) / 0.12) * 0.1 : 1
      m.el.style.transform = `translate(${(box.x + m.w / 2).toFixed(1)}px, ${(p.y - m.push).toFixed(1)}px) translate(-50%, -100%) scale(${pop.toFixed(3)})`
      m.el.style.opacity = String(THREE.MathUtils.clamp(fade, 0, 1))
    }
  }
  private run() {
    if (this.running) return
    this.running = true
    this.stage.animate((dt) => {
      let live = false
      for (const m of [...this.list]) {
        if (!Number.isFinite(m.life)) continue
        live = true
        m.age += dt
        if (m.age >= m.life) this.remove(m)
      }
      this.float(dt)
      if (!live) this.running = false
      return live
    })
  }
}
