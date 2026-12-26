import * as THREE from 'three'
import { Fx } from './fx.ts'
import type { Hill } from './hill.ts'
import { clock } from './matter.ts'

// Медленная жизнь: пар над трубами, облака, птицы, поезд. Рисуется не чаще тридцати кадров в секунду и гаснет в настройке «меньше движения».

const BIRD_V = `attribute float wing; attribute float phase; uniform float uTime; varying float vShade;
void main(){ vec3 p=position; p.y+=wing*sin(uTime*9.+phase*7.)*.55; vShade=.75+.25*wing; gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(p,1.); }`
const BIRD_F = `uniform vec3 uColor; varying float vShade; void main(){ gl_FragColor=vec4(uColor*vShade,1.);
#include <colorspace_fragment>
}`

/** Стая: два треугольника крыльев на птицу, взмах считает видеокарта. */
export class Birds {
  readonly mesh: THREE.InstancedMesh
  private readonly n: number
  private readonly size: number
  private readonly m = new THREE.Matrix4()
  constructor(n: number, color: string, size = 1) {
    this.n = n
    this.size = 0.11 * size
    const g = new THREE.InstancedBufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.5, 0, 0, -0.5, 1.1, 0, -0.2, 0, 0, 0.5, -1.1, 0, -0.2, 0, 0, -0.5], 3))
    g.setAttribute('wing', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 0], 1))
    g.setAttribute('phase', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n }, (_, i) => i * 0.37), 1))
    this.mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ vertexShader: BIRD_V, fragmentShader: BIRD_F, side: THREE.DoubleSide, uniforms: { uTime: clock, uColor: { value: new THREE.Color(color) } } }), n)
    this.mesh.frustumCulled = false
  }
  private put(i: number, at: THREE.Vector3, turn: number, tilt: number, size: number) { this.mesh.setMatrixAt(i, this.m.compose(at, new THREE.Quaternion().setFromEuler(new THREE.Euler(0, turn, tilt, 'YXZ')), new THREE.Vector3().setScalar(size))) }
  /** Кружит над точкой. come от 0 до 1 слетаются, gone больше 0 разлетаются. */
  circle(t: number, at: THREE.Vector3, radius: number, speed: number, come: number, gone: number) {
    for (let i = 0; i < this.n; i++) {
      const a = t * speed + (i / this.n) * Math.PI * 2 + Math.sin(i * 5) * 0.3, r = radius * (0.7 + 0.45 * Math.abs(Math.sin(i * 2.3))) + (1 - come) * 6 + gone * gone * 9
      this.put(i, new THREE.Vector3(at.x + Math.cos(a) * r, at.y + Math.sin(t * 1.3 + i) * 0.18 + (i % 3) * 0.24 + (1 - come) * 2 + gone * 2, at.z + Math.sin(a) * r * 0.6), -a, -0.35, this.size)
    }
    this.mesh.instanceMatrix.needsUpdate = true
  }
  /** Летит клином: k это путь слева направо. */
  wedge(k: number, y: number, z: number, wide: number, t: number) {
    for (let i = 0; i < this.n; i++) { const row = Math.ceil(i / 2), side = i % 2 ? 1 : -1; this.put(i, new THREE.Vector3(-wide + k * wide * 2 - row * 0.42, y + Math.sin(t * 0.9 + i) * 0.05 - row * 0.03, z + side * row * 0.34), Math.PI / 2, 0, this.size) }
    this.mesh.instanceMatrix.needsUpdate = true
  }
}

/** Над какими домами вьётся пар: дым и огонь уже есть в моделях, здесь только лёгкое продолжение. */
const STEAM: Record<string, [string, number]> = {
  campfire: ['#cfc4b6', 0.13], potteryPit: ['#efe6d9', 0.13], foundry: ['#b9aea6', 0.13], oracle: ['#e4dcf2', 0.1], forge: ['#b3a9a2', 0.13], alchemist: ['#a5ea6a', 0.11],
  factory: ['#f1ebe1', 0.16], blastFurnace: ['#a89e98', 0.17], brewery: ['#f1ebe1', 0.12], railStation: ['#f1ebe1', 0.12], atomPlant: ['#f6f4ee', 0.2],
}

export class Life {
  private readonly h: Hill
  private readonly fx: Fx
  private readonly group = new THREE.Group()
  private readonly flock: Birds
  private spots: { at: THREE.Vector3; color: string; size: number; next: number }[] = []
  private stop: (() => void) | null = null
  private t = 0
  private on = false

  constructor(h: Hill) {
    this.h = h
    this.fx = new Fx(h.stage, h.front, true)
    this.flock = new Birds(7, '#4a4440', 1.25)
    this.group.add(this.flock.mesh)
    h.front.add(this.group)
  }
  set(on: boolean) {
    this.on = on
    this.group.visible = on
    if (on && !this.stop) this.stop = this.h.stage.ambient((dt) => { this.h.sky.step(dt); this.step(dt) })
    if (!on) { this.stop?.(); this.stop = null; this.fx.clear() }
  }
  /** Трубы нового города: самая высокая точка каждой дымящей модели. */
  refresh() {
    this.spots = []
    if (!this.h.state) return
    for (const p of this.h.pieces.values()) {
      const steam = STEAM[p.id]
      if (p.ruin || p.cursed || !steam) continue
      const top = this.peak(p.model)
      p.group.updateWorldMatrix(true, false)
      this.spots.push({ at: top.applyMatrix4(p.group.matrixWorld), color: steam[0], size: steam[1], next: Math.random() * 1.2 })
    }
  }
  private peak(model: THREE.Object3D): THREE.Vector3 {
    const known = model.userData.peak as THREE.Vector3 | undefined
    if (known) return known.clone()
    let y = -1
    const sum = new THREE.Vector3(), v = new THREE.Vector3()
    let n = 0
    model.traverse((o) => { if (o instanceof THREE.Mesh) { const p = o.geometry.attributes.position!; for (let i = 0; i < p.count; i++) y = Math.max(y, p.getY(i)) } })
    model.traverse((o) => { if (o instanceof THREE.Mesh) { const p = o.geometry.attributes.position!; for (let i = 0; i < p.count; i++) if (p.getY(i) > y - 0.05) { sum.add(v.fromBufferAttribute(p, i)); n++ } } })
    model.userData.peak = sum.divideScalar(Math.max(1, n))
    return (model.userData.peak as THREE.Vector3).clone()
  }
  step(dt: number) {
    if (!this.on) return
    this.t += dt
    this.h.world.live(dt)
    if (!this.h.dooms.busy) for (const s of this.spots) if ((s.next -= dt) <= 0) {
      s.next = 0.5 + Math.random() * 0.45
      this.fx.burst({ at: s.at, color: s.color, count: 1, spread: 0.02, speed: 0.03, up: 0.34, size: s.size * 1.7, grow: 1.7, life: 2.3, gravity: -0.05, alpha: 0.34, wind: 0.1 })
    }
    // Стая пролетает раз в полминуты.
    const lap = (this.t % 34) / 15
    this.flock.mesh.visible = lap < 1
    if (lap < 1) this.flock.wedge(lap, this.h.top.group.position.y + 1.5 + Math.sin(lap * 3) * 0.5, -5.5, 11, this.t)
  }
}
