import * as THREE from 'three'
import type { DoomId } from '../core/types.ts'
import { dispose, Flames, Fx, halo } from './fx.ts'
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
  factory: ['#f1ebe1', 0.16], blastFurnace: ['#a89e98', 0.17], brewery: ['#f1ebe1', 0.12], brickworks: ['#b3a49a', 0.15], shamanHut: ['#bfe0d2', 0.1], railStation: ['#f1ebe1', 0.12], atomPlant: ['#f6f4ee', 0.2],
}

export class Life {
  private readonly h: Hill
  private readonly fx: Fx
  private readonly group = new THREE.Group()
  private readonly flock: Birds
  /** Крылья мельниц. */
  private sails: THREE.Object3D[] = []
  private spots: { at: THREE.Vector3; color: string; size: number; next: number }[] = []
  private stop: (() => void) | null = null
  private t = 0
  private steam = 0
  private vent = 0
  private on = false
  /** Предвестие: какая катастрофа близко и насколько, от 0 до 1. */
  private sign: { id: DoomId; near: number } | null = null
  private readonly hints = new THREE.Group()
  private campfires: Flames | null = null
  private star: THREE.Sprite | null = null
  private pause = 3

  constructor(h: Hill) {
    this.h = h
    this.fx = new Fx(h.stage, h.front, true)
    this.flock = new Birds(7, '#4a4440', 1.25)
    this.group.add(this.flock.mesh)
    this.group.add(this.hints)
    h.front.add(this.group)
  }
  /** Последние два поколения эпохи: небо уже темнеет, а в долине видно, что именно идёт. */
  warn(id: DoomId | null, near: number) {
    if (this.sign?.id === id && this.sign?.near === near) return
    this.sign = id && near > 0 ? { id, near } : null
    for (const o of [...this.hints.children]) dispose(o)
    this.campfires = this.star = null
    if (!this.sign) return
    if (id === 'invasion') {
      // Костры чужого войска у подножия гор.
      this.campfires = new Flames(40)
      this.hints.add(this.campfires.mesh)
      for (let i = 0; i < (near > 0.4 ? 34 : 16); i++) { const side = i % 2 ? 1 : -1; this.campfires.light(this.h.world.surface(side * (6.5 + Math.random() * 7), -3 - Math.random() * 9), 0.22, 0.4, i * 0.02) }
    }
    if (id === 'meteor') { this.star = halo('#fff2cc', near > 0.4 ? 4.6 : 3, 0.8); this.hints.add(this.star) }
  }
  private omen(dt: number) {
    const s = this.sign, h = this.h, w = h.world
    if (!s || h.dooms.busy) return
    const strong = s.near > 0.4
    this.campfires?.step(dt)
    // Звезда висит в небе прямо над участком удара.
    if (this.star) { const eye = h.stage.camera.position, p = h.state?.doom.plot ?? 0; this.star.position.copy(w.sky(Math.atan2(h.layout.x(p) - eye.x, eye.z - h.layout.z(p)), 6.1)); this.star.material.opacity = 0.66 + 0.14 * Math.sin(this.t * 2.3) }
    if ((this.pause -= dt) > 0) return
    if (s.id === 'fire') {
      this.pause = strong ? 0.22 : 0.4
      for (const [x, z] of [[-10, -9], [8.5, -10], [13, -5], [-13, -3]].slice(0, strong ? 4 : 2) as [number, number][]) this.fx.puff({ at: w.surface(x, z), color: '#4b3d39', tint: '#75625a', hot: '#c9541f', count: 1, size: strong ? 0.6 : 0.42, spread: 0.3, up: 1.2, life: 2.8, wind: 0.5 })
    } else if (s.id === 'quake') {
      this.pause = strong ? 3.2 : 6
      h.shake(0.7, strong ? 0.022 : 0.012)
      for (const side of [-1, 1]) this.fx.burst({ at: new THREE.Vector3(side * (h.layout.w / 2 + 0.5), h.top.group.position.y - 0.4, 0.6), color: '#c9ad84', count: 9, spread: 0.8, size: 0.4, up: 0.4, life: 1.6 })
    } else this.pause = 1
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
    this.sails = []
    if (!this.h.state) return
    // Зола ещё дымится.
    this.h.state.plots.forEach((s, p) => { if (s.ash) this.spots.push({ at: this.h.at(p, 0.1), color: '#8f867f', size: 0.12, next: Math.random() }) })
    for (const p of this.h.pieces.values()) {
      const steam = STEAM[p.id], sails = p.ruin || p.cursed ? undefined : p.model.children.find((o) => o.name.endsWith('_sails'))
      if (sails) this.sails.push(sails)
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
    for (const o of this.sails) o.rotation.z -= dt * 0.55
    if (!this.h.dooms.busy) for (const s of this.spots) if ((s.next -= dt) <= 0) {
      s.next = 0.5 + Math.random() * 0.45
      this.fx.burst({ at: s.at, color: s.color, count: 1, spread: 0.02, speed: 0.03, up: 0.34, size: s.size * 1.7, grow: 1.7, life: 2.3, gravity: -0.05, alpha: 0.34, wind: 0.1 })
    }
    this.omen(dt)
    this.h.signs.tick(dt, this.t, this.fx)
    // Вулкан курится всегда, а перед извержением валит чёрный дым.
    if (!this.h.dooms.busy && (this.vent -= dt) <= 0) {
      const angry = this.sign?.id === 'eruption' ? this.sign.near : 0
      this.vent = angry ? 0.16 : 0.75
      this.fx.puff({ at: this.h.world.vent(), color: angry ? '#4a3c3a' : '#a59890', tint: angry ? '#6d5a55' : '#d8cabd', hot: '#ff9a4a', count: 1, size: 0.85 + angry * 2, spread: 0.5, speed: 0.3, up: 1.5 + angry * 4, life: angry ? 3.6 : 4.4, wind: 0.7, far: true })
    }
    const funnel = this.h.world.funnel()
    if (funnel && (this.steam -= dt) <= 0) { this.steam = 0.22; this.fx.puff({ at: funnel, color: '#f6efe4', count: 1, size: 0.17, spread: 0.02, up: 0.35, life: 1.8, wind: -0.25 }) }
    // Стая пролетает раз в полминуты.
    const lap = (this.t % 34) / 15, ravens = this.sign?.id === 'plague'
    this.flock.mesh.visible = lap < 1 || ravens
    if (ravens) this.flock.circle(this.t, new THREE.Vector3(0, this.h.top.group.position.y + 1.45, -0.8), 2.9, 0.75, 1, 0)
    else if (lap < 1) this.flock.wedge(lap, this.h.top.group.position.y + 1.5 + Math.sin(lap * 3) * 0.5, -5.5, 11, this.t)
  }
}
