import * as THREE from 'three'
import { settings } from '../app/settings.ts'
import type { GameState } from '../core/types.ts'
import { dispose, halo } from './fx.ts'
import { COLOR, type Hill } from './hill.ts'
import { mixMood, day, TRIUMPH } from './mood.ts'
import { ease } from './motion.ts'
import { Mist } from './water.ts'

/** Финал забега: слои раскрываются, руины последнего города вспыхивают, потом холм показывает все города игрока. */
export class Finale {
  /** Слои открыты показом, а не игроком. */
  active = false
  private readonly h: Hill
  private readonly bag = new THREE.Group()
  private cancel: (() => void) | null = null
  private best = 0
  private turn = 0
  private told = ''

  constructor(h: Hill) { this.h = h; h.root.add(this.bag) }

  stop() {
    this.active = false
    this.best = 0
    this.cancel?.()
    this.cancel = null
    for (const o of [...this.bag.children]) dispose(o)
  }

  /** Последний слой осел: холм раскрывается перед подсчётом. */
  begin() {
    if (this.active) return
    this.active = true
    this.h.look('play', 3)
    this.h.update(this.h.game)
    this.h.world.to(mixMood(day, TRIUMPH, 0.7), 1.2)
  }

  /** Руина приносит последнюю славу: столб света, искры и крупное число. Чем больше слава, тем больше число. */
  score(plot: number, layer: number, n: number) {
    this.begin()
    const h = this.h, r = h.state!.plots[plot]?.ruins[layer], p = r && h.pieces.get(r.uid)
    if (!p) return
    this.best = Math.max(this.best, n)
    const at = p.group.getWorldPosition(new THREE.Vector3()), k0 = Math.sqrt(n / this.best)
    h.pulse(p, 0.35)
    // Соседние числа всплывают на разной высоте и не закрывают друг друга.
    h.marks.add(at.clone().setY(at.y + 0.42 + (this.turn++ % 3) * 0.42), `+${n.toLocaleString('ru')}`, 'triumph', 1.25, 0.95)
    h.fx.burst({ at, color: COLOR.gold, count: 18 + Math.round(26 * k0), glow: true, spread: 0.3, up: 2.6, speed: 0.8, size: 0.13, life: 1.2 })
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.36, 3.4, 18, 1, true).translate(0, 1.7, 0), new THREE.MeshBasicMaterial({ color: '#ffc24a', transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false })), g = halo('#ffb83a', 1.9, 0.9)
    beam.position.copy(at)
    g.position.copy(at).setY(at.y + 0.2)
    h.root.add(beam, g)
    h.sweep(beam, 0.85, (k) => { (beam.material as THREE.MeshBasicMaterial).opacity = 0.42 * (1 - k) * (0.5 + 0.5 * k0); beam.scale.set(1 - 0.45 * k, 1, 1 - 0.45 * k) })
    h.sweep(g, 0.9, (k) => { g.material.opacity = 0.9 * (1 - k); g.scale.setScalar(1.5 + k * 1.4) })
    h.shake(0.16, 0.012 * k0)
  }
  end(won: boolean) { if (won) this.h.world.to(TRIUMPH, 0.8) }

  /** Забег закончен: холм стоит раздвинутый, камера медленно плывёт вокруг. */
  rest(state: GameState) {
    const h = this.h, key = `${state.config.seed}:${state.phase}:${state.history.length}`, first = this.told !== key
    this.told = key
    let t = 0
    const steps: ((dt: number, t: number) => void)[] = []
    if (state.phase === 'won') { if (first) steps.push(this.revive(state)) } else steps.push(this.mist())
    this.cancel = h.stage.ambient((dt) => { t += dt; if (!settings.calm) h.drift(Math.sin(t * 0.17) * 0.3); for (const f of steps) f(dt, t) })
  }

  /** На несколько секунд прошлые города встают золотыми призраками, и в их окнах горит свет. */
  private revive(state: GameState) {
    const h = this.h, bodies: THREE.MeshStandardMaterial[] = [], lamps: THREE.MeshBasicMaterial[] = []
    for (let e = 0; e < h.floors.size; e++) {
      bodies.push(new THREE.MeshStandardMaterial({ color: '#ffdf9e', emissive: '#ff9c2e', emissiveIntensity: 0.5, roughness: 0.6, transparent: true, opacity: 0, fog: false }))
      lamps.push(new THREE.MeshBasicMaterial({ color: '#fff0b8', transparent: true, opacity: 0, toneMapped: false, fog: false }))
    }
    const glows: { s: THREE.Sprite; e: number }[] = []
    state.plots.forEach((plot, p) => plot.ruins.forEach((r) => {
      const seat = h.seatOf(p, r.uid), piece = h.pieces.get(r.uid)
      if (!piece || !h.models.has(r.id)) return
      const e = piece.era - 1, m = h.shape(r.id, false)
      m.userData.keep = true
      m.traverse((o) => { if (o instanceof THREE.Mesh) { o.castShadow = o.receiveShadow = false; o.material = (o.material as THREE.Material).name === 'glow' ? lamps[e]! : bodies[e]!; o.renderOrder = 4 } })
      const holder = new THREE.Group()
      holder.add(m)
      holder.position.set(seat.x, 0, seat.z)
      holder.scale.setScalar(seat.scale)
      holder.rotation.y = seat.turn
      holder.userData.floor = seat.floor
      const s = halo('#ffb347', 1.5 * seat.scale, 0)
      s.position.y = 0.35
      holder.add(s)
      glows.push({ s, e })
      this.bag.add(holder)
    }))
    let live = true
    return (_: number, t: number) => {
      if (!live) return
      for (const o of this.bag.children) { const f = o.userData.floor as { group: THREE.Group } | undefined; if (f) o.position.y = f.group.position.y + 0.01 }
      // Свет поднимается от самого древнего города к последнему.
      const power = (e: number) => { const up = THREE.MathUtils.clamp((t - 0.9 - e * 0.55) / 0.9, 0, 1), down = THREE.MathUtils.clamp((t - 9.5 - e * 0.25) / 2.6, 0, 1); return ease.inOut(up) * (1 - ease.inOut(down)) }
      bodies.forEach((m, e) => { m.opacity = 0.62 * power(e) })
      lamps.forEach((m, e) => { m.opacity = power(e) * (0.92 + 0.08 * Math.sin(t * 3 + e * 2)) })
      for (const g of glows) g.s.material.opacity = 0.34 * power(g.e)
      if (t > 14.5) { live = false; for (const o of [...this.bag.children]) dispose(o); for (const m of [...bodies, ...lamps]) m.dispose() }
    }
  }

  /** Поражение: между слоями лежит туман, над горизонтом светает. */
  private mist() {
    const h = this.h, list = [...h.floors.values()].map((f, i) => {
      const m = new Mist(h.layout.w + 9, h.layout.h + 7, '#eef0f3', '#b9bfca', 2, 0.2)
      m.front = 60
      m.amount = 0
      this.bag.add(m.group)
      return { m, f, i }
    })
    return (_: number, t: number) => { for (const { m, f, i } of list) { m.group.position.y = f.group.position.y + 0.1; m.amount = 0.5 * THREE.MathUtils.clamp((t - i * 0.3) / 2.5, 0, 1) } }
  }
}
