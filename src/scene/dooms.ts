import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { settings } from '../app/settings.ts'
import type { Applied, DoomId, DoomPlan, GameEvent, GameState, Material, Side } from '../core/types.ts'
import { dispose, Flames, halo } from './fx.ts'
import { COLOR, DEF, TONE, type Hill, type Piece } from './hill.ts'
import type { Layout } from './layout.ts'
import { Birds } from './life.ts'
import { coat, dial } from './matter.ts'
import { DOOM_MOOD, DUST, mixMood, day, TRIUMPH } from './mood.ts'
import { ease } from './motion.ts'
import { hillside } from './slope.ts'
import { Split } from './split.ts'
import { Flood, lava, Mist } from './water.ts'
import { Weather, type Kind } from './weather.ts'

// Катастрофы. Каждая знает заранее из журнала, кто погибнет и куда уплывёт, и только показывает это.
// Время считается от события doomStruck: до lead идёт удар, потом дома оседают по своим событиям, после layerSettled всё стихает.

export interface Strike {
  id: DoomId
  plan: DoomPlan
  /** Секунды от удара до первого следствия и до осевшего слоя, потом до конца эпохи. */
  lead: number
  settle: number
  tail: number
  before: GameState
  after: GameState
  /** Номера предметов: кто исчезнет, кого унесёт за край, кого сдвинет течением. */
  lost: ReadonlySet<number>
  swept: ReadonlySet<number>
  drifted: ReadonlySet<number>
  /** За катастрофой идёт финал забега. */
  last: boolean
}
type Of<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>

export function strikeOf(before: GameState, applied: Applied): Strike | null {
  const list = applied.events, i = list.findIndex((e) => e.type === 'doomStruck'), e = list[i] as Of<'doomStruck'> | undefined
  if (!e) return null
  const rest = list.slice(i + 1), of = <T extends GameEvent['type']>(type: T) => rest.filter((x): x is Of<T> => x.type === type)
  const end = Math.min(of('epochEnded')[0]?.t ?? applied.duration, of('finaleScored')[0]?.t ?? Infinity), settled = (of('layerSettled')[0] ?? of('cursed')[0])?.t ?? end, gone = of('ruinLost')
  return {
    id: e.doom.id, plan: e.doom, lead: Math.max(0.4, (rest[0]?.t ?? end) - e.t), settle: settled - e.t, tail: Math.max(0.4, end - settled), before, after: applied.state,
    lost: new Set([...of('buildingLost').map((x) => x.uid), ...gone.map((x) => x.uid)]), swept: new Set(gone.filter((x) => x.reason === 'swept').map((x) => x.uid)), drifted: new Set(of('drifted').map((x) => x.uid)),
    last: of('runEnded').length > 0 || of('finaleScored').length > 0,
  }
}

export const BANNER = 1.35
/** Флаги пришельцев по краям холма: их несут в нашествие, и они стоят до новой эпохи. */
export function bannerSpots(l: Layout): { x: number; z: number; turn: number; side: Side }[] {
  const out: { x: number; z: number; turn: number; side: Side }[] = []
  for (const side of ['left', 'back', 'right'] as const) l.along(side).forEach((p, i) => {
    if (side === 'back' && i % 2 === 0) return
    out.push(side === 'back' ? { x: l.x(p), z: -l.h / 2 - 0.08, turn: 0.2, side } : { x: (l.w / 2 + 0.07) * (side === 'left' ? -1 : 1), z: l.z(p) + 0.2, turn: side === 'left' ? 0.5 : -0.3, side })
  })
  return out
}

/** Порядок, в котором огонь перескакивает: каждый раз к ближайшему. */
function chain(l: Layout, plots: number[]): number[] {
  const rest = [...plots].sort((a, b) => l.x(a) - l.x(b)), out: number[] = []
  let at = rest.shift()
  while (at !== undefined) {
    out.push(at)
    const here = at
    rest.sort((a, b) => Math.hypot(l.x(a) - l.x(here), l.z(a) - l.z(here)) - Math.hypot(l.x(b) - l.x(here), l.z(b) - l.z(here)))
    at = rest.shift()
  }
  return out
}
/**
 * Заранее собирает шейдеры катастроф и финала: иначе первый кадр удара замирал бы на сборке.
 * Предметы не попадают на сцену, но живут всё время: пока жив материал, жива и его программа.
 */
export function warm(h: Hill) {
  const spare = new THREE.Group(), box = new THREE.BoxGeometry(), tinted = new THREE.BoxGeometry(), put = (m: THREE.Material, g: THREE.BufferGeometry = box) => spare.add(new THREE.Mesh(g, m))
  tinted.setAttribute('color', new THREE.BufferAttribute(new Float32Array(72).fill(1), 3))
  spare.add(new Flames(1).mesh, new Flood(h.stage.scene).mesh, new Mist(1, 1, '#ffffff', '#ffffff', 1).group, halo('#ffffff', 1), new Birds(1, '#000000').mesh)
  for (const kind of ['rain', 'ash', 'embers', 'spores'] as const) new Weather(kind, spare, () => 1)
  put(lava())
  const free = { fog: false, toneMapped: false } as const
  put(new THREE.MeshBasicMaterial({ ...free })); put(new THREE.MeshBasicMaterial({ ...free, side: THREE.DoubleSide })); put(new THREE.MeshBasicMaterial({ fog: false }))
  put(new THREE.MeshBasicMaterial({ ...free, vertexColors: true }), tinted); put(new THREE.MeshBasicMaterial({ ...free, vertexColors: true, side: THREE.DoubleSide }), tinted); put(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), tinted)
  put(new THREE.MeshStandardMaterial({ fog: false, transparent: true })); put(new THREE.MeshStandardMaterial({ fog: false, flatShading: true }))
  spare.add(new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial({ flatShading: true, roughness: 1 }), 1))
  void h.stage.renderer.compileAsync(spare, h.stage.camera, h.stage.scene)
  return spare
}
const rnd = (a: number, b: number) => a + Math.random() * (b - a)
const V = THREE.Vector3

export class Dooms {
  private readonly h: Hill
  /** Временное на холме и временное вокруг него. */
  private readonly bag = new THREE.Group()
  private readonly air = new THREE.Group()
  private readonly ticks = new Set<(dt: number, t: number) => void>()
  private cancel: (() => void) | null = null
  private t = 0
  private s: Strike | null = null
  private fires: Flames | null = null
  private split: Split | null = null
  private flood_: Flood | null = null
  private flash_: HTMLElement | null = null
  private hit = false
  /** Языки пламени на стенах: гаснут, когда дом падает. */
  private readonly burning = new Map<number, number[]>()
  private quiet = false
  private slammed = false

  constructor(h: Hill) { this.h = h; h.root.add(this.bag); h.front.add(this.air) }

  /** Катастрофа идёт: дома больше не дымят. */
  get busy() { return this.s !== null }

  begin(s: Strike) {
    this.stop()
    this.s = s
    this.t = 0
    this.hit = this.slammed = this.quiet = false
    this.cancel = this.h.stage.animate((dt) => { this.t += dt; for (const f of [...this.ticks]) f(dt, this.t); this.fires?.step(dt) })
    this.h.life.warn(null, 0)
    this.h.look('doom', 2.6)
    this[s.id](s)
  }

  /** Убирает всё сразу: показ закончен или пропущен. */
  stop() {
    this.cancel?.()
    this.cancel = null
    this.ticks.clear()
    this.split?.end()
    this.split = null
    for (const g of [this.bag, this.air]) for (const o of [...g.children]) dispose(o)
    this.fires = null
    this.burning.clear()
    this.flood_ = null
    this.flash_?.remove()
    this.flash_ = null
    this.h.world.flash = 0
    this.h.lamp.intensity = 0
    this.s = null
  }

  /** true: событие показано здесь, общий показ не нужен. */
  on(e: GameEvent): boolean {
    const s = this.s, h = this.h
    if (!s) return false
    switch (e.type) {
      case 'buildingLost': this.strikeNow(); if (s.id === 'meteor') this.fling(e.uid); else this.collapse(e.plot, e.uid); return true
      case 'ruinLost': this.strikeNow(); if (e.reason === 'swept') this.sweepAway(e.uid); else this.fling(e.uid); return true
      case 'cratered': this.strikeNow(); this.craterAt(e.plot); return true
      case 'buried': this.strikeNow(); this.bury(e); return true
      case 'ashed': this.ash(e.plot); return true
      case 'drifted': this.float(e); return true
      case 'folded': this.fold(e); return true
      case 'cursed': this.strikeNow(); this.curse(e.plots); return true
      case 'layerSettled': this.settled(); return true
      case 'doomStruck': return true
      case 'epochStarted': case 'finaleScored': this.wind(0.5); return false
      default: if (h.dooms.t > 0) this.strikeNow(); return false
    }
  }

  // ───────────────────────────── Общее ─────────────────────────────

  private tick(f: (dt: number, t: number) => void) { this.ticks.add(f) }
  /** Раз в step секунд, пока идёт время от a до b. */
  private every(step: number, a: number, b: number, f: (t: number) => void) { let next = a; this.tick((_, t) => { while (t >= next && next < b) { f(next); next += step } }) }
  private weather(kind: Kind, amount: number, seconds = 0.9) { if (!settings.calm) this.h.sky.set(kind, amount, seconds) }
  private get flames(): Flames { if (!this.fires) { this.fires = new Flames(420); this.bag.add(this.fires.mesh) } return this.fires }
  private get ground() { return this.h.top.group.position.y }
  private town(s: Strike): { plot: number; piece: Piece; material: Material; at: THREE.Vector3; h: number }[] {
    return s.before.plots.flatMap((p, plot) => { const piece = p.building && this.h.pieces.get(p.building.uid); return piece ? [{ plot, piece, material: DEF.get(piece.id)!.material, at: this.h.at(plot), h: this.h.height(piece) }] : [] })
  }
  /** Белая вспышка поверх экрана: одна за катастрофу, в спокойном режиме её нет. */
  private blaze(power: number, seconds: number) {
    if (settings.calm) return
    const el = this.flash_ ?? document.createElement('div')
    el.className = 'hill-flash'
    if (!this.flash_) { this.flash_ = el; this.h.stage.canvas.after(el) }
    void this.h.tween(seconds, (k) => { el.style.opacity = String(power * (1 - k) ** 2) }, ease.linear)
  }
  /** Нарастающая дрожь земли. */
  private tremble(from: number, to: number, power: (k: number) => number) {
    if (settings.calm) return
    this.tick((_, t) => { if (t < from || t > to) return; const p = power((t - from) / (to - from)); this.h.root.position.set(Math.sin(t * 61) * p, Math.sin(t * 83 + 1) * p, 0) })
    this.h.later(to + 0.02, () => this.h.root.position.set(0, 0, 0))
  }
  /** Первое следствие удара: метеорит падает, остальным ничего не нужно. */
  private strikeNow() { if (this.hit) return; this.hit = true; if (this.s!.id === 'meteor') this.impact() }

  /** Костёр на здании: языки вокруг стен и на крыше, сияние и дым. */
  private ignite(plot: number, at: THREE.Vector3, tall: number, delay: number, n = 9): number[] {
    const out: number[] = []
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random(), r = i < n * 0.6 ? rnd(0.24, 0.36) : rnd(0, 0.16), up = i < n * 0.6 ? 0 : tall * rnd(0.35, 0.7)
      out.push(this.flames.light(new V(at.x + Math.cos(a) * r, at.y + up, at.z + Math.sin(a) * r), rnd(0.32, 0.52), rnd(0.5, 0.95) * (0.6 + tall * 0.6), delay + i * 0.05, 0.4))
    }
    const g = halo('#ff7a2a', 2.1, 0)
    g.position.set(at.x, at.y + tall * 0.5, at.z)
    this.bag.add(g)
    this.tick((_, t) => { const k = THREE.MathUtils.clamp((t - delay) / 0.5, 0, 1) * (t > this.s!.settle ? Math.max(0, 1 - (t - this.s!.settle) / 0.9) : 1); g.material.opacity = 0.42 * k * (0.85 + 0.15 * Math.sin(t * 13 + plot)) })
    this.every(0.17, delay + 0.3, this.s!.settle + 0.5, () => this.h.fx.puff({ at: new V(at.x, at.y + tall * 0.75, at.z), color: '#3b3331', hot: '#d8591f', count: 1, size: 0.2, up: 1.1, life: 1.7, wind: 0.35 }))
    return out
  }

  private douse(plot: number) { for (const f of this.burning.get(plot) ?? []) this.fires?.blaze(f, 0, 0.25); this.burning.delete(plot) }

  /** Дом рушится дотла. */
  private collapse(plot: number, uid: number) {
    const h = this.h, p = h.pieces.get(uid), s = this.s!
    if (!p) return
    this.douse(plot)
    const at = h.at(plot), tall = h.height(p), burnt = s.id === 'fire', tone = burnt ? '#2d2522' : TONE[DEF.get(p.id)!.material]
    if (s.id === 'invasion') this.ignite(plot, at, tall * 0.6, this.t, 5)
    h.fx.rubble({ at: at.clone().setY(at.y + tall * 0.4), color: tone, count: 26, spread: 0.3, size: 0.06, up: 2.3, speed: 1.3, floor: this.ground, hot: burnt ? '#ff6a20' : undefined })
    h.fx.burst({ at: at.clone().setY(at.y + 0.1), color: burnt ? '#5a4a42' : '#b9a68c', count: 26, spread: 0.4, speed: 1.2, up: 0.5, size: 0.36, life: 1.3 })
    if (burnt || s.id === 'invasion') h.fx.burst({ at: at.clone().setY(at.y + 0.3), color: '#ffab3d', count: 34, glow: true, spread: 0.3, up: 2.6, speed: 0.9, size: 0.08, gravity: 1.6, life: 1.2 })
    h.shake(0.3, 0.03)
    const lean = rnd(-0.5, 0.5)
    void h.tween(0.42, (k) => { p.model.scale.set(1 + k * 0.25, Math.max(0.03, 1 - k), 1 + k * 0.25); p.model.rotation.z = lean * k; p.model.position.y = -0.05 * k }, ease.in).then(() => { p.group.visible = false })
    h.flatten(plot)
  }
  private bury(e: Of<'buried'>) {
    const s = this.s!, dust = { fire: '#6b5a50', eruption: '#8f8780', flood: '#a9c6c9', invasion: '#a08a78', quake: '#cbb291', plague: '#8fa070', meteor: '#b08a6a' }[s.id]
    this.douse(e.plot)
    this.h.crumble(e.plot, e.ruin.uid, e.ruin.star, false, dust)
    if (s.id === 'flood') this.h.fx.burst({ at: this.h.at(e.plot, 0.36), color: '#e6f3f2', count: 18, spread: 0.36, speed: 0.6, up: 0.9, size: 0.13, gravity: 3 })
    if (s.id === 'fire') this.h.fx.burst({ at: this.h.at(e.plot, 0.3), color: '#ffab3d', count: 14, glow: true, up: 1.9, size: 0.07, life: 1 })
  }

  /** Слой осел: пыль кольцом бежит от середины, свет успокаивается. */
  private settled() {
    const s = this.s!, h = this.h, l = h.layout
    if (s.id !== 'flood') for (let p = 0; p < l.count; p++) h.later(Math.hypot(l.x(p), l.z(p)) * 0.07, () => h.fx.burst({ at: h.at(p, 0.04), color: { fire: '#7a6a60', eruption: '#9b948e', flood: '#ffffff', invasion: '#b09a86', quake: '#d2ba98', plague: '#9aab7a', meteor: '#c0a083' }[s.id], count: 5, spread: 0.5, speed: 0.5, up: 0.22, size: 0.42, life: 1.4, alpha: 0.42 }))
    if (s.id === 'quake') this.slam()
    h.shake(0.5, 0.035)
    this.wind(s.tail)
  }
  /** Катастрофа стихает: огонь гаснет, вода уходит, небо светлеет. */
  private wind(tail: number) {
    const s = this.s!, h = this.h
    if (this.quiet) return
    this.quiet = true
    this.fires?.all(0, tail * 0.7)
    h.world.to(s.last ? mixMood(DOOM_MOOD[s.id], TRIUMPH, 0.8) : h.moodOf(s.after), tail * 1.1)
    h.sky.only({}, tail)
    if (s.id === 'flood') this.ebb(tail)
    if (s.last) h.later(tail * 0.35, () => h.finale.begin())
    else h.later(tail * 0.45, () => h.look('play', 2.2))
  }

  // ───────────────────────────── Пожар ─────────────────────────────

  private fire(s: Strike) {
    const h = this.h, L = s.lead, l = h.layout, town = this.town(s), wood = town.filter((x) => x.material === 'wood'), order = chain(l, wood.map((x) => x.plot)), when = new Map<number, number>()
    h.world.to(DOOM_MOOD.fire, L * 0.55)
    this.weather('embers', 1)
    order.forEach((p, i) => when.set(p, 0.2 + L * 0.6 * (order.length > 1 ? i / (order.length - 1) : 0)))
    // Искры перескакивают к следующему деревянному дому.
    order.slice(1).forEach((p, i) => {
      const a = h.at(order[i]!, 0.6), b = h.at(p, 0.5), t1 = when.get(p)!, t0 = Math.max(when.get(order[i]!)! + 0.05, t1 - 0.42)
      this.every(0.025, t0, t1, (t) => { const k = (t - t0) / (t1 - t0), at = a.clone().lerp(b, k); at.y += Math.sin(k * Math.PI) * 0.7; h.fx.burst({ at, color: '#ffb347', count: 2, glow: true, spread: 0.05, speed: 0.15, up: 0.1, size: 0.13, life: 0.5, gravity: 0.6 }) })
    })
    for (const x of town) {
      const c = coat(x.piece.model), near = Math.min(L * 0.8, ...order.map((p) => when.get(p)! + 0.34 * Math.hypot(l.x(p) - l.x(x.plot), l.z(p) - l.z(x.plot))))
      if (x.material === 'wood') {
        const t = when.get(x.plot)!
        this.ignite(x.plot, x.at, x.h, t)
        void h.tween(1.1, (k) => { for (const m of c.body) m.color.setRGB(1 - 0.86 * k, 1 - 0.89 * k, 1 - 0.9 * k); dial(c, 'heat', 0.62 * Math.min(1, k * 1.6)) }, ease.out, t + 0.1)
      } else if (x.material === 'clay') {
        // Глина обжигается: раскаляется докрасна и остаётся красной и блестящей.
        void h.tween(L * 0.6, (k) => { for (const m of c.body) { m.color.setRGB(1 + 0.12 * k, 1 - 0.36 * k, 1 - 0.5 * k); m.roughness = 0.82 - 0.6 * k }; dial(c, 'heat', Math.sin(k * Math.PI) * 0.75 + 0.12 * k) }, ease.inOut, near)
        this.every(0.3, near + 0.2, L + 0.6, () => h.fx.burst({ at: x.at.clone().setY(x.at.y + x.h * 0.6), color: '#ffd9a0', count: 2, glow: true, spread: 0.28, up: 0.5, size: 0.09, life: 0.5 }))
      } else void h.tween(1, (k) => { for (const m of c.body) m.color.setScalar(1 - 0.3 * k) }, ease.inOut, near)
    }
    // Трава занимается от деревянных домов и быстро прогорает.
    const burning = new Set(order)
    for (let p = 0; p < l.count; p++) {
      const start = order.length ? Math.min(...order.map((q) => when.get(q)! + 0.3 * Math.hypot(l.x(p) - l.x(q), l.z(p) - l.z(q)))) : 0.3 + (l.x(p) + l.w / 2) * 0.3
      if (burning.has(p) || start > L + 0.4) continue
      const at = h.at(p)
      for (let i = 0; i < 4; i++) {
        const f = this.flames.light(new V(at.x + rnd(-0.42, 0.42), this.ground, at.z + rnd(-0.42, 0.42)), rnd(0.14, 0.24), rnd(0.16, 0.34), start + rnd(0, 0.3), 0.3)
        h.later(start + rnd(0.8, 1.5), () => this.fires?.blaze(f, 0, 0.5))
      }
    }
    // Далёкие пожары в долине.
    for (const [x, z] of [[-9, -10], [9.5, -8], [-13, -4], [14, -12]] as const) this.every(0.22, rnd(0.2, 0.8), s.settle, () => h.fx.puff({ at: this.valley(x, z), color: '#4a3b37', hot: '#c2511f', count: 1, size: 0.55, spread: 0.4, up: 1.5, life: 2.4, wind: 0.6 }))
    this.tick((_, t) => { const k = Math.min(1, t / 0.8) * (t > s.settle ? Math.max(0, 1 - (t - s.settle)) : 1), at = order.length ? h.at(order[Math.min(order.length - 1, Math.floor((t / s.settle) * order.length))]!, 0.9) : new V(0, this.ground + 1, 0); h.lamp.color.set('#ff7a2a'); h.lamp.position.lerp(at, 0.08); h.lamp.intensity = 9 * k * (0.8 + 0.2 * Math.sin(t * 17) + 0.1 * Math.sin(t * 31)) })
  }
  private ash(plot: number) {
    const h = this.h, m = h.prop('ash', h.layout.x(plot), h.layout.z(plot))
    if (m) void h.tween(0.5, (k) => m.scale.setScalar(Math.max(0.01, k)), ease.back, 0.25)
    this.every(0.26, this.t + 0.4, this.t + 6, () => h.fx.puff({ at: h.at(plot, 0.1), color: '#8b837d', count: 1, size: 0.12, up: 0.7, life: 1.6 }))
  }

  // ───────────────────────────── Извержение ─────────────────────────────

  private eruption(s: Strike) {
    const h = this.h, L = s.lead, w = h.world, boom = L * 0.24, town = this.town(s)
    w.to(mixMood(day, DOOM_MOOD.eruption, 0.45), boom)
    this.tremble(0, boom, (k) => 0.004 + 0.02 * k * k)
    this.every(0.08, 0, boom, () => h.fx.puff({ at: w.vent(), color: '#6a5c58', hot: '#ff8a3a', count: 1, size: 1.3, up: 4, spread: 0.7, life: 1.6, far: true }))
    h.later(boom, () => {
      w.to(DOOM_MOOD.eruption, L * 0.45)
      this.blaze(0.3, 0.4)
      this.tremble(this.t, this.t + 1.3, (k) => 0.085 * (1 - k) ** 1.6)
      h.fx.puff({ at: w.vent(), color: '#3c3130', tint: '#6a5652', hot: '#ff7a2a', count: 60, size: 3.6, spread: 2.2, speed: 9, up: 11, life: 3.8, wind: -0.6, far: true })
      h.fx.burst({ at: w.vent(), color: '#ffb03a', count: 90, glow: true, spread: 1, speed: 5, up: 15, size: 1.1, gravity: 9, life: 2 })
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 48), new THREE.MeshBasicMaterial({ color: '#ffd9a8', transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false, fog: false, toneMapped: false }))
      ring.position.copy(w.vent())
      this.air.add(ring)
      void h.tween(0.9, (k) => { ring.scale.setScalar(1 + k * 34); (ring.material as THREE.MeshBasicMaterial).opacity = 0.75 * (1 - k) })
    })
    // Столб дыма и фонтан лавы не стихают, пока не осядет слой.
    this.every(0.05, boom, s.settle + 0.4, () => h.fx.puff({ at: w.vent(), color: '#352b2b', tint: '#5d4c49', hot: '#ff6a22', count: 1, size: 2.7, spread: 1.1, speed: 2.4, up: 7.5, life: 3.4, wind: -0.9, far: true }))
    this.every(0.05, boom, s.settle, () => h.fx.burst({ at: w.vent(), color: '#ffa030', count: 4, glow: true, spread: 0.6, speed: 2.2, up: 10, size: 0.8, gravity: 9, life: 1.5 }))
    this.tick((_, t) => w.pour(Math.max(h.nearness(s.before) * 0.5, THREE.MathUtils.clamp((t - boom) / (L * 0.9), 0, 1))))
    const glow = halo('#ff6a24', 26, 0)
    this.air.add(glow)
    this.tick((_, t) => { glow.position.copy(w.vent()); glow.material.opacity = THREE.MathUtils.clamp((t - boom) * 4, 0, 1) * (t > s.settle ? Math.max(0, 1 - (t - s.settle)) : 1) * (0.62 + 0.1 * Math.sin(t * 9)) })
    // Вулканические бомбы долетают до холма.
    const l = h.layout, spots = Array.from({ length: l.count }, (_, p) => p).sort(() => Math.random() - 0.5).slice(0, 8)
    spots.forEach((p, i) => this.bomb(new V(l.x(p) + rnd(-0.3, 0.3), this.ground, l.z(p) + rnd(-0.3, 0.3)), boom + 0.12 + i * 0.16, 0.95))
    for (const [x, z] of [[-5.5, -3], [5.6, 1], [-6.4, 2], [6.8, -4], [0, -7]] as const) this.bomb(this.valley(x, z), boom + rnd(0.2, 1.2), 0.95)
    this.h.later(boom + 0.35, () => this.weather('ash', 1, 0.9))
    // Металл раскаляется, оплывает и капает.
    for (const x of town) {
      const c = coat(x.piece.model)
      if (x.material !== 'metal') continue
      void h.tween(L * 0.6, (k) => {
        for (const m of c.body) m.color.setRGB(1 - 0.35 * k, 1 - 0.55 * k, 1 - 0.62 * k)
        dial(c, 'heat', k)
        x.piece.model.scale.set(1 + 0.13 * k, 1 - 0.34 * k, 1 + 0.13 * k)
        x.piece.model.rotation.z = Math.sin(x.plot) * 0.09 * k
      }, ease.inOut, L * 0.38)
      this.every(0.1, L * 0.55, L + 0.4, () => h.fx.burst({ at: x.at.clone().add(new V(rnd(-0.3, 0.3), x.h * rnd(0.3, 0.7), rnd(0, 0.35))), color: '#ff8a2a', count: 1, glow: true, spread: 0.02, speed: 0.05, up: 0.01, size: 0.12, gravity: 3.2, life: 0.7, grow: -0.3 }))
      const g = halo('#ff6a20', 1.9, 0)
      g.position.set(x.at.x, x.at.y + x.h * 0.4, x.at.z)
      this.bag.add(g)
      this.tick((_, t) => { g.material.opacity = 0.42 * THREE.MathUtils.clamp((t - L * 0.4) / 0.8, 0, 1) * (t > s.settle ? Math.max(0, 1 - (t - s.settle)) : 1) })
    }
  }
  /** Раскалённый камень летит из жерла по дуге и разбивается. */
  private bomb(to: THREE.Vector3, delay: number, seconds: number) {
    const h = this.h, rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.12, 0), new THREE.MeshStandardMaterial({ color: '#3a221c', emissive: '#ff4a10', emissiveIntensity: 0.9, roughness: 1, flatShading: true, fog: false })), g = halo('#ff8a2a', 0.95, 0.75), from = new V()
    rock.add(g)
    rock.visible = false
    this.air.add(rock)
    void h.tween(seconds, (k) => {
      if (!rock.visible) { rock.visible = true; from.copy(h.world.vent()) }
      rock.position.lerpVectors(from, to, k)
      rock.position.y += Math.sin(k * Math.PI) * 9
      rock.rotation.set(k * 14, k * 9, 0)
      h.fx.burst({ at: rock.position, color: '#ff8a2a', count: 1, glow: true, spread: 0.03, speed: 0.1, up: 0, size: 0.3, gravity: 0, life: 0.4 })
      if (k > 0.5) h.fx.puff({ at: rock.position.clone(), color: '#5a4c48', count: 1, size: 0.1, up: 0.05, speed: 0.05, life: 0.7 })
    }, (t) => t, delay).then(() => {
      rock.visible = false
      h.fx.burst({ at: to, color: '#ffa03c', count: 24, glow: true, up: 2.2, speed: 1.4, size: 0.12, gravity: 3 })
      h.fx.rubble({ at: to, color: '#4a3c38', hot: '#ff7a24', count: 9, size: 0.05, up: 2, speed: 1.3, floor: to.y })
      h.fx.puff({ at: to, color: '#8b7f79', count: 3, size: 0.15, up: 0.7, life: 1 })
      h.shake(0.18, 0.02)
    })
  }
  /** Точка долины в координатах сцены. */
  private valley(x: number, z: number) { return new V(x, hillside(Math.max(0, Math.abs(x) - this.h.layout.w / 2, -z - this.h.layout.h / 2), this.h.top.era) + this.ground - 0.05, z) }

  // ───────────────────────────── Потоп ─────────────────────────────

  private flood(s: Strike) {
    const h = this.h, L = s.lead, l = h.layout, f = new Flood(h.stage.scene), base = h.world.land.position.y, town = this.town(s), done = new Set<number>()
    this.flood_ = f
    this.air.add(f.mesh)
    h.world.to(DOOM_MOOD.flood, L * 0.45)
    this.weather('rain', 1, 0.6)
    f.set('uLevel', this.ground + 0.3)
    f.set('uCrest', 0)
    const front = (t: number) => t < L * 0.42 ? THREE.MathUtils.lerp(-30, -9.5, Math.max(0, t - 0.1) / (L * 0.42 - 0.1)) : t < L * 1.02 ? THREE.MathUtils.lerp(-9.5, 5, (t - L * 0.42) / (L * 0.6)) : 5 + (t - L * 1.02) * 26
    this.tick((_, t) => {
      const x = front(t)
      f.set('uFront', x)
      f.set('uLow', base - 1.2 + Math.min(1, t / (L * 0.5)) * 0.75)
      if (t < s.settle) f.set('uCrest', Math.min(1, t / 0.7) * (x > 5 ? Math.max(0, 1 - (x - 5) / 14) : 1) * 1.75)
      // Брызги летят с гребня.
      if (x > -9 && x < 6 && !settings.calm) for (let i = 0; i < 3; i++) h.fx.burst({ at: new V(x - 0.1, this.ground + 1.5, rnd(-l.h / 2 - 1, l.h / 2 + 0.6)), color: '#eef8f7', count: 2, spread: 0.2, speed: 0.5, up: 1.1, size: 0.13, gravity: 5, life: 0.7, wind: 2.4, alpha: 0.8 })
      for (const b of town) if (!done.has(b.plot) && x > b.at.x - 0.55) { done.add(b.plot); this.soak(b.piece, b.material, b.at) }
    })
    this.tremble(L * 0.3, L * 1.05, (k) => 0.016 * Math.sin(k * Math.PI))
  }
  /** Вода ударила в дом: он кренится, глина размокает и оплывает. */
  private soak(p: Piece, material: Material, at: THREE.Vector3) {
    const h = this.h, loose = this.s!.drifted.has(p.uid) || this.s!.swept.has(p.uid)
    h.fx.burst({ at: at.clone().setY(at.y + 0.5), color: '#eef8f7', count: 26, spread: 0.4, speed: 1, up: 1.8, size: 0.16, gravity: 5, life: 0.8, alpha: 0.8, wind: 0.8 })
    void h.tween(0.9, (k) => { p.model.rotation.z = -Math.sin(k * Math.PI * 2.5) * 0.14 * (1 - k) - (loose ? 0.07 * k : 0) }, ease.linear)
    if (material !== 'clay') return
    const c = coat(p.model)
    void h.tween(1.3, (k) => { for (const m of c.body) { m.color.setRGB(1 - 0.42 * k, 1 - 0.48 * k, 1 - 0.5 * k); m.roughness = 0.8 - 0.5 * k } p.model.scale.set(1 + 0.12 * k, 1 - 0.36 * k, 1 + 0.12 * k) }, ease.inOut, 0.1)
  }
  /** Лёгкая руина плывёт на соседний участок и покачивается. */
  private float(e: Of<'drifted'>) {
    const h = this.h, p = h.pieces.get(e.uid)
    if (!p) return
    p.plot = e.to
    const to = h.seatOf(e.to, e.uid), a = p.group.position.clone(), level = 0.2, turn = p.group.rotation.y, scale = p.group.scale.x
    void h.tween(1.05, (k) => {
      const up = Math.min(1, k * 5)
      p.group.position.set(a.x + (to.x - a.x) * k, a.y + (level - a.y) * up + Math.sin(k * 15) * 0.03, a.z + (to.z - a.z) * k)
      p.group.rotation.set(Math.sin(k * 11) * 0.1, turn + Math.sin(k * 5) * 0.4 * (1 - k), Math.sin(k * 13) * 0.12)
      p.group.scale.setScalar(scale + (to.scale - scale) * k)
      if (Math.random() < 0.4) h.fx.burst({ at: new V(p.group.position.x - 0.3, this.ground + 0.3, p.group.position.z), color: '#eef8f7', count: 1, spread: 0.2, speed: 0.2, up: 0.2, size: 0.16, life: 0.6 })
    }, ease.inOut)
  }
  /** Руину сносит за край вместе с водопадом. */
  private sweepAway(uid: number) {
    const h = this.h, p = h.pieces.get(uid)
    if (!p) return
    const a = p.group.position.clone(), edge = h.layout.w / 2 + 0.35
    void h.tween(1.5, (k) => {
      const x = a.x + 3.4 * k, over = Math.max(0, x - edge)
      p.group.position.set(x, 0.2 + Math.sin(k * 14) * 0.03 - over * over * 0.9, a.z)
      p.group.rotation.set(Math.sin(k * 11) * 0.12, k * 1.3, -over * 0.7)
      if (over > 0) h.fx.burst({ at: new V(x, this.ground - over * over * 0.9 + 0.2, a.z), color: '#eef8f7', count: 2, spread: 0.3, speed: 0.4, up: 0.4, size: 0.2, gravity: 4, life: 0.7 })
    }, ease.in).then(() => { p.group.visible = false })
    this.h.marks.add(new V(edge + 0.2, this.ground + 0.5, a.z), 'унесло', 'minus', 1.2)
  }
  /** Вода уходит: уровень падает ниже холма, с краёв бегут ручьи. */
  private ebb(tail: number) {
    const f = this.flood_, h = this.h, l = h.layout
    if (!f) return
    this.flood_ = null
    const from = f.get('uLevel'), to = h.world.land.position.y - 1
    for (const p of new Set([...this.s!.drifted].map((uid) => h.pieces.get(uid)?.plot))) if (p !== undefined) h.glide(p, tail * 0.55)
    void h.tween(tail * 1.05, (k) => { f.set('uLevel', from + (to - from) * k); f.set('uCrest', 0); f.set('uAlpha', 0.86 * (1 - k * k * 0.6)) }, ease.in)
    for (let i = 0; i < 26; i++) h.later(tail * rnd(0.15, 0.75), () => { const side = i % 3, x = side === 0 ? -l.w / 2 - 0.1 : side === 1 ? l.w / 2 + 0.1 : rnd(-l.w / 2, l.w / 2), z = side === 2 ? l.h / 2 + 0.05 : rnd(-l.h / 2, l.h / 2); h.fx.burst({ at: new V(x, this.ground, z), color: '#d9eef0', count: 12, spread: 0.14, speed: 0.35, up: 0.15, size: 0.15, gravity: 5.5, life: 0.9, alpha: 0.75 }) })
  }

  // ───────────────────────────── Нашествие ─────────────────────────────

  private invasion(s: Strike) {
    const h = this.h, L = s.lead, l = h.layout, top = h.top.era, open = (side: Side) => !s.before.walls.includes(side)
    h.world.to(DOOM_MOOD.invasion, L * 0.5)
    // Войско: тёмные фигурки, у каждой третьей факел.
    const body = mergeGeometries([new THREE.ConeGeometry(0.062, 0.17, 6).translate(0, 0.085, 0).toNonIndexed(), new THREE.IcosahedronGeometry(0.034, 0).translate(0, 0.19, 0), new THREE.BoxGeometry(0.012, 0.26, 0.012).translate(0.06, 0.14, 0.02).toNonIndexed()])!
    const men = Array.from({ length: 190 }, (_, i) => { const side = (['left', 'right', 'back', 'left', 'right'] as const)[i % 5]!, along = rnd(-0.5, 0.5); return { side, along: along * (side === 'back' ? l.w : l.h + 0.6), out: rnd(0.16, 1.5), from: rnd(4.6, 8.5), late: rnd(0, 0.5), step: rnd(0, 6), torch: i % 3 === 0 ? this.flames.light(new V(0, -50, 0), 0.13, 0.25, rnd(0, 0.3)) : -1 } })
    const crowd = new THREE.InstancedMesh(body, new THREE.MeshStandardMaterial({ color: '#2c2230', roughness: 1, flatShading: true }), men.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new V(0, 1, 0), one = new V(1.6, 1.6, 1.6)
    crowd.frustumCulled = false
    this.bag.add(crowd)
    const place = (side: Side, along: number, out: number) => { const x = side === 'left' ? -l.w / 2 - out : side === 'right' ? l.w / 2 + out : along, z = side === 'back' ? -l.h / 2 - out : along; return new V(x, this.ground + hillside(out, top), z) }
    this.tick((_, t) => {
      men.forEach((u, i) => {
        const go = ease.out(THREE.MathUtils.clamp((t - u.late * 0.6) / (L * 0.86), 0, 1)), back = t > s.settle ? ease.in(Math.min(1, (t - s.settle) / (s.tail * 1.15))) : 0, out = u.out + (u.from - u.out) * (1 - go) + back * 9, moving = go < 0.98 || back > 0
        const p = place(u.side, u.along, out)
        p.y += moving ? Math.abs(Math.sin(t * 13 + u.step)) * 0.05 : Math.max(0, Math.sin(t * 7 + u.step)) * 0.03
        crowd.setMatrixAt(i, m.compose(p, q.setFromAxisAngle(up, (u.side === 'left' ? Math.PI / 2 : u.side === 'right' ? -Math.PI / 2 : 0) + Math.sin(t * 5 + u.step) * 0.2), one))
        if (u.torch >= 0) this.fires?.move(u.torch, p.add(new V(0.1, 0.4, 0.03)))
      })
      crowd.instanceMatrix.needsUpdate = true
    })
    // Чёрные флаги втыкают в края холма, и они остаются.
    for (const [i, b] of bannerSpots(l).entries()) if (h.models.has('raidFlag')) {
      const f = h.models.make('raidFlag'), side = b.side
      f.userData.keep = true
      const holder = new THREE.Group()
      f.scale.setScalar(BANNER)
      holder.add(f)
      holder.position.y = -50
      this.bag.add(holder)
      const start = 0.15 + i * 0.07
      void h.tween(L * 0.8, (k) => { const out = 7 * (1 - k), p = place(side, side === 'back' ? b.x : b.z, out + 0.07); holder.position.set(p.x, k > 0.98 ? this.ground : p.y + Math.abs(Math.sin(k * 40)) * 0.07, p.z); f.rotation.y = b.turn; f.rotation.z = Math.sin(k * 30) * 0.16 * (1 - k) }, ease.out, start).then(() => { h.fx.burst({ at: holder.position.clone(), color: '#7a6a62', count: 7, size: 0.18, spread: 0.1 }); return h.tween(0.3, (k) => { f.rotation.z = Math.sin(k * Math.PI * 3) * 0.12 * (1 - k) }, ease.linear) })
    }
    // Тараны бьют в боковые края.
    for (const side of ['left', 'right'] as const) if (h.models.has('ram')) {
      const ram = h.models.make('ram'), z = l.h > 3 ? 0.5 : 0
      ram.userData.keep = true
      this.bag.add(ram)
      ram.rotation.y = side === 'left' ? Math.PI / 2 : -Math.PI / 2
      this.tick((_, t) => { const k = ease.out(Math.min(1, t / (L * 0.72))), back = t > s.settle ? ((t - s.settle) / s.tail) ** 2 * 6 : 0, swing = k >= 1 && !back ? Math.max(0, Math.sin(t * 9)) * 0.22 : 0; ram.position.copy(place(side, z, 0.55 + 6 * (1 - k) + swing + back)) })
      for (let i = 0; i < 4; i++) h.later(L * 0.76 + i * 0.35 * L * 0.42, () => { const at = place(side, z, 0.1); h.fx.rubble({ at, color: open(side) ? '#a08a70' : '#d3cbb8', count: 7, size: 0.045, up: 1.5, floor: this.ground }); h.fx.burst({ at, color: '#c9b79d', count: 7, size: 0.2 }); h.shake(0.16, 0.022) })
    }
    // Горящие стрелы летят в крайние дома, где нет стены.
    const edge = this.town(s).filter((b) => (['left', 'right', 'back', 'front'] as const).some((side) => open(side) && l.along(side).includes(b.plot)))
    for (let i = 0; i < Math.min(26, edge.length * 4); i++) {
      const b = edge[i % edge.length]!, x = l.x(b.plot), side = Math.abs(x) > l.w / 2 - 1 ? Math.sign(x) : 0, from = side ? new V(side * (l.w / 2 + 1.8), this.ground + 0.1, b.at.z + rnd(-0.7, 0.7)) : new V(b.at.x + rnd(-1, 1), this.ground - 0.6, b.at.z > 0 ? l.h / 2 + 1.7 : -l.h / 2 - 2), to = b.at.clone().add(new V(rnd(-0.2, 0.2), b.h * rnd(0.3, 0.8), 0.2)), t0 = L * 0.42 + i * (L * 0.03)
      this.every(0.022, t0, t0 + 0.55, (t) => { const k = (t - t0) / 0.55, at = from.clone().lerp(to, k); at.y += Math.sin(k * Math.PI) * 1.25; h.fx.burst({ at, color: '#ffa53a', count: 1, glow: true, spread: 0.01, speed: 0.04, up: 0, size: 0.17, gravity: 0, life: 0.24 }) })
      if (i < edge.length * 2) h.later(t0 + 0.55, () => { if (!b.piece.ruin && b.piece.group.visible) this.burning.set(b.plot, [...(this.burning.get(b.plot) ?? []), this.flames.light(to.clone().setY(to.y - 0.05), 0.16, 0.26)]); h.fx.burst({ at: to, color: '#ffb347', count: 6, glow: true, size: 0.07, up: 0.9 }) })
    }
    // Золото гаснет: блеск уносят с холма.
    for (const x of this.town(s)) if (x.material === 'gold') {
      const c = coat(x.piece.model), side = Math.sign(x.at.x) || 1
      void h.tween(L * 0.45, (k) => { dial(c, 'grey', 0.85 * k); for (const m of c.body) m.color.setScalar(1 - 0.25 * k); for (const m of c.lamps) m.color.setScalar(1 - 0.8 * k) }, ease.inOut, L * 0.55)
      this.every(0.05, L * 0.6, L * 1.05, () => h.fx.burst({ at: x.at.clone().setY(x.at.y + x.h * 0.5), color: COLOR.gold, count: 2, glow: true, spread: 0.2, speed: 0.4, up: 1.5, size: 0.09, gravity: 2.5, life: 1, wind: side * 2.2 }))
    }
    this.tick((_, t) => { h.lamp.color.set('#ff6a2a'); h.lamp.position.set(t % 1.4 < 0.7 ? -l.w / 2 - 0.4 : l.w / 2 + 0.4, this.ground + 0.8, 0.4); h.lamp.intensity = 5 * Math.min(1, t / L) * (t > s.settle ? Math.max(0, 1 - (t - s.settle)) : 1) * (0.85 + 0.15 * Math.sin(t * 19)) })
  }

  // ───────────────────────────── Землетрясение ─────────────────────────────

  private quake(s: Strike) {
    const h = this.h, L = s.lead, l = h.layout, x = l.x(s.plan.crack ?? 0) + 0.5, y = this.ground, low = h.floors.get(1)!.group.position.y - 1.2, back = -l.h / 2, front = l.h / 2, open = L * 0.36
    h.world.to(DOOM_MOOD.quake, L * 0.6)
    this.tremble(0, s.settle, (k) => { const t = k * s.settle; return t < open ? 0.006 + 0.026 * (t / open) : 0.03 * Math.max(0.25, 1 - (t - open) / 2.4) })
    // Трещина бежит от среза вглубь холма.
    const pos: number[] = [], n = 26, edge = (i: number) => Math.sin(i * 2.1) * 0.05 + Math.sin(i * 5.3) * 0.035
    for (let i = 0; i < n; i++) { const z0 = front - (i / n) * (front - back), z1 = front - ((i + 1) / n) * (front - back), a = edge(i), b = edge(i + 1), w = 0.05; pos.push(x + a - w, y + 0.045, z0, x + a + w, y + 0.045, z0, x + b + w, y + 0.045, z1, x + a - w, y + 0.045, z0, x + b + w, y + 0.045, z1, x + b - w, y + 0.045, z1) }
    const line = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), new THREE.MeshBasicMaterial({ color: '#ffb35a', side: THREE.DoubleSide, toneMapped: false, fog: false }))
    line.frustumCulled = false
    this.bag.add(line)
    this.tick((_, t) => { line.geometry.setDrawRange(0, Math.floor(THREE.MathUtils.clamp((t - 0.2) / (open - 0.25), 0, 1) * n) * 6); line.visible = t < open + 0.1 })
    // На дне разлома течёт лава.
    const bed = low + 0.3, wall = new THREE.Mesh(new THREE.PlaneGeometry(1.6, y - bed).translate(0, (y - bed) / 2, 0), new THREE.MeshBasicMaterial({ color: '#3a0f06', fog: false })), floor = new THREE.Mesh(new THREE.PlaneGeometry(1.3, front - back + 0.3).rotateX(-Math.PI / 2), lava()), sill = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2.4).translate(0, -1.2, 0), lava())
    wall.position.set(x, bed, back - 0.25)
    floor.position.set(x, bed, -0.12)
    sill.position.set(x, bed, front + 0.03)
    // Лучи из трещины.
    const rays = [0, 1, 2, 3, 4].map((i) => {
      const g = new THREE.BufferGeometry(), up = 1.9 - i * 0.12, bright = new THREE.Color('#ff6a1a').multiplyScalar(0.16), dark = new THREE.Color('#000000'), z = front - 0.2 - i * ((front - back - 0.3) / 4)
      g.setAttribute('position', new THREE.Float32BufferAttribute([-0.28, 0, z, 0.28, 0, z, 0.72, up, z, -0.28, 0, z, 0.72, up, z, -0.72, up, z], 3))
      g.setAttribute('color', new THREE.Float32BufferAttribute([bright, bright, dark, bright, dark, dark].flatMap((c) => c.toArray()), 3))
      const r = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false, opacity: 0 }))
      r.position.set(x, y + 0.02, 0)
      r.renderOrder = 7
      this.air.add(r)
      return r
    })
    h.later(open, () => {
      this.split = new Split(h, x)
      this.air.add(wall, floor, sill)
      h.lamp.color.set('#ff8a3a')
      h.lamp.position.set(x, y + 0.5, 0.6)
      for (let i = 0; i < 9; i++) { const at = new V(x, y + 0.05, back + (i / 8) * (front - back)); h.fx.burst({ at, color: '#d9bf98', count: 12, spread: 0.3, speed: 1.2, up: 1.5, size: 0.42, life: 1.6 }); h.fx.rubble({ at, color: '#8f7760', count: 5, size: 0.06, up: 2.6, speed: 0.9, floor: y }) }
      h.fx.burst({ at: new V(x, y, 0), color: '#ffb35a', count: 40, glow: true, spread: 1.4, speed: 0.6, up: 2.8, size: 0.12, life: 1.4 })
      this.blaze(0.22, 0.3)
    })
    this.tick((_, t) => {
      if (!this.split || this.slammed) return
      const k = THREE.MathUtils.clamp((t - open) / (L * 0.3), 0, 1), wide = ease.back(k) * 0.66 + Math.sin(t * 47) * 0.012
      this.split.gap = Math.max(0, wide)
      floor.scale.x = sill.scale.x = Math.max(0.01, wide * 0.8)
      h.lamp.intensity = 10 * k * (0.85 + 0.15 * Math.sin(t * 21))
      for (const [i, r] of rays.entries()) { (r.material as THREE.MeshBasicMaterial).opacity = k * (0.55 + 0.2 * Math.sin(t * 6 + i * 1.9)); r.scale.x = 0.6 + wide * 0.9 }
    })
    this.every(0.09, open, s.settle, () => { if (!this.slammed) h.fx.burst({ at: new V(x + rnd(-0.2, 0.2), y - 0.2, rnd(back, front)), color: Math.random() < 0.4 ? '#ffb35a' : '#d9bf98', glow: Math.random() < 0.4, count: 3, spread: 0.15, speed: 0.3, up: 1.8, size: 0.2, life: 1.2 }) })
    // С краёв холма сыплются камни, дома шатаются.
    this.every(0.12, 0.2, s.settle, () => { const side = Math.random() < 0.5 ? -1 : 1; h.fx.rubble({ at: new V(side * (l.w / 2 + 0.3), y - 0.3, rnd(back, front)), color: '#8a7560', count: 2, size: 0.07, up: 0.8, speed: 1.4, floor: y - 3, life: 1.6 }) })
    for (const b of this.town(s)) {
      const stone = b.material === 'stone'
      this.tick((_, t) => { if (t > L || b.piece.ruin) return; const k = Math.min(1, t / open); b.piece.model.rotation.z = Math.sin(t * 27 + b.plot) * (stone ? 0.045 : 0.022) * k; b.piece.model.rotation.x = Math.sin(t * 23 + b.plot * 2) * 0.02 * k })
      if (stone) this.every(0.22, open * 0.7 + rnd(0, 0.2), L, () => h.fx.rubble({ at: b.at.clone().setY(b.at.y + b.h * 0.7), color: '#c9c2b3', count: 3, size: 0.04, up: 0.9, speed: 0.8, floor: y }))
    }
  }
  /** Половины сходятся с ударом. */
  private slam() {
    if (this.slammed || !this.split) return
    this.slammed = true
    const h = this.h, split = this.split, from = split.gap, x = this.h.layout.x(this.s!.plan.crack ?? 0) + 0.5, l = h.layout
    void h.tween(0.17, (k) => { split.gap = from * (1 - k) }, ease.in).then(() => {
      split.end()
      if (this.split === split) this.split = null
      for (const o of [...this.air.children]) dispose(o)
      h.lamp.intensity = 0
      h.shake(0.8, 0.1)
      for (let i = 0; i < 10; i++) h.fx.burst({ at: new V(x, this.ground + 0.05, -l.h / 2 + (i / 9) * l.h), color: '#dcc6a4', count: 10, spread: 0.2, speed: 1.6, up: 1.1, size: 0.42, life: 1.4 })
      h.fx.rubble({ at: new V(x, this.ground + 0.1, l.h / 2 - 0.5), color: '#8f7760', count: 26, spread: 0.8, size: 0.06, up: 2.6, floor: this.ground })
    })
  }
  private fold(e: Of<'folded'>) {
    const h = this.h, moved = new Set(e.uids)
    this.slam()
    for (const uid of e.uids) { const p = h.pieces.get(uid); if (p) p.plot = e.to }
    h.glide(e.to, 0.75, (uid) => (moved.has(uid) ? 0.22 : 0), 0.14)
    h.later(0.5, () => h.fx.burst({ at: h.at(e.to, 0.1), color: '#d2ba98', count: 14, spread: 0.4, size: 0.3, speed: 0.8 }))
  }

  // ───────────────────────────── Чума ─────────────────────────────

  private plague(s: Strike) {
    const h = this.h, L = s.lead, l = h.layout
    h.world.to(DOOM_MOOD.plague, L * 0.7)
    this.weather('spores', 0.9)
    const mist = new Mist(l.w + 5.5, l.h + 5, '#b9d072', '#4f6a34')
    mist.group.position.y = this.ground
    this.bag.add(mist.group)
    this.tick((_, t) => { mist.front = THREE.MathUtils.lerp(-l.w / 2 - 3.4, l.w / 2 + 4.5, Math.min(1, t / (L * 1.02))); mist.amount = 0.78 * (t > s.settle ? Math.max(0, 1 - (t - s.settle) / (s.tail * 0.95)) : 1) })
    // Клубы ползут впереди пелены и стекают по срезу.
    this.every(0.07, 0.1, L, (t) => { const x = THREE.MathUtils.lerp(-l.w / 2 - 1.6, l.w / 2 + 0.6, t / L); h.fx.burst({ at: new V(x, this.ground + 0.12, rnd(-l.h / 2, l.h / 2)), color: '#93ad4e', count: 2, spread: 0.3, speed: 0.12, up: 0.12, size: 0.85, life: 1.9, wind: 0.5, alpha: 0.34 }) })
    this.every(0.1, L * 0.5, s.settle + 0.6, () => h.fx.burst({ at: new V(rnd(-l.w / 2, l.w / 2), this.ground - 0.05, l.h / 2 + 0.12), color: '#8aa648', count: 1, spread: 0.2, speed: 0.08, up: -0.3, size: 0.6, life: 1.6, alpha: 0.3 }))
    const flock = new Birds(9, '#1d1b20', 1.5)
    this.air.add(flock.mesh)
    this.tick((_, t) => flock.circle(t, new V(0, this.ground + 2, -0.4), 2.7, 1.05, Math.min(1, t / (L * 0.5)), t > s.settle ? (t - s.settle) / s.tail : 0))
  }
  /** Окна гаснут одно за другим, двери заколачивают, дома сереют, но стоят. */
  private curse(plots: readonly number[]) {
    const h = this.h, l = h.layout, tail = this.s!.tail, list = [...plots].sort((a, b) => l.x(a) - l.x(b))
    list.forEach((plot, i) => {
      const p = h.find(plot)
      if (!p) return
      const wait = (i / Math.max(1, list.length)) * tail * 0.45
      void h.tween(0.32, (k) => h.curse(p, k * 0.99), ease.out, wait).then(() => {
        h.curse(p)
        const b = p.extras.get('boards')
        h.fx.burst({ at: h.at(plot, 0.16).add(new V(0, 0, 0.42)), color: '#a59a84', count: 7, spread: 0.1, speed: 0.5, up: 0.4, size: 0.14 })
        if (b) return h.tween(0.16, (k) => b.scale.setScalar(1.7 - 0.7 * k), ease.in)
      })
    })
    this.wind(tail)
  }

  // ───────────────────────────── Метеорит ─────────────────────────────

  private meteor(s: Strike) {
    const h = this.h, L = s.lead, plot = s.plan.plot ?? 0, to = h.at(plot, 0.25), from = new V(), start = L * 0.16
    h.world.to(mixMood(day, DOOM_MOOD.meteor, 0.55), L * 0.4)
    h.later(L * 0.42, () => h.world.to(DOOM_MOOD.meteor, L * 0.56))
    this.tremble(L * 0.5, L, (k) => 0.018 * k * k)
    // Метка на земле: сюда упадёт.
    const mark = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.5, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff5a2a', transparent: true, depthWrite: false, depthTest: false, toneMapped: false, fog: false }))
    mark.position.copy(h.at(plot, 0.05))
    mark.renderOrder = 9
    this.bag.add(mark)
    const rock = new THREE.IcosahedronGeometry(0.42, 1), tones = ['#fff3c4', '#ffd98a', '#ffb347', '#ff7a22', '#a5371a'].map((c) => new THREE.Color(c)), col: number[] = []
    for (let i = 0; i < rock.attributes.position!.count; i += 3) { const c = tones[Math.floor(Math.random() * 5)]!; for (let k = 0; k < 3; k++) col.push(c.r, c.g, c.b) }
    rock.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    for (let i = 0, a = rock.attributes.position!; i < a.count; i++) { const v = new V().fromBufferAttribute(a, i), k = 1 + 0.24 * Math.sin(v.x * 9 + v.y * 5) * Math.cos(v.z * 8 - v.y * 6); a.setXYZ(i, v.x * k, v.y * k, v.z * k) }
    // Хвост: конус света, который смотрит назад по полёту.
    const tail = new THREE.ConeGeometry(0.62, 5.2, 14, 6, true).translate(0, 2.35, 0), fade: number[] = []
    for (let i = 0; i < tail.attributes.position!.count; i++) { const k = 1 - Math.max(0, tail.attributes.position!.getY(i)) / 5; fade.push(0.95 * k * k, 0.42 * k ** 2.6, 0.08 * k ** 4) }
    tail.setAttribute('color', new THREE.Float32BufferAttribute(fade, 3))
    const wake = new THREE.Mesh(tail, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false }))
    wake.renderOrder = 7
    wake.visible = false
    this.air.add(wake)
    const ball = new THREE.Mesh(rock, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false })), near = halo('#ffb04a', 2.7, 1), wide = halo('#ff6a22', 7, 0.6)
    ball.add(near, wide)
    ball.visible = false
    this.air.add(ball)
    const p = new V(), old = new V()
    this.tick((_, t) => {
      if (this.hit) return
      const k = THREE.MathUtils.clamp((t - start) / (L - start), 0, 1), e = k ** 2.1
      // Шар появляется у верхнего правого края неба, где бы ни стояла камера.
      if (!ball.visible) from.set(0.5, 1.12, 0.5).unproject(h.stage.camera).sub(h.stage.camera.position).normalize().multiplyScalar(44).add(h.stage.camera.position)
      mark.scale.setScalar(1.7 - 0.7 * k + 0.08 * Math.sin(t * 16)); (mark.material as THREE.MeshBasicMaterial).opacity = 0.35 + 0.55 * k
      ball.visible = t > start
      old.copy(ball.position)
      p.lerpVectors(from, to, e)
      ball.position.copy(p)
      ball.scale.setScalar(1.7 - 0.6 * e)
      ball.rotation.set(t * 7, t * 5, 0)
      wake.visible = ball.visible
      wake.position.copy(p)
      wake.scale.setScalar(ball.scale.x)
      wake.quaternion.setFromUnitVectors(new V(0, 1, 0), from.clone().sub(to).normalize())
      h.lamp.color.set('#ffd9a0')
      h.lamp.position.copy(p)
      h.lamp.intensity = 26 * k * k
      if (!ball.visible) return
      const steps = settings.calm ? 1 : 3
      for (let i = 0; i < steps; i++) {
        const at = old.clone().lerp(p, i / steps)
        h.fx.burst({ at, color: '#ff9a3a', count: 2, glow: true, spread: 0.2, speed: 0.25, up: 0.1, size: 1.7 - e, gravity: 0, life: 0.6 })
        if (i % 2 === 0) h.fx.puff({ at, color: '#7d685c', tint: '#a88e7c', hot: '#ff9a3a', count: 1, size: 0.95 - 0.5 * e, spread: 0.2, up: 0.15, life: 1.7, wind: 0 })
      }
    })
  }
  /** Удар: вспышка, волна по холму, столб земли, соседние дома пригибает. */
  private impact() {
    const h = this.h, s = this.s!, plot = s.plan.plot ?? 0, at = h.at(plot, 0.05), l = h.layout
    for (const o of [...this.air.children]) dispose(o)
    for (const o of [...this.bag.children]) dispose(o)
    this.fires = null
    this.blaze(0.92, 0.75)
    h.world.flash = 0
    h.world.to(DUST, 0.7)
    this.tremble(this.t, this.t + 1.5, (k) => 0.15 * (1 - k) ** 1.8)
    h.lamp.position.copy(at).setY(at.y + 0.8)
    void h.tween(1.4, (k) => { h.lamp.intensity = 60 * (1 - k) ** 2 }, ease.linear)
    h.fx.rubble({ at, color: '#7a5b45', hot: '#ff8a3a', count: 90, spread: 0.45, size: 0.085, up: 5.2, speed: 2.6, life: 1.9, floor: this.ground })
    h.fx.burst({ at, color: '#ffb04a', count: 90, glow: true, spread: 0.4, speed: 2.6, up: 4.6, size: 0.24, gravity: 3.5, life: 1.2 })
    h.fx.puff({ at, color: '#5a473b', tint: '#a08670', hot: '#ff8a34', count: 40, spread: 0.45, size: 0.42, speed: 1.5, up: 3.4, life: 1.9 })
    // Ударная волна: светлое кольцо и стена пыли.
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff0cc', transparent: true, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide }))
    ring.position.copy(at).setY(this.ground + 0.12)
    this.air.add(ring)
    void h.tween(0.85, (k) => { ring.scale.setScalar(0.3 + k * 10); (ring.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - k) })
    for (let r = 0; r < 5; r++) h.later(r * 0.08, () => { const n = 10 + r * 4; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, x = at.x + Math.cos(a) * (0.7 + r * 0.95), z = at.z + Math.sin(a) * (0.7 + r * 0.95); if (Math.abs(x) < l.w / 2 + 0.6 && Math.abs(z) < l.h / 2 + 0.4) h.fx.burst({ at: new V(x, this.ground + 0.06, z), color: '#d9bd98', count: 2, spread: 0.1, speed: 0.5, up: 0.7, size: 0.42, life: 1.1 }) } })
    for (const b of this.town(s)) {
      if (b.plot === plot) continue
      const dx = b.at.x - at.x, dz = b.at.z - at.z, far = Math.hypot(dx, dz), power = 0.34 / Math.max(1, far * 0.8)
      void h.tween(1, (k) => { const a = Math.sin(k * Math.PI * 3) * (1 - k) ** 1.5 * power; b.piece.model.rotation.z = (-dx / far) * a; b.piece.model.rotation.x = (dz / far) * a }, ease.linear, far * 0.07)
    }
    // Рассвеченный столб над воронкой.
    const g = halo('#8fd8ff', 1.8, 0)
    g.position.copy(at).setY(at.y + 0.15)
    this.bag.add(g)
    const t0 = this.t
    this.tick((_, t) => { g.material.opacity = 0.75 * THREE.MathUtils.clamp((t - t0 - 0.6) / 0.6, 0, 1) * (0.85 + 0.15 * Math.sin(t * 5)) })
    this.every(0.12, this.t + 0.3, s.settle, () => h.fx.puff({ at: at.clone(), color: '#7d6a5e', count: 1, size: 0.24, spread: 0.2, up: 1.1, life: 1.7 }))
  }
  /** Предмет из столбца вырывает взрывом вверх. */
  private fling(uid: number) {
    const h = this.h, p = h.pieces.get(uid)
    if (!p) return
    const a = p.group.getWorldPosition(new V()), g = p.group, scale = g.scale.x, dir = new V(rnd(-1.6, 1.6), 0, rnd(0.2, 1.2)), rise = this.ground - a.y
    this.bag.attach(g)
    g.userData.keep = true
    void h.tween(0.95, (k) => { g.position.set(a.x + dir.x * k, a.y + (rise + 0.2) * Math.min(1, k * 4) + (2.6 * k - 3 * k * k) * 1.5, a.z + dir.z * k); g.rotation.set(k * 6, k * 4, k * 5); g.scale.setScalar(Math.max(0.01, scale * (1 - k ** 3))) }, ease.linear).then(() => { g.visible = false })
    h.fx.burst({ at: new V(a.x, this.ground + 0.1, a.z), color: '#ffb04a', count: 12, glow: true, up: 2.6, size: 0.12 })
  }
  private craterAt(plot: number) {
    const h = this.h, x = h.layout.x(plot), z = h.layout.z(plot), m = h.prop('crater', x, z)
    h.flatten(plot)
    if (m) void h.tween(0.5, (k) => m.scale.set(0.6 + 0.4 * k, Math.max(0.01, k), 0.6 + 0.4 * k), ease.back)
    h.fx.burst({ at: h.at(plot, 0.15), color: '#8fdcff', count: 26, glow: true, spread: 0.3, up: 1.5, speed: 0.4, size: 0.1, life: 1.5 })
    h.marks.add(h.at(plot, 0.6), 'звёздное железо', 'legend', 1.6, 0.4)
  }
}
