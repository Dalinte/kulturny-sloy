import * as THREE from 'three'
import type { Side } from '../core/types.ts'

// Размеры холма. Слой это полка, под ней галерея, где на прошлом слое стоят руины. Спереди галерея открыта.
export const SHELF = 0.14
export const GALLERY = 0.6
export const LAYER = SHELF + GALLERY
export const RECESS = 0.62
export const ROCK = 0.9

/** Сколько руин помещается рядом в одном слое столбца: дальше они уменьшаются. */
const PLACES: [number, number][][] = [[[0, 0]], [[-0.22, 0.06], [0.22, -0.06]], [[-0.23, 0.12], [0.23, 0.12], [0, -0.2]], [[-0.23, 0.2], [0.23, 0.2], [-0.23, -0.2], [0.23, -0.2]]]

export class Layout {
  readonly w: number
  readonly h: number
  constructor(w: number, h: number) { this.w = w; this.h = h }
  get count() { return this.w * this.h }
  x(plot: number) { return (plot % this.w) - (this.w - 1) / 2 }
  z(plot: number) { return Math.floor(plot / this.w) - (this.h - 1) / 2 }
  plot(x: number, z: number): number | null {
    const c = Math.floor(x + this.w / 2), r = Math.floor(z + this.h / 2)
    return c < 0 || r < 0 || c >= this.w || r >= this.h ? null : r * this.w + c
  }
  /** Ближайшая сторона холма: для стены, когда мышь у края. */
  side(x: number, z: number): Side {
    const d: [Side, number][] = [['back', z + this.h / 2], ['front', this.h / 2 - z], ['left', x + this.w / 2], ['right', this.w / 2 - x]]
    return d.sort((a, b) => a[1] - b[1])[0]![0]
  }
  /** Участки вдоль стороны, в порядке обхода. */
  along(side: Side): number[] {
    return Array.from({ length: this.count }, (_, i) => i).filter((i) => {
      const c = i % this.w, r = Math.floor(i / this.w)
      return side === 'back' ? r === 0 : side === 'front' ? r === this.h - 1 : side === 'left' ? c === 0 : c === this.w - 1
    })
  }
  /** Расстояние между этажами, когда слои раздвинуты: чем глубже холм, тем оно больше. */
  get gap() { return 0.34 + this.h * 0.18 }
  /** Высота земли слоя: steps это сколько слоёв над ним, open от 0 до 1. */
  y(steps: number, open: number) { return -steps * (LAYER + open * this.gap) }
}

/** Место руины внутри участка: одна стоит посередине, несколько теснятся. */
export function spot(index: number, count: number): { x: number; z: number; scale: number } {
  if (count > PLACES.length) {
    const c = Math.ceil(Math.sqrt(count)), rows = Math.ceil(count / c)
    return { x: (((index % c) + 0.5) / c - 0.5) * 0.94, z: ((Math.floor(index / c) + 0.5) / rows - 0.5) * 0.94, scale: 1.15 / c }
  }
  const set = PLACES[count - 1]!, [x, z] = set[index]!
  return { x, z, scale: count === 1 ? 1 : count === 2 ? 0.66 : 0.56 }
}

// ───────────────────────────── Камера ─────────────────────────────

/** Часть окна, свободная от интерфейса, в долях экрана. */
export interface Region { left: number; right: number; top: number; bottom: number }
export interface Pose { pitch: number; yaw: number; distance: number; target: THREE.Vector3 }

/** Ставит камеру так, чтобы коробка box заняла область region. */
export function frame(camera: THREE.PerspectiveCamera, box: THREE.Box3, region: Region, pitch: number, yaw = 0): Pose {
  const probe = camera.clone(), corner = new THREE.Vector3(), target = box.getCenter(new THREE.Vector3())
  const cx = region.left + region.right - 1, cy = 1 - (region.top + region.bottom), rw = region.right - region.left, rh = region.bottom - region.top
  let distance = 20
  const right = new THREE.Vector3(), up = new THREE.Vector3()
  for (let i = 0; i < 14; i++) {
    pose(probe, { pitch, yaw, distance, target })
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
    for (let c = 0; c < 8; c++) {
      corner.set(c & 1 ? box.max.x : box.min.x, c & 2 ? box.max.y : box.min.y, c & 4 ? box.max.z : box.min.z).project(probe)
      x0 = Math.min(x0, corner.x); x1 = Math.max(x1, corner.x); y0 = Math.min(y0, corner.y); y1 = Math.max(y1, corner.y)
    }
    distance *= Math.max((x1 - x0) / 2 / rw, (y1 - y0) / 2 / rh) ** 0.9
    // Сдвигаем прицел в плоскости экрана, пока середина коробки не встанет в середину области.
    const half = Math.tan(THREE.MathUtils.degToRad(probe.fov / 2)) * distance
    right.setFromMatrixColumn(probe.matrixWorld, 0); up.setFromMatrixColumn(probe.matrixWorld, 1)
    target.addScaledVector(right, ((x0 + x1) / 2 - cx) * half * probe.aspect * 0.9).addScaledVector(up, ((y0 + y1) / 2 - cy) * half * 0.9)
  }
  return { pitch, yaw, distance, target }
}

export function pose(camera: THREE.PerspectiveCamera, p: Pose) {
  const c = Math.cos(p.pitch)
  camera.position.set(p.target.x + Math.sin(p.yaw) * c * p.distance, p.target.y + Math.sin(p.pitch) * p.distance, p.target.z + Math.cos(p.yaw) * c * p.distance)
  camera.lookAt(p.target)
  camera.updateMatrixWorld()
}

export const mixPose = (a: Pose, b: Pose, k: number): Pose => ({
  pitch: THREE.MathUtils.lerp(a.pitch, b.pitch, k), yaw: THREE.MathUtils.lerp(a.yaw, b.yaw, k), distance: THREE.MathUtils.lerp(a.distance, b.distance, k), target: a.target.clone().lerp(b.target, k),
})
