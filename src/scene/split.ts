import * as THREE from 'three'
import type { Era } from '../core/types.ts'
import { dispose } from './fx.ts'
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
  /** Рваные стенки левой и правой половины: они выступают в разлом, поэтому рисуются отдельно от обрезанного холма. */
  private readonly walls = [new THREE.Group(), new THREE.Group()] as const
  private readonly left = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0)
  private readonly right = new THREE.Plane(new THREE.Vector3(1, 0, 0), 0)

  constructor(h: Hill, x: number) {
    this.h = h
    this.x = x
    const back = -h.layout.h / 2, front = h.layout.h / 2, high = h.top.group.position.y, jag = (z: number, y: number) => 0.075 + 0.05 * Math.sin(z * 6.1 + y * 3) + 0.045 * Math.sin(z * 14.3 - y * 5) * Math.cos(y * 7)
    const shade = new THREE.Color(), hot = new THREE.Color('#e8641c')
    this.walls.forEach((group, i) => {
      const side = i ? -1 : 1
      for (const [era, f] of h.floors) {
        const top = f.group.position.y, below = (era === 1 ? 1 : era - 1) as Era, deep = era === 1 ? LAYER + ROCK : LAYER, far = era === h.top.era ? back : back - margin(era)
        const g = new THREE.PlaneGeometry(front - far, deep, 34, 6).rotateY((side * Math.PI) / 2).translate(0, -deep / 2, (far + front) / 2).toNonIndexed(), pos = g.attributes.position!, col = new Float32Array(pos.count * 3)
        for (let v = 0; v < pos.count; v++) pos.setX(v, jag(pos.getZ(v), pos.getY(v) + top) * side)
        for (let v = 0; v < pos.count; v += 3) {
          const y = (pos.getY(v) + pos.getY(v + 1) + pos.getY(v + 2)) / 3, z = (pos.getZ(v) + pos.getZ(v + 1) + pos.getZ(v + 2)) / 3, low = (high - top - y) / (h.floors.size * LAYER + ROCK)
          shade.set(SOIL[below]).multiplyScalar(0.55 + 0.28 * Math.abs(Math.sin(z * 9 + y * 13))).lerp(hot, Math.max(0, low - 0.15) ** 1.3 * 0.95)
          for (let k = 0; k < 3; k++) shade.toArray(col, (v + k) * 3)
        }
        g.setAttribute('color', new THREE.BufferAttribute(col, 3))
        const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }))
        m.position.y = top
        group.add(m)
      }
      // Обломанная кромка верхнего этажа.
      const rim: number[] = [], n = 34
      for (let k = 0; k < n; k++) { const z0 = back + (k / n) * (front - back), z1 = back + ((k + 1) / n) * (front - back), a = jag(z0, high) * side, b = jag(z1, high) * side, e = -0.02 * side; rim.push(e, 0.012, z0, a, -0.02, z0, b, -0.02, z1, e, 0.012, z0, b, -0.02, z1, e, 0.012, z1) }
      const edge = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(rim, 3)), new THREE.MeshBasicMaterial({ color: new THREE.Color(SOIL[h.top.era]).multiplyScalar(0.72), side: THREE.DoubleSide }))
      edge.position.y = high
      group.add(edge)
      h.front.add(group)
    })
    h.stage.draw = (r) => this.draw(r)
  }

  private draw(r: THREE.WebGLRenderer) {
    const { h } = this, { scene, camera } = h.stage, { root, front, world } = h, home = root.position.x, half = this.gap / 2
    this.walls.forEach((g, i) => g.position.set(this.x + home + (i ? half : -half), root.position.y, 0))
    r.shadowMap.autoUpdate = false
    r.autoClear = true
    root.visible = front.visible = false
    r.render(scene, camera)
    r.autoClear = false
    world.show(false)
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
    root.visible = true
    world.show(true)
    r.autoClear = r.shadowMap.autoUpdate = true
  }

  end() {
    this.h.stage.draw = null
    for (const g of this.walls) dispose(g)
  }
}
