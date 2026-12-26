import * as THREE from 'three'
import type { GameState } from '../core/types.ts'
import { dispose, type Fx } from './fx.ts'
import type { Hill } from './hill.ts'
import { GALLERY, LAYER, RECESS, ROCK, SHELF } from './layout.ts'
import { clock, shade } from './matter.ts'
import { margin } from './slope.ts'
import { NOISE } from './world.ts'

// Знаки катастрофы на холме. Место удара и линию трещины игрок знает с начала эпохи, поэтому они лежат на земле, пока катастрофа не придёт.
// uHot это жар: 0 всю эпоху, растёт в двух последних поколениях. uLive 0 в настройке «меньше движения»: знаки не дрожат. uShow проявляет знак.

const FLAT_V = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`
const CRACK_V = `attribute float end; varying vec2 vUv; varying float vEnd; void main(){ vUv=uv; vEnd=end; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`
const HEAD = `uniform float uTime,uHot,uLive,uShow; varying vec2 vUv;
${NOISE}
vec4 over(vec4 a, vec4 b){ float o=b.a+a.a*(1.-b.a); return vec4((b.rgb*b.a+a.rgb*a.a*(1.-b.a))/max(o,.0001),o); }`

/** Выжженный круг с прицелом. uGhost 1: только линии прицела там, где их закрыли дома переднего ряда. */
const TARGET = 1.8
const TARGET_F = `${HEAD}
uniform float uGhost;
void main(){
  vec2 p=(vUv-.5)*${TARGET.toFixed(2)}; float r=length(p), a=atan(p.y,p.x), px=fwidth(r)+.003;
  float n=noise(vec2(a*2.4+9.,3.))*.62+noise(vec2(a*6.,8.))*.38;
  float beat=1.+uLive*(.13*sin(uTime*2.1)+.07*sin(uTime*5.3+1.));
  vec3 red=mix(vec3(.47,.028,.012),vec3(1.,.085,.012),min(1.,uHot));
  float ring=1.-smoothstep(.017,.017+px,abs(r-.555));
  vec2 q=abs(p); float far=max(q.x,q.y), tick=(1.-smoothstep(.019,.019+px,min(q.x,q.y)))*step(.46,far)*(1.-smoothstep(.72,.72+px,far));
  float lines=max(ring,tick);
  if(uGhost>.5){ float g=lines*(.42+.2*min(1.,uHot))*uShow; if(g<.01) discard; gl_FragColor=vec4(red,g); }
  else {
    float edge=.6+n*.12, burn=smoothstep(edge,edge-.2,r)*(.66+.24*noise(p*15.));
    vec4 c=vec4(vec3(.035,.018,.012),burn*.72);
    c=over(c,vec4(red,exp(-pow((r-.56)/.16,2.))*(.2+.45*uHot)*beat));
    c=over(c,vec4(mix(red,vec3(1.,.3,.12),.45*uHot*beat),lines*min(1.,.82*beat+.25*uHot)));
    c.a*=uShow; if(c.a<.01) discard; gl_FragColor=c;
  }
  #include <colorspace_fragment>
}`
/** Красный отсвет дрожит вокруг дома невысокой завесой. */
const VEIL_F = `${HEAD}
void main(){
  float y=vUv.y, t=uTime*uLive, n=noise(vec2(vUv.x*16.+t*.3,y*2.2-t*.9))*.6+noise(vec2(vUv.x*37.,y*4.-t*1.7))*.4;
  float a=pow(1.-y,2.)*(.18+.4*uHot)*(.55+.9*n)*uShow;
  gl_FragColor=vec4(mix(vec3(.9,.04,.01),vec3(1.,.1,.015),uHot*(1.-y)),a);
  #include <colorspace_fragment>
}`

/**
 * Рваная трещина. uv.x это расстояние от линии вправо, uv.y путь вдоль неё: на верху от среза вглубь, на срезе вниз со знаком минус.
 * Рисунок считается от пути, поэтому полка, стенка и земля одного слоя сходятся в одну линию. К концу пути end трещина сходит на нет.
 */
const CRACK_F = `${HEAD}
uniform float uLean; varying float vEnd;
float bend(float s, float k){ float i=floor(s), f=s-i; return mix(hash(vec2(i,k)),hash(vec2(i+1.,k)),f)-.5; }
float line(float s){ return bend(s*2.7+20.,1.)*.2+bend(s*8.3+40.,2.)*.075; }
void main(){
  float s=vUv.y, thin=smoothstep(0.,1.1,vEnd-s), d=vUv.x-line(s), px=fwidth(vUv.x)+.002;
  float beat=1.+uLive*(.16*sin(uTime*1.9+s*2.)+.08*sin(uTime*4.7+s*5.));
  float wide=(.011+.024*noise(vec2(s*4.6,5.))+.01*uHot)*thin, gap=1.-smoothstep(wide,wide+px,abs(d));
  float c=s*1.55+30., i=floor(c), side=hash(vec2(i,9.))>.5?1.:-1., out_=d*side, twig=(1.-smoothstep(.005,.005+px,abs((c-i-.25)/1.55-out_*.85)*.76))*step(0.,out_)*(1.-smoothstep(.06,.2,out_));
  vec3 hot=mix(vec3(.9,.16,.02),vec3(1.,.5,.1),.5+.5*noise(vec2(s*6.,uTime*uLive*.8)));
  vec4 o=vec4(vec3(.03,.018,.012),step(d,0.)*exp(d/.17)*.4*uLean);
  o=over(o,vec4(hot,exp(-abs(d)/(.035+.05*uHot))*uHot*.62*beat));
  o=over(o,vec4(vec3(.022,.012,.008),max(gap*.94,twig*.62)));
  o=over(o,vec4(hot*1.15,gap*uHot*min(1.,.85*beat)));
  o.a*=uShow*smoothstep(0.,.35,thin); if(o.a<.01) discard; gl_FragColor=o;
  #include <colorspace_fragment>
}`

export class Signs {
  private readonly h: Hill
  private readonly parts: THREE.Object3D[] = []
  private readonly u = { uTime: clock, uHot: { value: 0 }, uLive: { value: 1 }, uShow: { value: 0 } }
  /** Что сейчас нарисовано: одинаковый ключ не перестраивается. */
  private key = ''
  private at: { x: number; z: number } | null = null
  private crack: number | null = null
  private goal = 0
  private moving = false
  private pause = 1

  constructor(h: Hill) { this.h = h }

  /** Ставит знаки по состоянию. На развилке, в лавке и после катастрофы их нет. */
  show(state: GameState) {
    const { doom } = state, live = state.phase === 'build', { w, h } = this.h.layout
    const plot = live && doom.id === 'meteor' ? doom.plot : undefined, crack = live && doom.id === 'quake' ? doom.crack : undefined
    const key = plot !== undefined ? `удар ${plot}` : crack !== undefined ? `трещина ${crack}` : '', full = key && `${key}, ${w}×${h}, этажей ${this.h.floors.size}`
    if (full !== this.key) {
      this.clear()
      this.key = full
      if (plot !== undefined) this.target(this.h.layout.x(plot), this.h.layout.z(plot))
      if (crack !== undefined) this.fissure(this.h.layout.x(crack) + 0.5)
    }
    const near = this.h.nearness(state)
    this.goal = !full || !near ? 0 : near > 0.4 ? 1 : 0.55
    if (full) this.run()
  }
  /** Сразу приводит знак к покою: загрузка и отмена хода показывают готовый холм. */
  finish() { if (!this.key) return; this.u.uShow.value = 1; this.u.uHot.value = this.goal; this.apply(); this.h.stage.invalidate() }
  /** Настройка «меньше движения»: знаки остаются, но замирают. */
  live(on: boolean) { this.u.uLive.value = on ? 1 : 0; if (this.key) { this.apply(); this.h.stage.invalidate() } }
  clear() {
    for (const o of this.parts.splice(0)) dispose(o)
    if (this.at) { shade.value.w = 0; if (!this.h.dooms.busy) this.h.lamp.intensity = 0 }
    this.key = ''
    this.at = null
    this.crack = null
    this.goal = this.u.uShow.value = this.u.uHot.value = 0
  }
  /** Для проверки пропуска: что стоит на холме. */
  get state() { return this.key ? `${this.key}, жар ${this.goal}, проявлен ${Math.round(this.u.uShow.value * 100)}%, частей ${this.parts.length}, тень ${Math.round(shade.value.w * 100)}%` : `нет, тень ${Math.round(shade.value.w * 100)}%` }

  // ───────────────────────────── Метеорит ─────────────────────────────

  private material(fragment: string, extra: Record<string, THREE.IUniform> = {}, options: THREE.ShaderMaterialParameters = {}) {
    return new THREE.ShaderMaterial({ uniforms: { ...this.u, ...extra }, vertexShader: fragment === CRACK_F ? CRACK_V : FLAT_V, fragmentShader: fragment, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...options })
  }
  /** Порядок ниже нуля: знаки рисуются раньше призрака здания, прицела и лучей, поэтому никогда их не закрывают. */
  private put(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, order: number) {
    const m = new THREE.Mesh(geometry, material)
    m.renderOrder = order
    m.frustumCulled = false
    parent.add(m)
    this.parts.push(m)
    return m
  }
  /** Кольцо прицела шире дома, поэтому постройка на участке его не прячет. */
  private target(x: number, z: number) {
    const g = this.h.top.group, plane = () => new THREE.PlaneGeometry(TARGET, TARGET).rotateX(-Math.PI / 2)
    this.at = { x, z }
    this.put(g, plane(), this.material(TARGET_F, { uGhost: { value: 0 } }, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), -3).position.set(x, 0.045, z)
    this.put(g, plane(), this.material(TARGET_F, { uGhost: { value: 1 } }, { depthFunc: THREE.GreaterDepth }), -2).position.set(x, 0.045, z)
    this.put(g, new THREE.CylinderGeometry(0.64, 0.56, 0.72, 44, 1, true).translate(0, 0.36, 0), this.material(VEIL_F, {}, { blending: THREE.AdditiveBlending }), -1).position.set(x, 0.04, z)
  }

  // ───────────────────────────── Землетрясение ─────────────────────────────

  /** Линия идёт по верху каждого слоя, по его полке и по стенке под ней, поэтому на срезе она видна сверху донизу. */
  private fissure(x: number) {
    const front = this.h.layout.h / 2
    this.crack = x
    const top = this.material(CRACK_F, { uLean: { value: 1 } }, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), cut = this.material(CRACK_F, { uLean: { value: 0.45 } }, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
    /** Полоса от точки a до точки b, путь вдоль трещины меняется от s0 до s1. */
    const strip = (parent: THREE.Object3D, m: THREE.Material, left: number, right: number, [y0, z0, s0]: [number, number, number], [y1, z1, s1]: [number, number, number], end = 99) => {
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute([x - left, y0, z0, x + right, y0, z0, x + right, y1, z1, x - left, y0, z0, x + right, y1, z1, x - left, y1, z1], 3))
      g.setAttribute('uv', new THREE.Float32BufferAttribute([-left, s0, right, s0, right, s1, -left, s0, right, s1, -left, s1], 2))
      g.setAttribute('end', new THREE.Float32BufferAttribute(new Array(6).fill(end), 1))
      this.put(parent, g, m, -3)
    }
    for (const [era, f] of this.h.floors) {
      const back = -front - margin(era) * 0.85
      strip(f.group, top, 0.5, 0.24, [0.045, front + 0.02, -0.02], [0.045, back, front - back], front - back)
      strip(f.group, cut, 0.22, 0.22, [0.045, front + 0.046, 0], [-SHELF, front + 0.046, -SHELF])
      // Стенка галереи сжимается вместе с землёй под полкой, когда слои раздвинуты.
      // Верх стенки закрывает полка: путь рассчитан так, чтобы линия под полкой продолжалась оттуда, где кончилась на кромке.
      if (era > 1) { const z = front - RECESS + 0.086, s = RECESS - 0.086, seen = 0.24; strip(f.cover, cut, 0.22, 0.22, [0, z, s - ((s + SHELF) * GALLERY) / seen], [-GALLERY, z, s]) }
      else { strip(f.group, cut, 0.22, 0.22, [-SHELF, front + 0.046, -SHELF], [-SHELF, front + 0.158, -SHELF - 0.02]); strip(f.cover, cut, 0.22, 0.22, [0, front + 0.158, -SHELF], [-ROCK, front + 0.158, -SHELF - ROCK]); strip(f.cover, cut, 0.22, 0.22, [-ROCK, front + 0.12, -SHELF - ROCK], [SHELF - LAYER - ROCK, front + 0.12, -LAYER - ROCK]) }
    }
  }

  // ───────────────────────────── Движение ─────────────────────────────

  /** Знак проявляется и разгорается плавно, потом ничего не считает. */
  private run() {
    if (this.moving) return
    this.moving = true
    this.h.stage.animate((dt) => {
      const u = this.u, step = dt / this.h.stage.speed, d = this.goal - u.uHot.value
      u.uShow.value = Math.min(1, u.uShow.value + step / 0.6)
      u.uHot.value = Math.abs(d) < step / 1.4 ? this.goal : u.uHot.value + (Math.sign(d) * step) / 1.4
      if (!this.h.dooms.busy) this.apply()
      return (this.moving = !!this.key && !this.h.dooms.busy && (u.uShow.value < 1 || u.uHot.value !== this.goal))
    })
  }
  /** Свет и тень метки. Тень падающего камня ложится на землю и на дом: её рисует общий материал холма. */
  private apply(time = 0) {
    if (!this.at || this.h.dooms.busy) return
    const { x, z } = this.at, hot = this.u.uHot.value, on = this.u.uShow.value, t = this.u.uLive.value ? time : 0
    shade.value.set(x + Math.sin(t * 0.7) * 0.03, z + Math.cos(t * 0.9) * 0.03, 0.8 - 0.14 * hot, hot * 0.6 * on)
    this.h.lamp.color.set('#ff3a16')
    this.h.lamp.position.set(x, this.h.top.group.position.y + 0.62, z + 0.35)
    this.h.lamp.intensity = (0.5 + 0.9 * hot) * on * (1 + 0.16 * Math.sin(t * 2.1) + 0.09 * Math.sin(t * 5.3 + 1))
  }
  /** Медленная жизнь: отсвет дрожит, из горячей трещины изредка сыплется пыль. */
  tick(dt: number, t: number, fx: Fx) {
    if (!this.key || this.h.dooms.busy) return
    this.apply(t)
    const hot = this.u.uHot.value
    if (this.crack === null || hot < 0.3 || (this.pause -= dt) > 0) return
    this.pause = (hot > 0.8 ? 0.9 : 1.9) * (0.7 + Math.random() * 0.7)
    const { h } = this, front = h.layout.h / 2, y = h.top.group.position.y, x = this.crack
    if (Math.random() < 0.5) fx.burst({ at: new THREE.Vector3(x, y + 0.05, (Math.random() - 0.5) * h.layout.h), color: '#d9bd92', count: 4, spread: 0.08, speed: 0.1, up: 0.45, size: 0.17, life: 1.3, alpha: 0.42 })
    else { fx.burst({ at: new THREE.Vector3(x, y - 0.06, front + 0.1), color: '#cdb08a', count: 5, spread: 0.05, speed: 0.06, up: -0.25, size: 0.13, life: 1.1, gravity: 1.4, alpha: 0.5 }); fx.rubble({ at: new THREE.Vector3(x, y - 0.1, front + 0.1), color: '#8f7760', count: 2, spread: 0.05, speed: 0.2, up: 0.2, size: 0.028, life: 1.3, floor: y - 3 }) }
  }
  /** Катастрофа началась: k от 0 до 1. Знак раскаляется, тень падающего камня сжимается и чернеет. */
  flare(k: number) {
    if (!this.key) return
    this.u.uShow.value = 1
    this.u.uHot.value = 1 + 0.6 * k
    if (this.at) shade.value.set(this.at.x, this.at.z, 0.66 - 0.12 * k, 0.6 + 0.25 * k)
  }
}
