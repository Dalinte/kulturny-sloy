import * as THREE from 'three'
import type { Models } from './models.ts'

// Долина вокруг холма: луга, река, лес, горы и вулкан в закатной дымке. Рисуется один раз и дальше только сдвигается вниз.
export const HAZE = '#e3b48c'
const SKY = ['#6f9cbb', '#a9bfc4', '#f3cfa2', '#f6b98a'] as const

function noise(x: number, z: number) {
  return Math.sin(x * 0.31 + z * 0.17) * 0.5 + Math.sin(x * 0.13 - z * 0.29 + 1.7) * 0.8 + Math.sin((x + z) * 0.07 + 0.4) * 1.1
}
/** Река огибает холм слева и уходит вправо к горам. */
const river = (x: number) => -9 - Math.sin(x * 0.12) * 4 - x * 0.18

export class World {
  readonly group = new THREE.Group()
  private readonly rnd: () => number
  /** Жерло вулкана: отсюда идёт дым и начинается извержение. */
  readonly crater = new THREE.Vector3(17, 5.2, -34)
  readonly volcano = new THREE.Group()

  constructor(scene: THREE.Scene) {
    let s = 7
    this.rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
    scene.fog = new THREE.Fog(HAZE, 15, 62)
    scene.background = new THREE.Color(HAZE)
    this.group.add(this.sky(), this.land(), this.water())
    this.forest()
    this.mountains()
    scene.add(this.group)
  }

  /** Готовые модели даль получает позже: пока их нет, стоят простые формы. */
  adopt(models: Models) {
    if (models.has('volcano')) {
      this.volcano.clear()
      const v = models.make('volcano')
      v.scale.setScalar(9)
      this.volcano.add(v)
    }
  }

  private sky() {
    const g = new THREE.SphereGeometry(120, 24, 16), pos = g.attributes.position!, col = new Float32Array(pos.count * 3)
    const stops = SKY.map((c) => new THREE.Color(c)).reverse(), c = new THREE.Color()
    for (let i = 0; i < pos.count; i++) {
      const k = THREE.MathUtils.clamp(pos.getY(i) / 70, 0, 0.999) * (stops.length - 1), a = Math.floor(k)
      c.copy(stops[a]!).lerp(stops[a + 1]!, k - a).toArray(col, i * 3)
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false }))
  }

  private land() {
    const g = new THREE.PlaneGeometry(170, 130, 150, 116).rotateX(-Math.PI / 2).toNonIndexed(), pos = g.attributes.position!
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i) - 22, far = Math.max(0, Math.hypot(x, z) - 7) / 20, bank = THREE.MathUtils.smoothstep(Math.abs(z - river(x)), 0.6, 2.6)
      pos.setY(i, (noise(x, z) * 0.55 * Math.min(1.6, far) + Math.max(0, far - 1.2) * 0.5) * bank - (1 - bank) * 0.5)
      pos.setZ(i, z)
    }
    g.computeVertexNormals()
    const col = new Float32Array(pos.count * 3), n = g.attributes.normal!, c = new THREE.Color(), tones = ['#5f6f35', '#556630', '#6d7a3a', '#80753c', '#8d7c45'].map((t) => new THREE.Color(t))
    for (let i = 0; i < pos.count; i += 3) {
      const x = pos.getX(i), z = pos.getZ(i), field = Math.floor((Math.sin(Math.floor((x + z * 0.3) / 2.3) * 12.9 + Math.floor((z - x * 0.2) / 1.7) * 78.2) * 43758.5) % 5 + 5) % 5
      c.copy(tones[field]!).multiplyScalar(0.66 + n.getY(i) * 0.3 + this.rnd() * 0.1)
      for (let k = 0; k < 3; k++) c.toArray(col, (i + k) * 3)
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }))
    m.receiveShadow = true
    return m
  }

  private water() {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(170, 60).rotateX(-Math.PI / 2).translate(0, -0.34, -26), new THREE.MeshStandardMaterial({ color: '#4f8894', roughness: 0.22, metalness: 0.2 }))
    m.receiveShadow = true
    return m
  }

  private forest() {
    const spots: [number, number, number][] = []
    for (let i = 0; i < 5000 && spots.length < 900; i++) {
      const x = (this.rnd() - 0.5) * 70, z = 11 - this.rnd() * 60, d = Math.hypot(x * 0.8, z)
      if (d < 6.6 || Math.abs(z - river(x)) < 2.4 || noise(x * 1.7, z * 1.7) < 0.1) continue
      spots.push([x, z, 0.45 + this.rnd() * 0.75])
    }
    const crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.42, 0).translate(0, 0.62, 0), new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }), spots.length)
    const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.07, 0.4, 5).translate(0, 0.2, 0), new THREE.MeshStandardMaterial({ color: '#6b4a2f', roughness: 1 }), spots.length)
    const m = new THREE.Matrix4(), c = new THREE.Color(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0)
    spots.forEach(([x, z, k], i) => {
      const far = Math.max(0, Math.hypot(x, z) - 7) / 20, y = noise(x, z) * 0.55 * Math.min(1.6, far) + Math.max(0, far - 1.2) * 0.5
      m.compose(new THREE.Vector3(x, y - 0.05, z), q.setFromAxisAngle(up, this.rnd() * 6), new THREE.Vector3(k, k * (0.9 + this.rnd() * 0.5), k))
      crown.setMatrixAt(i, m); trunk.setMatrixAt(i, m)
      crown.setColorAt(i, c.set(this.rnd() > 0.86 ? '#b8752f' : this.rnd() > 0.5 ? '#4d6b2c' : '#3f5a27'))
    })
    this.group.add(crown, trunk)
  }

  private mountains() {
    const g = new THREE.ConeGeometry(1, 1, 7, 3).translate(0, 0.5, 0).toNonIndexed(), p = g.attributes.position!, col = new Float32Array(p.count * 3), snow = new THREE.Color('#f4ead9'), rock = new THREE.Color('#8d8f9d')
    g.computeVertexNormals()
    for (let i = 0; i < p.count; i += 3) { const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3; for (let k = 0; k < 3; k++) (y > 0.62 ? snow : rock).toArray(col, (i + k) * 3) }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    const list = Array.from({ length: 26 }, (_, i) => { const a = -1.35 + (i / 25) * 2.7 + this.rnd() * 0.08, d = 46 + this.rnd() * 16; return { x: Math.sin(a) * d * 1.15, z: -Math.cos(a) * d, h: 6 + this.rnd() * 9 } }).filter((v) => Math.abs(v.x - 17) > 6)
    const mesh = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }), list.length), m = new THREE.Matrix4()
    list.forEach((v, i) => mesh.setMatrixAt(i, m.compose(new THREE.Vector3(v.x, -1, v.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), i), new THREE.Vector3(v.h * 0.95, v.h, v.h * 0.95))))
    this.group.add(mesh)
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 6.6, 6.4, 9, 2).translate(0, 3.2, 0), new THREE.MeshStandardMaterial({ color: '#a9826f', roughness: 1, flatShading: true, fog: false }))
    const lava = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.2, 9).translate(0, 6.35, 0), new THREE.MeshBasicMaterial({ color: '#ff8a3c', fog: false }))
    this.volcano.add(cone, lava)
    this.volcano.position.set(17, -1.1, -34)
    this.group.add(this.volcano)
  }
}
