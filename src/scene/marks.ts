import * as THREE from 'three'
import type { Stage } from './stage.ts'
import './scene.css'

interface Mark { el: HTMLElement; at: THREE.Vector3; age: number; life: number; rise: number; w: number; h: number; dx: number; sum?: { key: string; n: number } }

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

  /** Подпись всплывает и гаснет сама. life = Infinity: стоит, пока её не снимут. dx сдвигает её вправо в своих ширинах. */
  add(at: THREE.Vector3, text: string, kind = '', life = 1.1, rise = 0.55, dx = 0): () => void {
    const el = document.createElement('div')
    el.className = `mark ${kind}`
    el.textContent = text
    this.layer.append(el)
    const mark: Mark = { el, at: at.clone(), age: 0, life, rise, w: el.offsetWidth, h: el.offsetHeight, dx }
    this.list.add(mark)
    if (Number.isFinite(life)) this.place(mark)
    else this.sync()
    this.run()
    return () => { this.remove(mark); this.sync() }
  }
  /** Прибавки к одному предмету складываются в одно число: второе и третье срабатывание не громоздит подписи. */
  count(key: string, at: THREE.Vector3, n: number, kind: string, life = 1.1, rise = 0.4) {
    let total = n
    for (const m of [...this.list]) if (m.sum?.key === key) { total += m.sum.n; this.remove(m) }
    this.add(at, `${total > 0 ? '+' : '−'}${Math.abs(total).toLocaleString('ru')}`, kind, life, rise)
    const last = [...this.list].at(-1)
    if (last) last.sum = { key, n: total }
  }
  clear() { for (const m of [...this.list]) this.remove(m) }

  /** Камера сдвинулась или подписей стало больше: стоящие подписи расходятся и не выходят за экран. */
  sync() {
    const W = this.stage.canvas.clientWidth, H = this.stage.canvas.clientHeight, taken: { x: number; y: number; w: number; h: number }[] = []
    for (const m of this.list) {
      if (Number.isFinite(m.life)) { this.place(m); continue }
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
  private place(m: Mark) {
    const k = m.age / m.life, p = this.stage.project(m.at.clone().add(new THREE.Vector3(0, m.rise * (1 - (1 - k) ** 3), 0)))
    const fade = k < 0.12 ? k / 0.12 : k > 0.65 ? (1 - k) / 0.35 : 1, pop = k < 0.18 ? 0.6 + (k / 0.18) * 0.5 : k < 0.3 ? 1.1 - ((k - 0.18) / 0.12) * 0.1 : 1
    m.el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -100%) scale(${pop.toFixed(3)})`
    m.el.style.opacity = String(Math.max(0, fade))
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
        else this.place(m)
      }
      if (!live) this.running = false
      return live
    })
  }
}
