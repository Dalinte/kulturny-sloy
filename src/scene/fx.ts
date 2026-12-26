import * as THREE from 'three'
import type { Stage } from './stage.ts'

interface Bit { p: THREE.Vector3; v: THREE.Vector3; age: number; life: number; size: number; grow: number; color: THREE.Color; gravity: number; alpha: number }

const MAX = 1400
const VERT = `attribute float size; attribute vec4 tint; varying vec4 vTint; uniform float scale;
void main(){ vTint=tint; vec4 mv=modelViewMatrix*vec4(position,1.); gl_PointSize=size*scale/-mv.z; gl_Position=projectionMatrix*mv; }`
const FRAG = `varying vec4 vTint; uniform float soft;
void main(){ float d=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,soft,d)*vTint.a; if(a<.01) discard; gl_FragColor=vec4(vTint.rgb,a); }`

/** Частицы двух видов: пыль и дым перекрывают, искры и огонь складываются со светом. */
class Cloud {
  readonly points: THREE.Points
  private readonly bits: Bit[] = []
  private readonly pos = new Float32Array(MAX * 3)
  private readonly size = new Float32Array(MAX)
  private readonly tint = new Float32Array(MAX * 4)
  private readonly material: THREE.ShaderMaterial

  constructor(add: boolean) {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('tint', new THREE.BufferAttribute(this.tint, 4).setUsage(THREE.DynamicDrawUsage))
    g.setDrawRange(0, 0)
    this.material = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { scale: { value: 1000 }, soft: { value: add ? 0 : 0.35 } }, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending })
    this.points = new THREE.Points(g, this.material)
    this.points.frustumCulled = false
    this.points.renderOrder = 5
  }
  push(b: Bit) { if (this.bits.length < MAX) this.bits.push(b) }
  get size_() { return this.bits.length }
  clear() { this.bits.length = 0; this.points.geometry.setDrawRange(0, 0) }
  step(dt: number, height: number) {
    this.material.uniforms.scale!.value = height
    let n = 0
    for (let i = 0; i < this.bits.length; i++) {
      const b = this.bits[i]!
      b.age += dt
      if (b.age >= b.life) { this.bits[i] = this.bits[this.bits.length - 1]!; this.bits.pop(); i--; continue }
      b.v.y -= b.gravity * dt
      b.v.multiplyScalar(1 - Math.min(0.9, dt * 1.4))
      b.p.addScaledVector(b.v, dt)
      const k = b.age / b.life
      b.p.toArray(this.pos, n * 3)
      this.size[n] = b.size * (1 + b.grow * k)
      b.color.toArray(this.tint, n * 4)
      this.tint[n * 4 + 3] = b.alpha * (k < 0.12 ? k / 0.12 : 1 - ((k - 0.12) / 0.88) ** 1.6)
      n++
    }
    const g = this.points.geometry
    g.setDrawRange(0, n)
    for (const a of ['position', 'size', 'tint']) g.attributes[a]!.needsUpdate = true
  }
}

export interface Burst { at: THREE.Vector3; color: THREE.ColorRepresentation; count: number; spread?: number; speed?: number; up?: number; size?: number; grow?: number; life?: number; gravity?: number; glow?: boolean; alpha?: number }

export class Fx {
  private readonly dust = new Cloud(false)
  private readonly light = new Cloud(true)
  private readonly stage: Stage
  private running = false
  /** Меньше движения: частиц втрое меньше. */
  calm = false

  constructor(stage: Stage) { this.stage = stage; stage.scene.add(this.dust.points, this.light.points) }

  burst(b: Burst) {
    const cloud = b.glow ? this.light : this.dust, color = new THREE.Color(b.color), spread = b.spread ?? 0.3, speed = b.speed ?? 0.8, n = Math.ceil(b.count * (this.calm ? 0.34 : 1))
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * spread, s = speed * (0.4 + Math.random() * 0.8)
      cloud.push({
        p: new THREE.Vector3(b.at.x + Math.cos(a) * r, b.at.y + Math.random() * 0.08, b.at.z + Math.sin(a) * r),
        v: new THREE.Vector3(Math.cos(a) * s, (b.up ?? 0.6) * (0.5 + Math.random() * 0.8), Math.sin(a) * s),
        age: 0, life: (b.life ?? 0.9) * (0.7 + Math.random() * 0.6), size: (b.size ?? 0.16) * (0.7 + Math.random() * 0.6), grow: b.grow ?? (b.glow ? -0.5 : 1.4),
        color: color.clone().multiplyScalar(0.85 + Math.random() * 0.3), gravity: b.gravity ?? (b.glow ? 1.2 : 0.1), alpha: b.alpha ?? (b.glow ? 1 : 0.55),
      })
    }
    this.run()
  }
  clear() { this.dust.clear(); this.light.clear() }
  private run() {
    if (this.running) return
    this.running = true
    this.stage.animate((dt) => {
      const h = this.stage.canvas.clientHeight * Math.min(devicePixelRatio, 2) * 1.75
      this.dust.step(dt, h)
      this.light.step(dt, h)
      if (this.dust.size_ + this.light.size_ > 0) return true
      this.running = false
      return false
    })
  }
}

// ───────────────────────────── Лучи ─────────────────────────────

/** Нить красится обычным цветом, ореол складывается со светом: так луч не выгорает в белый. */
const beamMaterial = (color: THREE.ColorRepresentation, opacity: number, glow: boolean) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending, depthTest: false, depthWrite: false, toneMapped: false })

/** Прямой луч от руины вверх к зданию: яркая нить в мягком столбе света. */
export function ray(from: THREE.Vector3, to: THREE.Vector3, color: THREE.ColorRepresentation): THREE.Object3D {
  const g = new THREE.Group(), len = Math.max(0.05, from.distanceTo(to)), dir = to.clone().sub(from).normalize()
  for (const [r, o, glow] of [[0.07, 0.2, true], [0.017, 0.95, false]] as const) g.add(new THREE.Mesh(new THREE.CylinderGeometry(r * 0.8, r * 1.5, len, 8, 1, true).translate(0, len / 2, 0), beamMaterial(color, o, glow)))
  g.position.copy(from)
  g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir)
  g.renderOrder = 20
  return g
}

/** Дуга по поверхности от соседа. */
export function arc(from: THREE.Vector3, to: THREE.Vector3, color: THREE.ColorRepresentation, height = 0.55): THREE.Object3D {
  const mid = from.clone().lerp(to, 0.5)
  mid.y += height
  const curve = new THREE.QuadraticBezierCurve3(from, mid, to), g = new THREE.Group()
  for (const [r, o, glow] of [[0.045, 0.2, true], [0.014, 0.95, false]] as const) g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 18, r, 6), beamMaterial(color, o, glow)))
  g.renderOrder = 20
  return g
}

/** Столб света сквозь весь выбранный столбец. */
export function shaft(height: number, color: THREE.ColorRepresentation, opacity = 0.16): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.94, height, 0.94).translate(0, -height / 2, 0), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false, toneMapped: false }))
  m.renderOrder = 8
  return m
}

export function dispose(o: THREE.Object3D) {
  o.removeFromParent()
  o.traverse((x) => { if (x instanceof THREE.Mesh && x.userData.own !== false) { x.geometry.dispose(); (x.material as THREE.Material).dispose() } })
}
