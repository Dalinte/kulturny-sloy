import * as THREE from 'three'
import type { Era } from '../core/types.ts'
import { LAYER, ROCK, type Layout } from './layout.ts'
import { coated } from './matter.ts'

// Склоны холма. Нижние слои шире верхних, поэтому вместе они складываются в холм, а спереди он срезан, как торт.
const RIM: Record<Era, string> = { 1: '#73883f', 2: '#9c9152', 3: '#6b7a41', 4: '#7d7244', 5: '#7f8c58' }
const EARTH: Record<Era, string> = { 1: '#4e3a30', 2: '#c9b18a', 3: '#6d6e52', 4: '#80452e', 5: '#96a0a2' }
/** Насколько верхняя кромка слоя отступает от участков. Самый новый слой почти без полей. */
export const margin = (era: Era) => 0.14 + (5 - era) * 0.4

interface P { x: number; z: number }

/** Кромка слоя: от переднего левого угла вокруг холма к переднему правому. */
function outline(layout: Layout, out: number, seed: number, wobble: number): P[] {
  const w = layout.w / 2, h = layout.h / 2, r = 0.35 + out * 0.8, list: P[] = [], n = 9
  const push = (x: number, z: number, i: number) => list.push({ x: x + Math.sin(i * 2.3 + seed) * wobble, z: z + Math.cos(i * 1.7 + seed * 1.3) * wobble })
  for (let i = 0; i < n; i++) { const k = i / n; push(-w - out, h - k * (h * 2 + out - r), i ? i : 0) }
  for (let i = 0; i <= 4; i++) { const a = (i / 4) * (Math.PI / 2); push(-w - out + r - Math.cos(a) * r, -h - out + r - Math.sin(a) * r, 10 + i) }
  for (let i = 1; i < 10; i++) push(-w - out + r + (i / 10) * (w * 2 + out * 2 - r * 2), -h - out, 20 + i)
  for (let i = 0; i <= 4; i++) { const a = (i / 4) * (Math.PI / 2); push(w + out - r + Math.sin(a) * r, -h - out + r - Math.cos(a) * r, 30 + i) }
  for (let i = 1; i <= n; i++) { const k = i / n; push(w + out, -h - out + r + k * (h * 2 + out - r), 40 + i) }
  // Срез ровный: концы кромки лежат точно на передней плоскости.
  list[0]!.z = h; list[list.length - 1]!.z = h
  return list
}

/** Ближайшая точка на границе участков: от неё идёт трава до кромки. */
const inner = (layout: Layout, p: P): P => ({ x: THREE.MathUtils.clamp(p.x, -layout.w / 2, layout.w / 2), z: THREE.MathUtils.clamp(p.z, -layout.h / 2, layout.h / 2) })

const skin = coated(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true, side: THREE.DoubleSide, shadowSide: THREE.BackSide }))
const leaf = coated(new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true })), bark = coated(new THREE.MeshStandardMaterial({ color: '#5f4029', roughness: 1 }))
const grit = coated(new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }))
/** Что лежит в земле каждой эпохи: кость и кремень, черепки и мрамор, булыжник, кирпич, бетон. */
const PEBBLE: Record<Era, string[]> = { 1: ['#6b5749', '#83705f', '#cfc3a8', '#3a2c25'], 2: ['#c4603c', '#efe3c8', '#a98f66', '#b9a17a'], 3: ['#8f917a', '#a3a58e', '#5a5b45', '#6f6a55'], 4: ['#a35a3d', '#5f3222', '#3a3330', '#b98a4a'], 5: ['#c6cfd1', '#7d888b', '#2fa39b', '#8d989b'] }
/** Поверхность холма на расстоянии out от крайних участков: по ней поднимаются пришельцы и текут ручьи. */
export function hillside(out: number, top: Era): number {
  let y = 0
  for (let e = top as number; e >= 1; e--) {
    const from = margin(e as Era), to = e === 1 ? from + 0.5 : margin((e - 1) as Era)
    if (out <= from) return y
    if (out <= to) return y - LAYER * ((out - from) / (to - from))
    y -= LAYER
  }
  const foot = margin(1) + 0.5
  return y - Math.min(1, (out - foot) / 0.9) * ROCK
}

class Faces {
  private readonly pos: number[] = []
  private readonly col: number[] = []
  private s = 3
  private rnd() { this.s = (this.s * 16807) % 2147483647; return this.s / 2147483647 }
  tri(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, color: THREE.Color, jitter = 0.09) {
    const k = 1 + (this.rnd() - 0.5) * 2 * jitter
    for (const v of [a, b, c]) { this.pos.push(v.x, v.y, v.z); this.col.push(color.r * k, color.g * k, color.b * k) }
  }
  quad(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, color: THREE.Color, jitter?: number) { this.tri(a, b, c, color, jitter); this.tri(a, c, d, color, jitter) }
  mesh() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3))
    g.computeVertexNormals()
    const m = new THREE.Mesh(g, skin)
    m.castShadow = m.receiveShadow = true
    return m
  }
}

export function slope(era: Era, layout: Layout): THREE.Object3D {
  const g = new THREE.Group(), f = new Faces(), v = (p: P, y: number) => new THREE.Vector3(p.x, y, p.z)
  const a = margin(era), b = era === 1 ? a + 0.5 : margin((era - 1) as Era), low = -LAYER
  const top = outline(layout, a, era * 2.1, era === 5 ? 0 : 0.05), mid = outline(layout, (a + b) / 2 + 0.06, era * 1.3 + 4, 0.07), bottom = outline(layout, b, (era - 1) * 2.1, era === 1 ? 0.09 : 0.05)
  const grass = new THREE.Color(RIM[era]), earth = new THREE.Color(EARTH[era === 1 ? 1 : ((era - 1) as Era)]), dark = earth.clone().multiplyScalar(0.8), side = grass.clone().lerp(earth, 0.35)
  for (let i = 0; i + 1 < top.length; i++) {
    const p = top[i]!, q = top[i + 1]!
    f.quad(v(inner(layout, p), 0), v(p, 0), v(q, 0), v(inner(layout, q), 0), grass)
    f.quad(v(p, 0), v(mid[i]!, low * 0.45), v(mid[i + 1]!, low * 0.45), v(q, 0), i % 3 ? side : grass)
    f.quad(v(mid[i]!, low * 0.45), v(bottom[i]!, low), v(bottom[i + 1]!, low), v(mid[i + 1]!, low * 0.45), i % 2 ? earth : side)
  }
  // Срез спереди: по бокам от галереи видна земля слоя полосами.
  for (const s of [0, top.length - 1]) {
    const sign = s ? 1 : -1, x = (layout.w / 2) * sign, z = layout.h / 2, at = (px: number, y: number) => new THREE.Vector3(px, y, z)
    const t = top[s]!.x, m = mid[s]!.x, l = bottom[s]!.x
    f.quad(at(x, 0), at(t, 0), at(THREE.MathUtils.lerp(t, m, 0.35), low * 0.16), at(x, low * 0.16), grass, 0.03)
    f.quad(at(x, low * 0.16), at(THREE.MathUtils.lerp(t, m, 0.35), low * 0.16), at(m, low * 0.45), at(x, low * 0.45), earth, 0.03)
    f.quad(at(x, low * 0.45), at(m, low * 0.45), at(THREE.MathUtils.lerp(m, l, 0.5), low * 0.74), at(x, low * 0.74), dark, 0.03)
    f.quad(at(x, low * 0.74), at(THREE.MathUtils.lerp(m, l, 0.5), low * 0.74), at(l, low), at(x, low), earth, 0.03)
  }
  if (era === 1) {
    // Подножие: скала расходится к долине.
    const stone = new THREE.Color('#6b5f55'), moss = new THREE.Color('#5d6b38'), foot = outline(layout, b + 0.9, 9, 0.22)
    for (let i = 0; i + 1 < bottom.length; i++) f.quad(v(bottom[i]!, low), v(foot[i]!, low - ROCK), v(foot[i + 1]!, low - ROCK), v(bottom[i + 1]!, low), i % 3 ? stone : moss, 0.16)
    const z = layout.h / 2, y1 = -ROCK, y2 = low - ROCK
    for (const s of [0, bottom.length - 1]) { const x = (layout.w / 2) * (s ? 1 : -1); f.quad(new THREE.Vector3(x, low, z), new THREE.Vector3(bottom[s]!.x, low, z), new THREE.Vector3(foot[s]!.x, y2, z), new THREE.Vector3(x, y2, z), stone, 0.1) }
    f.quad(new THREE.Vector3(-layout.w / 2, y1 + 0.02, z), new THREE.Vector3(layout.w / 2, y1 + 0.02, z), new THREE.Vector3(layout.w / 2, y2, z + 0.1), new THREE.Vector3(-layout.w / 2, y2, z + 0.1), stone, 0.05)
  }
  g.add(f.mesh())
  pebbles(era, layout, g, top[0]!.x, bottom[0]!.x)
  grove(era, layout, g)
  return g
}

/** Камни, корни и черепки в срезе по бокам от галереи: ровные полосы земли оживают. */
function pebbles(era: Era, layout: Layout, g: THREE.Group, upper: number, lower: number) {
  const soil = (era === 1 ? 1 : era - 1) as Era, tones = PEBBLE[soil], n = era === 1 ? 22 : 13, edge = -layout.w / 2, low = -LAYER
  let s = era * 311 + layout.w * 7
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
  const mesh = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), grit, n * 2), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color()
  for (let i = 0; i < n * 2; i++) {
    const side = i % 2 ? 1 : -1, y = low * (0.24 + rnd() * 0.68), wide = Math.abs(THREE.MathUtils.lerp(upper, lower, y / low)) + edge - 0.12, size = 0.022 + rnd() ** 2 * 0.075
    m.compose(new THREE.Vector3(side * (layout.w / 2 + 0.08 + rnd() * Math.max(0.05, wide - 0.1)), y, layout.h / 2 - size * 0.25), q.setFromEuler(e.set(rnd() * 6, rnd() * 6, rnd() * 6)), new THREE.Vector3(size * (1 + rnd()), size, size * 0.8))
    mesh.setMatrixAt(i, m)
    mesh.setColorAt(i, c.set(tones[Math.floor(rnd() * tones.length)]!).multiplyScalar(0.8 + rnd() * 0.35))
  }
  mesh.receiveShadow = true
  g.add(mesh)
}

/** Деревья на полях слоя: у нового слоя полей почти нет, у старых они широкие. Те, что накрывает склон следующего слоя, лежат отдельно в userData.covered. */
function grove(era: Era, layout: Layout, g: THREE.Group) {
  const room = margin(era) - 0.2
  if (room < 0.2) return
  let s = era * 977 + layout.w
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
  const spots: { x: number; z: number; k: number; out: number }[] = [], n = Math.round((layout.w + layout.h * 2) * room * 2.6)
  for (let i = 0; i < n; i++) {
    const t = rnd() * (layout.w + layout.h * 2), out = 0.28 + rnd() * (room - 0.1)
    const p = t < layout.h ? { x: -layout.w / 2 - out, z: layout.h / 2 - 0.2 - t } : t < layout.h + layout.w ? { x: -layout.w / 2 + (t - layout.h), z: -layout.h / 2 - out } : { x: layout.w / 2 + out, z: -layout.h / 2 + (t - layout.h - layout.w) - 0.2 }
    if (p.z < layout.h / 2 - 0.1) spots.push({ ...p, k: 0.42 + rnd() * 0.4, out })
  }
  const edge = era === 5 ? 0 : margin((era + 1) as Era) + 0.16, covered = new THREE.Group()
  g.userData.covered = covered
  g.add(covered)
  for (const [list, home] of [[spots.filter((p) => p.out >= edge), g], [spots.filter((p) => p.out < edge), covered]] as const) {
    if (!list.length) continue
    const crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.34, 0).translate(0, 0.52, 0), leaf, list.length), trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.045, 0.06, 0.34, 5).translate(0, 0.17, 0), bark, list.length)
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color()
    list.forEach((p, i) => {
      m.compose(new THREE.Vector3(p.x, -0.02, p.z), q.setFromAxisAngle(up, rnd() * 6), new THREE.Vector3(p.k, p.k * (0.9 + rnd() * 0.5), p.k))
      crown.setMatrixAt(i, m); trunk.setMatrixAt(i, m)
      crown.setColorAt(i, c.set(rnd() > 0.8 ? '#c07a34' : rnd() > 0.5 ? '#58752f' : '#46652c'))
    })
    crown.castShadow = trunk.castShadow = true
    home.add(crown, trunk)
  }
}
