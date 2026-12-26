import * as THREE from 'three'
import { clock } from './matter.ts'
import type { Stage } from './stage.ts'

interface Bit { p: THREE.Vector3; v: THREE.Vector3; age: number; life: number; size: number; grow: number; color: THREE.Color; gravity: number; alpha: number }

const MAX = 1800
const VERT = `attribute float size; attribute vec4 tint; varying vec4 vTint; uniform float scale;
void main(){ vTint=tint; vec4 mv=modelViewMatrix*vec4(position,1.); gl_PointSize=min(420.,size*scale/-mv.z); gl_Position=projectionMatrix*mv; }`
const FRAG = `varying vec4 vTint; uniform float soft;
void main(){ float d=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,soft,d)*vTint.a; if(a<.01) discard; gl_FragColor=vec4(vTint.rgb,a);
#include <colorspace_fragment>
}`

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
    this.points.renderOrder = add ? 7 : 6
  }
  push(b: Bit) { if (this.bits.length < MAX) this.bits.push(b) }
  get count() { return this.bits.length }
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

interface Solid { p: THREE.Vector3; v: THREE.Vector3; age: number; life: number; from: number; to: number; spin: THREE.Vector3; gravity: number; hot: THREE.Color | null; color: THREE.Color; floor: number; drag: number }
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0)

/** Объёмные комья: клубы дыма и обломки. Освещены солнцем, как весь город, поэтому не выглядят наклейкой. */
class Solids {
  readonly mesh: THREE.InstancedMesh
  private readonly bits: Solid[] = []
  private readonly max: number
  private readonly m = new THREE.Matrix4()
  private readonly q = new THREE.Quaternion()
  private readonly e = new THREE.Euler()
  private readonly s = new THREE.Vector3()
  private readonly c = new THREE.Color()
  constructor(geometry: THREE.BufferGeometry, material: THREE.Material, max: number, shadow: boolean) {
    this.max = max
    this.mesh = new THREE.InstancedMesh(geometry, material, max)
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3)
    this.mesh.frustumCulled = false
    this.mesh.castShadow = shadow
    this.mesh.count = 0
  }
  push(b: Solid) { if (this.bits.length < this.max) this.bits.push(b) }
  get count() { return this.bits.length }
  clear() { this.bits.length = 0; this.mesh.count = 0 }
  step(dt: number) {
    let n = 0
    for (let i = 0; i < this.bits.length; i++) {
      const b = this.bits[i]!
      b.age += dt
      if (b.age >= b.life) { this.bits[i] = this.bits[this.bits.length - 1]!; this.bits.pop(); i--; continue }
      b.v.y -= b.gravity * dt
      b.v.multiplyScalar(1 - Math.min(0.9, dt * b.drag))
      b.p.addScaledVector(b.v, dt)
      if (b.gravity > 0 && b.p.y < b.floor && b.v.y < 0) { b.p.y = b.floor; b.v.y *= -0.32; b.v.x *= 0.6; b.v.z *= 0.6; b.spin.multiplyScalar(0.5) }
      const k = b.age / b.life, size = (b.from + (b.to - b.from) * (1 - (1 - Math.min(1, k * 1.5)) ** 2)) * (k > 0.62 ? 1 - ((k - 0.62) / 0.38) ** 2 : 1)
      this.e.set(b.spin.x * b.age, b.spin.y * b.age, b.spin.z * b.age)
      this.mesh.setMatrixAt(n, size > 0.002 ? this.m.compose(b.p, this.q.setFromEuler(this.e), this.s.setScalar(size)) : HIDDEN)
      this.mesh.setColorAt(n, b.hot ? this.c.copy(b.hot).lerp(b.color, Math.min(1, k * 4.2)) : b.color)
      n++
    }
    this.mesh.count = n
    this.mesh.instanceMatrix.needsUpdate = true
    this.mesh.instanceColor!.needsUpdate = true
  }
}

export interface Burst { at: THREE.Vector3; color: THREE.ColorRepresentation; count: number; spread?: number; speed?: number; up?: number; size?: number; grow?: number; life?: number; gravity?: number; glow?: boolean; alpha?: number; wind?: number }
export interface Puff { at: THREE.Vector3; color: THREE.ColorRepresentation; count: number; spread?: number; speed?: number; up?: number; size?: number; life?: number; hot?: THREE.ColorRepresentation; wind?: number; gravity?: number; far?: boolean; tint?: THREE.ColorRepresentation }
export interface Rubble { at: THREE.Vector3; color: THREE.ColorRepresentation; count: number; spread?: number; speed?: number; up?: number; size?: number; life?: number; floor?: number; hot?: THREE.ColorRepresentation }

export class Fx {
  private readonly dust = new Cloud(false)
  private readonly light = new Cloud(true)
  private readonly smoke: Solids
  private readonly stones: Solids
  /** Дым вдали, над вулканом: дымка долины его не съедает. */
  private readonly plume: Solids
  private readonly stage: Stage
  /** Частицы медленной жизни не заставляют сцену рисовать шестьдесят кадров. */
  private readonly slow: boolean
  private running = false
  /** Меньше движения: частиц втрое меньше. */
  calm = false

  constructor(stage: Stage, parent: THREE.Object3D, slow = false) {
    this.stage = stage
    this.slow = slow
    this.smoke = new Solids(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }), 420, false)
    this.stones = new Solids(new THREE.DodecahedronGeometry(1, 0).scale(1, 0.75, 0.85), new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true }), 360, true)
    this.plume = new Solids(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true, fog: false }), 260, false)
    parent.add(this.dust.points, this.light.points, this.smoke.mesh, this.stones.mesh, this.plume.mesh)
  }

  private many(count: number) { return Math.ceil(count * (this.calm ? 0.34 : 1)) }

  burst(b: Burst) {
    const cloud = b.glow ? this.light : this.dust, color = new THREE.Color(b.color), spread = b.spread ?? 0.3, speed = b.speed ?? 0.8, n = this.many(b.count)
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * spread, s = speed * (0.4 + Math.random() * 0.8)
      cloud.push({
        p: new THREE.Vector3(b.at.x + Math.cos(a) * r, b.at.y + Math.random() * 0.08, b.at.z + Math.sin(a) * r),
        v: new THREE.Vector3(Math.cos(a) * s + (b.wind ?? 0), (b.up ?? 0.6) * (0.5 + Math.random() * 0.8), Math.sin(a) * s),
        age: 0, life: (b.life ?? 0.9) * (0.7 + Math.random() * 0.6), size: (b.size ?? 0.16) * (0.7 + Math.random() * 0.6), grow: b.grow ?? (b.glow ? -0.5 : 1.4),
        color: color.clone().multiplyScalar(0.85 + Math.random() * 0.3), gravity: b.gravity ?? (b.glow ? 1.2 : 0.1), alpha: b.alpha ?? (b.glow ? 1 : 0.5),
      })
    }
    this.run()
  }
  /** Клубы дыма. hot: цвет, с которым клуб рождается, пока он близко к огню. */
  puff(b: Puff) {
    const color = new THREE.Color(b.color), other = new THREE.Color(b.tint ?? b.color), spread = b.spread ?? 0.1, speed = b.speed ?? 0.12, n = this.many(b.count)
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * spread, s = speed * (0.4 + Math.random() * 0.8), size = (b.size ?? 0.14) * (0.5 + Math.random() ** 1.6 * 1.05)
      ;(b.far ? this.plume : this.smoke).push({
        p: new THREE.Vector3(b.at.x + Math.cos(a) * r, b.at.y, b.at.z + Math.sin(a) * r), v: new THREE.Vector3(Math.cos(a) * s + (b.wind ?? 0.12), (b.up ?? 0.6) * (0.75 + Math.random() * 0.5), Math.sin(a) * s),
        age: 0, life: (b.life ?? 1.6) * (0.75 + Math.random() * 0.5), from: size * 0.35, to: size, spin: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5), gravity: b.gravity ?? 0, floor: -99, drag: 0.7,
        color: color.clone().lerp(other, Math.random()).multiplyScalar(0.8 + Math.random() * 0.35), hot: b.hot ? new THREE.Color(b.hot).lerp(color, Math.random() * 0.55) : null,
      })
    }
    this.run()
  }
  /** Обломки: летят, падают на floor и подпрыгивают. */
  rubble(b: Rubble) {
    const color = new THREE.Color(b.color), spread = b.spread ?? 0.25, speed = b.speed ?? 1.1, n = this.many(b.count)
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * spread, s = speed * (0.3 + Math.random() * 0.9), size = (b.size ?? 0.05) * (0.5 + Math.random() * 0.9)
      this.stones.push({
        p: new THREE.Vector3(b.at.x + Math.cos(a) * r, b.at.y + Math.random() * 0.25, b.at.z + Math.sin(a) * r), v: new THREE.Vector3(Math.cos(a) * s, (b.up ?? 2.2) * (0.4 + Math.random() * 0.8), Math.sin(a) * s),
        age: 0, life: (b.life ?? 1.5) * (0.7 + Math.random() * 0.6), from: size, to: size, spin: new THREE.Vector3((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14), gravity: 7.5, floor: (b.floor ?? b.at.y) + size * 0.5, drag: 0.35,
        color: color.clone().multiplyScalar(0.75 + Math.random() * 0.45), hot: b.hot ? new THREE.Color(b.hot) : null,
      })
    }
    this.run()
  }
  clear() { this.dust.clear(); this.light.clear(); this.smoke.clear(); this.stones.clear(); this.plume.clear() }
  private run() {
    if (this.running) return
    this.running = true
    this.stage[this.slow ? 'ambient' : 'animate']((dt) => {
      const h = this.stage.canvas.clientHeight * Math.min(devicePixelRatio, 2) * 1.75
      this.dust.step(dt, h)
      this.light.step(dt, h)
      this.smoke.step(dt)
      this.stones.step(dt)
      this.plume.step(dt)
      if (this.dust.count + this.light.count + this.smoke.count + this.stones.count + this.plume.count > 0) return true
      this.running = false
      return false
    })
  }
}

// ───────────────────────────── Лучи ─────────────────────────────

/** Нить красится обычным цветом, ореол складывается со светом: так луч не выгорает в белый. */
const beamMaterial = (color: THREE.ColorRepresentation, opacity: number, glow: boolean) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending, depthTest: false, depthWrite: false, toneMapped: false, fog: false })

/** Прямой луч от руины вверх к зданию: яркая нить в мягком столбе света. */
export function ray(from: THREE.Vector3, to: THREE.Vector3, color: THREE.ColorRepresentation, wide = 1): THREE.Object3D {
  const g = new THREE.Group(), len = Math.max(0.05, from.distanceTo(to)), dir = to.clone().sub(from).normalize()
  for (const [r, o, glow] of [[0.07, 0.2, true], [0.017, 0.95, false]] as const) g.add(new THREE.Mesh(new THREE.CylinderGeometry(r * 0.8 * wide, r * 1.5 * wide, len, 8, 1, true).translate(0, len / 2, 0), beamMaterial(color, o, glow)))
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
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.94, height, 0.94).translate(0, -height / 2, 0), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false, toneMapped: false, fog: false }))
  m.renderOrder = 8
  return m
}

const halos = new Map<string, THREE.Texture>()
function haloTexture(): THREE.Texture {
  const old = halos.get('soft')
  if (old) return old
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const x = c.getContext('2d')!, g = x.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [k, a] of [[0, 1], [0.18, 0.62], [0.42, 0.22], [0.7, 0.06], [1, 0]] as const) g.addColorStop(k, `rgba(255,255,255,${a})`)
  x.fillStyle = g
  x.fillRect(0, 0, 128, 128)
  const t = new THREE.CanvasTexture(c)
  halos.set('soft', t)
  return t
}
/** Мягкое сияние вокруг огня, лавы, шара. */
export function halo(color: THREE.ColorRepresentation, size: number, opacity = 0.8): THREE.Sprite {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), color, opacity, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }))
  s.scale.setScalar(size)
  s.renderOrder = 7
  return s
}

/** Убирает предмет вместе с его геометрией. Ветки с userData.keep только снимаются: их модель общая. */
export function dispose(o: THREE.Object3D) {
  o.removeFromParent()
  const clean = (x: THREE.Object3D) => {
    if (x.userData.keep) return
    if (x instanceof THREE.Sprite) x.material.dispose()
    else if (x instanceof THREE.Mesh || x instanceof THREE.Points || x instanceof THREE.LineSegments) { x.geometry.dispose(); for (const m of [x.material].flat() as THREE.Material[]) m.dispose() }
    for (const c of x.children) clean(c)
  }
  clean(o)
}

// ───────────────────────────── Пламя ─────────────────────────────

const FLAME_V = `attribute float seed; varying vec2 vUv; varying float vSeed; varying float vLoud; uniform float uTime;
void main(){
  vUv=uv; vSeed=seed; vec4 base=modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
  vec2 s=vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz)); vLoud=s.y;
  vec3 right=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0])), ahead=normalize(vec3(cameraPosition.x-base.x,0.,cameraPosition.z-base.z));
  float sway=sin(uTime*3.1+seed*9.)*.06*position.y;
  vec3 w=base.xyz+right*(position.x+sway)*s.x+vec3(0.,1.,0.)*position.y*s.y*(1.+.1*sin(uTime*7.+seed*20.))+ahead*.06;
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`
const FLAME_F = `varying vec2 vUv; varying float vSeed; varying float vLoud; uniform float uTime; uniform vec3 uCore,uBody,uEdge;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
void main(){
  float t=uTime+vSeed*17., y=vUv.y;
  float n=noise(vec2(vUv.x*2.4+vSeed*7.,y*1.8-t*1.9)), m=noise(vec2(vUv.x*6.-vSeed*3.,y*4.4-t*3.6));
  float x=abs(vUv.x-.5+(n-.5)*.4*y)*2.;
  float w=mix(.8,-.12,pow(y,.7))*(.72+.56*n)*smoothstep(-.06,.14,y);
  float f=w-x+(m-.5)*.36*(.3+y);
  if(f<.03) discard;
  vec3 c=f>.44?uCore:f>.19?uBody:uEdge;
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
}`

/** Языки пламени: плоские, но всегда повёрнуты к зрителю, с тремя ступенями цвета под стиль моделей. */
export class Flames {
  readonly mesh: THREE.InstancedMesh
  private readonly list: { at: THREE.Vector3; w: number; h: number; k: number; from: number; to: number; age: number; time: number }[] = []
  private readonly m = new THREE.Matrix4()
  private readonly q = new THREE.Quaternion()
  constructor(max = 260, colors: [string, string, string] = ['#fff3a8', '#ffb02e', '#f0561a']) {
    const g = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0)
    g.setAttribute('seed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: max }, () => Math.random()), 1))
    this.mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ vertexShader: FLAME_V, fragmentShader: FLAME_F, side: THREE.DoubleSide, uniforms: { uTime: clock, uCore: { value: new THREE.Color(colors[0]) }, uBody: { value: new THREE.Color(colors[1]) }, uEdge: { value: new THREE.Color(colors[2]) } } }), max)
    this.mesh.count = 0
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 4
  }
  /** Зажигает язык пламени и возвращает его: меняй силу через blaze. */
  light(at: THREE.Vector3, w: number, h: number, delay = 0, time = 0.35): number {
    if (this.list.length >= this.mesh.instanceMatrix.count) return -1
    this.list.push({ at: at.clone(), w, h, k: 0, from: 0, to: 1, age: -delay, time })
    return this.list.length - 1
  }
  blaze(i: number, to: number, time = 0.5) { const f = this.list[i]; if (f) { f.from = f.k; f.to = to; f.age = 0; f.time = time } }
  all(to: number, time: number) { this.list.forEach((_, i) => this.blaze(i, to, time * (0.7 + Math.random() * 0.6))) }
  move(i: number, at: THREE.Vector3) { this.list[i]?.at.copy(at) }
  step(dt: number) {
    let i = 0
    for (const f of this.list) {
      f.age += dt
      if (f.age > 0) f.k = f.from + (f.to - f.from) * Math.min(1, f.age / f.time)
      const s = Math.max(0.0001, f.k)
      this.mesh.setMatrixAt(i++, this.m.compose(f.at, this.q, new THREE.Vector3(f.w * (0.6 + 0.4 * s) * Math.min(1, s * 4), f.h * s, 1)))
    }
    this.mesh.count = i
    this.mesh.instanceMatrix.needsUpdate = true
  }
}
