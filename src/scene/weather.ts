import * as THREE from 'three'
import { clock } from './matter.ts'

// Погода считается на видеокарте: дождь, пепел, искры и споры живут в коробке вокруг холма и стоят копейки.

const BOX = new THREE.Vector3(30, 15, 22)
const COMMON = `attribute vec4 seed; uniform float uTime,uAmount; uniform vec3 uBox,uAt,uWind; varying float vA;
vec3 fall(){ return (fract(seed.xyz+uWind*uTime/uBox*(.75+seed.w*.5))-.5)*uBox+uAt; }`
const RAIN_V = `${COMMON} attribute float tip; void main(){ vec3 p=fall(); p-=normalize(uWind)*tip*.55; vA=step(seed.w,uAmount)*(.18+.3*(1.-tip)); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`
const FLAKE_V = `${COMMON} uniform float uSize,uPixels; void main(){ vec3 p=fall(); p.x+=sin(uTime*1.3+seed.w*40.)*.25; p.z+=cos(uTime*1.1+seed.w*31.)*.25; vec4 mv=viewMatrix*vec4(p,1.);
  vA=step(seed.w,uAmount)*smoothstep(1.6,4.,-mv.z); gl_PointSize=min(uPixels*.0065,uSize*(.5+seed.w)*uPixels/-mv.z); gl_Position=projectionMatrix*mv; }`
const RAIN_F = `uniform vec3 uColor; varying float vA; void main(){ if(vA<.01) discard; gl_FragColor=vec4(uColor,vA);
#include <colorspace_fragment>
}`
const FLAKE_F = `uniform vec3 uColor; varying float vA; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,.45,d)*vA; if(a<.01) discard; gl_FragColor=vec4(uColor,a);
#include <colorspace_fragment>
}`

export type Kind = 'rain' | 'ash' | 'embers' | 'spores'
const LOOK: Record<Kind, { count: number; color: string; wind: [number, number, number]; size: number; glow: boolean }> = {
  rain: { count: 1500, color: '#dcecf0', wind: [4.5, -17, 0.5], size: 0, glow: false },
  ash: { count: 1500, color: '#7d746f', wind: [0.6, -1.3, 0.25], size: 0.085, glow: false },
  embers: { count: 420, color: '#ff9a3a', wind: [1.1, 1.5, 0.1], size: 0.06, glow: true },
  spores: { count: 420, color: '#c6e07a', wind: [0.6, 0.14, 0.1], size: 0.06, glow: true },
}

export class Weather {
  readonly object: THREE.Points | THREE.LineSegments
  private readonly u: Record<string, THREE.IUniform>
  /** Плавное усиление и затихание. */
  goal = 0
  private rate = 1
  constructor(kind: Kind, scene: THREE.Object3D, pixels: () => number) {
    const k = LOOK[kind], line = kind === 'rain', n = k.count * (line ? 2 : 1), seed = new Float32Array(n * 4), tip = new Float32Array(n), g = new THREE.BufferGeometry()
    for (let i = 0; i < k.count; i++) {
      const s = [Math.random(), Math.random(), Math.random(), Math.random()]
      for (let j = 0; j < (line ? 2 : 1); j++) { const at = line ? i * 2 + j : i; seed.set(s, at * 4); tip[at] = j }
    }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3))
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 4))
    if (line) g.setAttribute('tip', new THREE.BufferAttribute(tip, 1))
    this.u = { uTime: clock, uAmount: { value: 0 }, uBox: { value: BOX }, uAt: { value: new THREE.Vector3(0, 3, 0) }, uWind: { value: new THREE.Vector3(...k.wind) }, uColor: { value: new THREE.Color(k.color) }, uSize: { value: k.size }, uPixels: { value: pixels() } }
    const m = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: line ? RAIN_V : FLAKE_V, fragmentShader: line ? RAIN_F : FLAKE_F, transparent: true, depthWrite: false, blending: k.glow ? THREE.AdditiveBlending : THREE.NormalBlending })
    this.object = line ? new THREE.LineSegments(g, m) : new THREE.Points(g, m)
    this.object.frustumCulled = false
    this.object.renderOrder = 6
    scene.add(this.object)
  }
  to(amount: number, seconds: number) { this.goal = amount; this.rate = Math.abs(amount - (this.u.uAmount!.value as number)) / Math.max(0.01, seconds) }
  /** false: стихло совсем, можно убирать. */
  step(dt: number): boolean {
    const now = this.u.uAmount!.value as number, d = this.goal - now
    this.u.uAmount!.value = Math.abs(d) <= this.rate * dt ? this.goal : now + Math.sign(d) * this.rate * dt
    return this.goal > 0 || (this.u.uAmount!.value as number) > 0.002
  }
  dispose() { this.object.removeFromParent(); this.object.geometry.dispose(); (this.object.material as THREE.Material).dispose() }
}

/** Вся погода сцены: сама создаёт нужное и убирает затихшее. */
export class Sky {
  private readonly live = new Map<Kind, Weather>()
  private readonly scene: THREE.Object3D
  private readonly pixels: () => number
  constructor(scene: THREE.Object3D, pixels: () => number) { this.scene = scene; this.pixels = pixels }
  set(kind: Kind, amount: number, seconds = 1) {
    let w = this.live.get(kind)
    if (!w) { if (amount <= 0) return; w = new Weather(kind, this.scene, this.pixels); this.live.set(kind, w) }
    w.to(amount, seconds)
  }
  /** Оставляет только эту погоду, остальное стихает. */
  only(kinds: Partial<Record<Kind, number>>, seconds = 1) {
    for (const k of this.live.keys()) if (!(k in kinds)) this.set(k, 0, seconds)
    for (const [k, n] of Object.entries(kinds)) this.set(k as Kind, n, seconds)
  }
  get busy() { return this.live.size > 0 }
  step(dt: number) { for (const [k, w] of this.live) if (!w.step(dt)) { w.dispose(); this.live.delete(k) } }
  clear() { for (const w of this.live.values()) w.dispose(); this.live.clear() }
}
