import * as THREE from 'three'
import type { Era } from '../core/types.ts'
import { SOIL } from './ground.ts'
import type { Hill } from './hill.ts'
import { LAYER, ROCK } from './layout.ts'
import { margin } from './slope.ts'

/**
 * Холм, расколотый по трещине. Кадр рисуется в четыре приёма: долина, левая половина, правая половина, всё летающее.
 * Половины это один и тот же холм, обрезанный плоскостью и сдвинутый, поэтому в разломе настоящие слои и руины.
 */
export class Split {
  gap = 0
  private readonly h: Hill
  private readonly x: number
  private readonly caps = new THREE.Group()
  private readonly left = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0)
  private readonly right = new THREE.Plane(new THREE.Vector3(1, 0, 0), 0)

  constructor(h: Hill, x: number) {
    this.h = h
    this.x = x
    // Стенки разлома: полосы земли каждого слоя, снизу раскалённые.
    const back = -h.layout.h / 2, front = h.layout.h / 2
    for (const [era, f] of h.floors) {
      const top = f.group.position.y, below = (era === 1 ? 1 : era - 1) as Era, deep = era === 1 ? LAYER + ROCK : LAYER
      for (const side of [-1, 1]) {
        const g = new THREE.PlaneGeometry(front - back + margin(era), deep, 26, 5).rotateY((side * -Math.PI) / 2).translate(0, -deep / 2, (back - margin(era) + front) / 2), pos = g.attributes.position!, col = new Float32Array(pos.count * 3), c = new THREE.Color(), hot = new THREE.Color('#ff7a2a')
        for (let i = 0; i < pos.count; i++) {
          const y = pos.getY(i), z = pos.getZ(i), low = (h.top.group.position.y - (top + y)) / (h.floors.size * LAYER + ROCK)
          pos.setX(i, (Math.sin(z * 5.3 + y * 9) + Math.sin(z * 11.7 - y * 4)) * 0.035 * side)
          c.set(SOIL[below]).multiplyScalar(0.62 + 0.24 * Math.sin(z * 7 + y * 13)).lerp(hot, Math.max(0, low - 0.2) ** 1.4 * 0.9).toArray(col, i * 3)
        }
        g.setAttribute('color', new THREE.BufferAttribute(col, 3))
        const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }))
        m.position.set(x + side * 0.001, top, 0)
        this.caps.add(m)
      }
    }
    h.root.add(this.caps)
    h.stage.draw = (r) => this.draw(r)
  }

  private draw(r: THREE.WebGLRenderer) {
    const { h } = this, { scene, camera } = h.stage, { root, front, world } = h, home = root.position.x, half = this.gap / 2
    r.shadowMap.autoUpdate = false
    r.autoClear = true
    root.visible = front.visible = false
    r.render(scene, camera)
    r.autoClear = false
    world.land.visible = world.far.visible = false
    root.visible = true
    for (const [side, plane] of [[-1, this.left], [1, this.right]] as const) {
      root.position.x = home + side * half
      plane.constant = side < 0 ? this.x + home - half : -(this.x + home + half)
      r.clippingPlanes = [plane]
      r.shadowMap.needsUpdate = true
      r.render(scene, camera)
    }
    r.clippingPlanes = []
    root.position.x = home
    root.visible = false
    front.visible = true
    r.render(scene, camera)
    root.visible = world.land.visible = world.far.visible = true
    r.autoClear = r.shadowMap.autoUpdate = true
  }

  end() {
    this.h.stage.draw = null
    this.caps.removeFromParent()
    for (const m of this.caps.children as THREE.Mesh[]) { m.geometry.dispose(); (m.material as THREE.Material).dispose() }
  }
}
