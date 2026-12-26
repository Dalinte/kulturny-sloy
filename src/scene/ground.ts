import * as THREE from 'three'
import type { Era } from '../core/types.ts'
import { GALLERY, LAYER, RECESS, ROCK, SHELF, type Layout } from './layout.ts'
import { slope } from './slope.ts'
import type { Models } from './models.ts'

/** Цвет земли каждой эпохи, ART.md раздел 2. */
export const SOIL: Record<Era, string> = { 1: '#4e3a30', 2: '#d8c29a', 3: '#77785c', 4: '#8a4a31', 5: '#a8b3b6' }

const plain = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 1 })
const mats = new Map<string, THREE.MeshStandardMaterial>()
const soilMaterial = (color: string) => mats.get(color) ?? mats.set(color, plain(color)).get(color)!

/**
 * Один этаж холма: полка с плитками своей эпохи, под ней земля прошлой эпохи.
 * Предметы этажа (здания или руины) лежат в things и двигаются вместе с ним.
 */
export class Floor {
  readonly group = new THREE.Group()
  readonly things = new THREE.Group()
  readonly tiles: THREE.Object3D[] = []
  /** Земля под полкой. Когда слои раздвинуты, она сжимается в тонкую корку. */
  private readonly cover = new THREE.Group()
  readonly era: Era

  constructor(era: Era, layout: Layout, models: Models) {
    this.era = era
    const { w, h } = layout, own = SOIL[era]
    for (let p = 0; p < layout.count; p++) {
      const tile = models.has(`ground${era}`) ? models.make(`ground${era}`) : new THREE.Mesh(new THREE.BoxGeometry(0.98, SHELF, 0.98).translate(0, -SHELF / 2, 0), soilMaterial(era === 1 ? '#7f9b4a' : own))
      tile.position.set(layout.x(p), 0, layout.z(p))
      // Поворот плиток убирает повтор рисунка.
      if (models.has(`ground${era}`)) tile.rotation.y = ((p * 7 + era * 3) % 4) * (Math.PI / 2)
      tile.traverse((o) => { o.receiveShadow = true })
      this.tiles.push(tile)
    }
    this.group.add(...this.tiles, this.things, this.cover, slope(era, layout))
    this.cover.position.y = -SHELF
    if (era === 1) this.rock(layout, models)
    else {
      const below = SOIL[(era - 1) as Era], depth = h - RECESS
      const body = new THREE.Mesh(new THREE.BoxGeometry(w - 0.02, GALLERY, depth).translate(0, -GALLERY / 2, -RECESS / 2), soilMaterial(below))
      body.receiveShadow = true
      this.cover.add(body)
      this.face(`soil${era - 1}`, layout, models)
    }
  }

  /** Рельефные стенки галереи: спереди и по бокам. */
  private face(name: string, layout: Layout, models: Models) {
    if (!models.has(name)) return
    const { w, h } = layout, put = (x: number, z: number, turn: number) => {
      const m = models.make(name)
      m.position.set(x, -GALLERY, z)
      m.scale.y = GALLERY / 0.42
      m.rotation.y = turn
      this.cover.add(m)
    }
    for (let i = 0; i < w; i++) put(i - (w - 1) / 2, h / 2 - RECESS, 0)
    const from = -h / 2 + 0.5, to = h / 2 - RECESS - 0.5, n = Math.max(1, Math.ceil(to - from) + 1)
    for (let i = 0; i < n; i++) {
      const z = Math.min(from + i, to)
      put(-w / 2, z, -Math.PI / 2)
      put(w / 2, z, Math.PI / 2)
    }
  }

  private rock(layout: Layout, models: Models) {
    const { w, h } = layout
    const body = new THREE.Mesh(new THREE.BoxGeometry(w - 0.04, ROCK, h - 0.04).translate(0, -ROCK / 2, 0), soilMaterial('#5d534c'))
    body.receiveShadow = true
    this.cover.add(body)
    if (!models.has('rock1')) return
    const put = (i: number, x: number, z: number, turn: number) => { const m = models.make(`rock${(i % 3) + 1}`); m.position.set(x, 0, z); m.rotation.y = turn; this.cover.add(m) }
    for (let i = 0; i < w; i++) put(i, i - (w - 1) / 2, h / 2, 0)
    for (let i = 0; i < h; i++) { put(i + 1, -w / 2, i - (h - 1) / 2, -Math.PI / 2); put(i + 2, w / 2, i - (h - 1) / 2, Math.PI / 2) }
  }

  /** open от 0 до 1: земля под полкой сжимается, чтобы не закрывать нижний этаж. */
  squeeze(open: number) { if (this.era > 1) this.cover.scale.y = 1 - open * 0.82 }

  dispose() { this.group.removeFromParent() }
}

/** Насыпь под зданием, которое построили поверх другого: внутри лежит свежая руина. */
export const LIFT = 0.18
export function mound(era: Era, steps: number): THREE.Object3D {
  const g = new THREE.Group()
  for (let i = 0; i < steps; i++) {
    const s = 0.9 - i * 0.07, m = new THREE.Mesh(new THREE.CylinderGeometry(s * 0.66, s * 0.72, LIFT, 4, 1).rotateY(Math.PI / 4).translate(0, LIFT / 2 + i * LIFT, 0), soilMaterial(era === 1 ? '#6d5238' : SOIL[era]))
    m.castShadow = m.receiveShadow = true
    g.add(m)
  }
  return g
}

export { LAYER }
