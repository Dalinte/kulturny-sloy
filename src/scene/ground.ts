import * as THREE from 'three'
import type { Era } from '../core/types.ts'
import { GALLERY, LAYER, RECESS, ROCK, SHELF, type Layout } from './layout.ts'
import { coated } from './matter.ts'
import type { Models } from './models.ts'
import { slope } from './slope.ts'

/** Цвет земли каждой эпохи, ART.md раздел 2. */
export const SOIL: Record<Era, string> = { 1: '#4e3a30', 2: '#d8c29a', 3: '#77785c', 4: '#8a4a31', 5: '#a8b3b6' }
/** Спокойный тон верха: к нему приглушён рисунок плиток, поэтому здания и границы участков видны сразу. */
const CALM: Record<Era, [string, number]> = { 1: ['#7c9a42', 0.55], 2: ['#cfb487', 0.72], 3: ['#8c8e70', 0.88], 4: ['#94705c', 0.76], 5: ['#aab1b0', 0.68] }

const mats = new Map<string, THREE.MeshStandardMaterial>()
const soilMaterial = (color: string) => mats.get(color) ?? mats.set(color, coated(new THREE.MeshStandardMaterial({ color, roughness: 1 }))).get(color)!
const at = (x: number, y: number, z: number, turn = 0, sy = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn), new THREE.Vector3(1, sy, 1))

/**
 * Один этаж холма: полка с плитками своей эпохи, под ней земля прошлой эпохи.
 * Предметы этажа (здания или руины) лежат в things и двигаются вместе с ним.
 */
export class Floor {
  readonly group = new THREE.Group()
  readonly things = new THREE.Group()
  readonly era: Era
  /** Земля под полкой. Когда слои раздвинуты, она сжимается в тонкую корку. */
  private readonly cover = new THREE.Group()
  private readonly slope: THREE.Object3D
  private readonly layout: Layout
  private tiles: THREE.InstancedMesh[] = []
  private readonly turf: THREE.Object3D
  private thin = 0
  private body: THREE.Mesh | null = null

  constructor(era: Era, layout: Layout, models: Models) {
    this.era = era
    this.layout = layout
    this.slope = slope(era, layout)
    this.pave(models)
    this.turf = models.many('edge', Array.from({ length: layout.w }, (_, i) => at(i - (layout.w - 1) / 2, 0.012, layout.h / 2 - 0.012)))
    this.group.add(...this.tiles, this.things, this.cover, this.slope, this.turf)
    this.cover.position.y = -SHELF
    if (era === 1) this.rock(models)
    else this.gallery(models)
  }

  /** Плитки участков. Поворот убирает повтор рисунка. */
  private pave(models: Models) {
    const { layout, era } = this, [calm, mute] = CALM[era], name = `ground${era}`, grid = { w: layout.w, h: layout.h, calm: new THREE.Color(calm), mute }
    const node = models.has(name) ? models.make(name) : new THREE.Mesh(new THREE.BoxGeometry(1, SHELF, 1).translate(0, -SHELF / 2, 0), new THREE.MeshStandardMaterial({ color: calm }))
    node.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return
      const own = o.material as THREE.MeshStandardMaterial, m = coated(new THREE.MeshStandardMaterial({ vertexColors: own.vertexColors, color: own.vertexColors ? '#ffffff' : own.color, roughness: 0.95 }), grid)
      const mesh = new THREE.InstancedMesh(o.geometry, m, layout.count)
      mesh.receiveShadow = true
      mesh.castShadow = true
      // Плитки падают сверху: границы считаны один раз, и отсечение по ним спрятало бы их.
      mesh.frustumCulled = false
      this.tiles.push(mesh)
    })
    for (let p = 0; p < layout.count; p++) this.lay(p, 0)
  }
  /** Кладёт плитку на высоту lift над местом: новая земля падает сверху. */
  lay(plot: number, lift: number) {
    const m = at(this.layout.x(plot), lift, this.layout.z(plot), ((plot * 7 + this.era * 3) % 4) * (Math.PI / 2))
    for (const t of this.tiles) { t.setMatrixAt(plot, m); t.instanceMatrix.needsUpdate = true }
  }

  private gallery(models: Models) {
    const { w, h } = this.layout, era = this.era as 2 | 3 | 4 | 5, below = SOIL[(era - 1) as Era]
    const body = this.body = new THREE.Mesh(new THREE.BoxGeometry(w - 0.02, GALLERY, h - RECESS).translate(0, -GALLERY / 2, -RECESS / 2), soilMaterial(below))
    body.receiveShadow = body.castShadow = true
    this.cover.add(body)
    // Рельефные стенки галереи: спереди и по бокам.
    const list: THREE.Matrix4[] = [], k = GALLERY / 0.42
    for (let i = 0; i < w; i++) list.push(at(i - (w - 1) / 2, -GALLERY, h / 2 - RECESS, 0, k))
    this.cover.add(models.many(`soil${era - 1}`, list))
  }

  private rock(models: Models) {
    const { w, h } = this.layout
    const body = this.body = new THREE.Mesh(new THREE.BoxGeometry(w - 0.04, ROCK, h - 0.04).translate(0, -ROCK / 2, 0), soilMaterial('#5d534c'))
    body.receiveShadow = true
    this.cover.add(body)
    const lists: THREE.Matrix4[][] = [[], [], []]
    for (let i = 0; i < w; i++) lists[i % 3]!.push(at(i - (w - 1) / 2, 0, h / 2, 0))
    lists.forEach((l, i) => this.cover.add(models.many(`rock${i + 1}`, l)))
  }

  /** Верхний этаж носит дерновую кромку, погребённые этажи нет. */
  crown(on: boolean) { this.turf.visible = on }

  /** open от 0 до 1: земля под полкой сжимается, чтобы не закрывать нижний этаж. */
  squeeze(open: number) { this.thin = open; if (this.era > 1) this.cover.scale.y = 1 - open * 0.82 }

  /** Деревья у самых участков видны, пока сверху не лежит следующий слой: k от 0 до 1. */
  wood(k: number) { const g = this.slope.userData.covered as THREE.Object3D | undefined; if (g) { g.visible = k > 0.02; g.scale.y = Math.max(0.01, k) } }

  /** Земля нового этажа поднимается снизу: k от 0 до 1. */
  grow(k: number) {
    const s = Math.max(0.001, k)
    if (this.era > 1) { this.cover.scale.y = s * (1 - this.thin * 0.82); this.cover.position.y = -SHELF - GALLERY * (1 - s) }
    this.slope.scale.y = s
    this.slope.position.y = -LAYER * (1 - s)
  }

  dispose() {
    this.group.removeFromParent()
    for (const t of this.tiles) (t.material as THREE.Material).dispose()
    // Своя у этажа только форма склонов и тела, остальное общее для всех этажей.
    this.slope.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose() })
    this.group.traverse((o) => { if (o instanceof THREE.InstancedMesh) o.dispose() })
    this.body?.geometry.dispose()
  }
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
