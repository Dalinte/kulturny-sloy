import * as THREE from 'three'
import type { Stage } from './stage.ts'
import './scene.css'

interface Mark { el: HTMLElement; at: THREE.Vector3; age: number; life: number; rise: number }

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

  /** Подпись всплывает и гаснет сама. life = Infinity: стоит, пока её не снимут. */
  add(at: THREE.Vector3, text: string, kind = '', life = 1.1, rise = 0.55): () => void {
    const el = document.createElement('div')
    el.className = `mark ${kind}`
    el.textContent = text
    this.layer.append(el)
    const mark: Mark = { el, at: at.clone(), age: 0, life, rise }
    this.list.add(mark)
    this.place(mark)
    this.run()
    return () => this.remove(mark)
  }
  clear() { for (const m of [...this.list]) this.remove(m) }
  /** Камера сдвинулась: подвинуть стоящие подписи. */
  sync() { for (const m of this.list) this.place(m) }

  private remove(m: Mark) { m.el.remove(); this.list.delete(m) }
  private place(m: Mark) {
    const k = Number.isFinite(m.life) ? m.age / m.life : 1, up = Number.isFinite(m.life) ? m.rise * (1 - (1 - k) ** 3) : 0
    const p = this.stage.project(m.at.clone().add(new THREE.Vector3(0, up, 0)))
    const fade = !Number.isFinite(m.life) ? 1 : k < 0.12 ? k / 0.12 : k > 0.65 ? (1 - k) / 0.35 : 1, pop = Number.isFinite(m.life) && k < 0.18 ? 0.6 + (k / 0.18) * 0.5 : 1
    m.el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -100%) scale(${pop.toFixed(3)})`
    m.el.style.opacity = String(Math.max(0, fade))
  }
  private run() {
    if (this.running) return
    this.running = true
    this.stage.animate((dt) => {
      let live = false
      for (const m of [...this.list]) {
        if (!Number.isFinite(m.life)) { this.place(m); continue }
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
