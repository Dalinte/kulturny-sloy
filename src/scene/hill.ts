import * as THREE from 'three'
import type { Aim, CreateHill, Game, HillView, Spot } from '../app/contract.ts'
import { onSettings, settings } from '../app/settings.ts'
import { BUILDINGS, LEGENDS } from '../content/index.ts'
import type { Applied, BuildingId, Era, GameEvent, GameState, Part, Ref, Side } from '../core/types.ts'
import type { Place } from '../ui/tip.ts'
import { arc, dispose, Fx, ray, shaft } from './fx.ts'
import { Floor, LIFT, mound } from './ground.ts'
import { frame, LAYER, Layout, mixPose, pose, ROCK, spot, type Pose, type Region } from './layout.ts'
import { Marks } from './marks.ts'
import { ghost, Models } from './models.ts'
import { ease, Timeline } from './motion.ts'
import { Stage } from './stage.ts'
import { World } from './world.ts'

const DEF = new Map(BUILDINGS.map((b) => [b.id, b]))
export const COLOR = { good: '#74dba6', bad: '#e2583e', ruin: '#ffb23a', idle: '#9fc4c9', legend: '#f7e08a', gold: '#ffd257', wall: '#d9c7a3' }

/** Куда вписан холм: середина между керном, лотками и колесом. */
const PLAY: Region = { left: 0.178, right: 0.805, top: 0.1, bottom: 0.765 }
const SPLIT: Region = { left: 0.19, right: 0.79, top: 0.07, bottom: 0.93 }
const REST: Region = { left: 0.2, right: 0.8, top: 0.16, bottom: 0.82 }
const PITCH = 0.62, PITCH_OPEN = 0.31

/** Предмет холма: здание, которое потом станет руиной с тем же номером. */
interface Piece {
  uid: number
  id: BuildingId
  era: Era
  plot: number
  ruin: boolean
  /** Точка на участке. Внутри model и украшения. */
  group: THREE.Group
  model: THREE.Object3D
  star: THREE.Object3D | null
  extras: Map<string, THREE.Object3D>
}

const starShape = (() => {
  const s = new THREE.Shape()
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.045 : 0.1; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r) }
  return new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1 }).translate(0, 0, -0.015)
})()
const starMaterial = new THREE.MeshStandardMaterial({ color: '#ffcf4a', emissive: '#ff9d1e', emissiveIntensity: 0.55, metalness: 0.5, roughness: 0.3 })
const grey = new THREE.MeshStandardMaterial({ color: '#77726c', roughness: 1 })
const tint = new THREE.MeshStandardMaterial({ vertexColors: true, color: '#8f98a0', roughness: 1 })

export const createHill: CreateHill = async (canvas, game) => {
  const stage = new Stage(canvas, { background: null, ambient: 0.5, exposure: 1.06, fov: 26, sun: { color: '#ffd9a0', intensity: 3.1, position: [-7, 12, 8], area: 7, mapSize: 2048 } })
  const models = new Models(), files = Object.keys(import.meta.glob('/public/models/*.glb', { query: '?url' })).map((p) => p.replace('/public/', './'))
  if (files.length) await models.load(files)
  return new Hill(stage, models, game)
}

export class Hill implements HillView {
  readonly stage: Stage
  readonly models: Models
  readonly game: Game
  readonly world: World
  readonly fx: Fx
  readonly marks: Marks
  readonly timeline: Timeline<GameEvent>
  /** Всё, что качается вместе с холмом: землетрясение двигает эту группу. */
  readonly root = new THREE.Group()
  layout = new Layout(6, 4)
  state: GameState | null = null
  floors = new Map<Era, Floor>()
  readonly pieces = new Map<number, Piece>()
  /** Сколько слоёв лежит под верхним этажом. Меняется плавно, когда начинается эпоха. */
  depth = 0
  open = 0
  private readonly props = new THREE.Group()
  private readonly overlay = new THREE.Group()
  private readonly deco = new Map<number, THREE.Object3D>()
  private wantOpen = 0
  private now: Pose | null = null
  private goal: Pose | null = null
  private zoom = 1
  private yaw = 0
  /** Анимации одного показа. Новый показ или пропуск отменяет старые. */
  private run = 0
  private readonly offs: (() => void)[] = []
  private ghostKey = ''

  constructor(stage: Stage, models: Models, game: Game) {
    this.stage = stage
    this.models = models
    this.game = game
    this.world = new World(stage.scene)
    this.world.adopt(models)
    this.fx = new Fx(stage)
    this.marks = new Marks(stage)
    this.timeline = new Timeline(stage)
    stage.scene.add(this.root)
    this.root.add(this.props, this.overlay)
    onSettings((s) => { stage.speed = s.speed; this.fx.calm = s.calm })
    stage.onResize(() => this.aimCamera(true))
    this.listen()
  }

  // ───────────────────────────── Договор ─────────────────────────────

  reset(state: GameState | null) {
    this.run++
    this.timeline.stop()
    this.fx.clear()
    this.marks.clear()
    this.state = state
    this.depth = state ? state.epoch - 1 : 0
    this.build(state)
    this.aimCamera(true)
    this.stage.invalidate()
  }

  async play(before: GameState, applied: Applied, onEvent: (event: GameEvent, skipped: boolean) => void) {
    const run = ++this.run
    this.clearOverlay()
    this.state = applied.state
    await this.timeline.play(applied.events, applied.duration, (e, skipped) => {
      if (!skipped) this.act(e, before, applied.state)
      onEvent(e, skipped)
    })
    // Последним движениям даём закончиться, если показ не пропустили.
    if (run !== this.run) return
    await Promise.race([Promise.all(this.moves), new Promise((ok) => setTimeout(ok, 1500 / this.stage.speed))])
    if (run !== this.run) return
    this.run++
    this.settle(applied.state)
  }

  skip() { this.run++; this.moves.length = 0; this.fx.clear(); this.timeline.skip(); if (this.state) this.settle(this.state) }

  update(game: Game) {
    this.wantOpen = game.layersOpen || (game.state?.phase === 'won' || game.state?.phase === 'lost') ? 1 : 0
    if (this.wantOpen !== this.open) this.slide()
    this.hints(game)
    this.stage.canvas.style.cursor = game.aim && (game.hand || !game.playing) ? (game.hand && game.refusal ? 'not-allowed' : 'pointer') : ''
    this.stage.invalidate()
  }

  place(at: Spot): Place | null {
    if (!this.state) return null
    const box = new THREE.Box3()
    if (at.at === 'plot' || at.at === 'terrain' || at.at === 'legend' || at.at === 'ash' || at.at === 'curse') this.plotBox(at.plot, box)
    else if (at.at === 'building') { const p = this.find(at.plot); if (p) box.setFromObject(p.group); else this.plotBox(at.plot, box) }
    else if (at.at === 'ruin') { const r = this.state.plots[at.plot]?.ruins[at.layer], p = r && this.pieces.get(r.uid); if (!p) return null; box.setFromObject(p.group) }
    else if (at.at === 'side' || at.at === 'wall') for (const p of this.layout.along(at.side)) this.plotBox(p, box)
    else if (at.at === 'layer') { const f = this.floors.get(at.era); if (!f) return null; const y = f.group.position.y; box.set(new THREE.Vector3(-this.layout.w / 2, y - 0.1, this.layout.h / 2 - 0.1), new THREE.Vector3(this.layout.w / 2, y + 0.3, this.layout.h / 2)) }
    else return null
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
    for (let c = 0; c < 8; c++) {
      const p = this.stage.project(new THREE.Vector3(c & 1 ? box.max.x : box.min.x, c & 2 ? box.max.y : box.min.y, c & 4 ? box.max.z : box.min.z))
      x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y)
    }
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
  }

  // ───────────────────────────── Постройка холма из состояния ─────────────────────────────

  build(state: GameState | null) {
    for (const f of this.floors.values()) f.dispose()
    this.floors.clear()
    this.pieces.clear()
    this.deco.clear()
    this.props.clear()
    this.clearOverlay()
    const show = state ?? { width: 6, height: 4, epoch: 1 as Era }
    this.layout = new Layout(show.width, show.height)
    for (let e = 1; e <= show.epoch; e++) this.addFloor(e as Era)
    if (state) this.settle(state)
    this.arrange()
  }

  addFloor(era: Era): Floor {
    const f = new Floor(era, this.layout, this.models)
    this.floors.set(era, f)
    this.root.add(f.group)
    return f
  }
  get top(): Floor { return this.floors.get(Math.max(...this.floors.keys()) as Era)! }

  /** Приводит холм точно к состоянию: после показа, пропуска, отмены. */
  settle(state: GameState) {
    this.state = state
    this.moves.length = 0
    while (this.floors.size < state.epoch) this.addFloor((this.floors.size + 1) as Era)
    this.depth = state.epoch - 1
    const seen = new Set<number>()
    state.plots.forEach((plot, p) => {
      plot.ruins.forEach((r) => { seen.add(r.uid); this.put(r.uid, r.id, p, true, r.star) })
      if (plot.building) {
        const b = plot.building, piece = (seen.add(b.uid), this.put(b.uid, b.id, p, false, b.star))
        this.extra(piece, 'scaffold', b.fortified)
        this.extra(piece, 'station', b.station)
        this.extra(piece, 'capsule', b.capsule)
        if (b.cursed) this.curse(piece)
      }
    })
    for (const [uid, piece] of this.pieces) if (!seen.has(uid)) { piece.group.removeFromParent(); this.pieces.delete(uid) }
    state.plots.forEach((_, p) => this.seat(p))
    this.furnish(state)
    this.arrange()
    this.aimCamera()
    this.stage.invalidate()
  }

  /** Создаёт или переделывает предмет. Тот же номер остаётся тем же предметом. */
  put(uid: number, id: BuildingId, plot: number, ruin: boolean, star: boolean): Piece {
    let piece = this.pieces.get(uid)
    if (!piece || piece.id !== id) {
      const group = new THREE.Group()
      piece = { uid, id, era: DEF.get(id)!.era, plot, ruin, group, model: this.shape(id, ruin), star: null, extras: new Map() }
      group.add(piece.model)
      this.pieces.set(uid, piece)
    }
    if (piece.ruin !== ruin) this.turn(piece, ruin)
    piece.plot = plot
    piece.group.visible = true
    piece.group.rotation.set(0, 0, 0)
    this.setStar(piece, star)
    return piece
  }

  shape(id: BuildingId, ruin: boolean): THREE.Object3D {
    const name = ruin ? `${id}_ruin` : id
    if (this.models.has(name)) return this.models.make(name)
    // Модели ещё нет: брусок цвета материала.
    const d = DEF.get(id)!, tone = { wood: '#9a6438', clay: '#c46a45', stone: '#b9b2a3', metal: '#7f8c94', bone: '#ede3cc', gold: '#e3b341' }[d.material], h = ruin ? 0.18 : 0.35 + (id.length % 5) * 0.12
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.62, h, 0.56).translate(0, h / 2, 0), new THREE.MeshStandardMaterial({ color: tone, roughness: 0.9 }))
    m.castShadow = m.receiveShadow = true
    const g = new THREE.Group()
    g.add(m)
    return g
  }

  /** Здание превращается в руину и обратно. */
  turn(piece: Piece, ruin: boolean) {
    piece.model.removeFromParent()
    piece.ruin = ruin
    piece.model = this.shape(piece.id, ruin)
    piece.group.add(piece.model)
    for (const k of [...piece.extras.keys()]) this.extra(piece, k, false)
    if (piece.star) { piece.star.removeFromParent(); piece.star = null }
  }

  setStar(piece: Piece, on: boolean) {
    if (on === !!piece.star) return
    if (!on) { piece.star!.removeFromParent(); piece.star = null; return }
    const s = new THREE.Mesh(starShape, starMaterial)
    s.scale.setScalar(piece.ruin ? 0.8 : 1.15)
    s.position.y = this.height(piece) + (piece.ruin ? 0.1 : 0.16)
    piece.star = s
    piece.group.add(s)
  }
  height(piece: Piece): number {
    const box = new THREE.Box3().setFromObject(piece.model)
    return Math.max(0.2, (box.max.y - box.min.y) / Math.max(0.01, piece.group.scale.y))
  }

  extra(piece: Piece, name: string, on: boolean) {
    const old = piece.extras.get(name)
    if (on === !!old) return
    if (!on) { old!.removeFromParent(); piece.extras.delete(name); return }
    const m = this.models.has(name) ? this.models.make(name) : new THREE.Group()
    piece.extras.set(name, m)
    piece.group.add(m)
  }
  curse(piece: Piece) {
    piece.model.traverse((o) => { if (o instanceof THREE.Mesh) o.material = (o.material as THREE.Material).name === 'glow' ? grey : tint })
  }

  /** Расставляет предметы участка: руины прошлых эпох по этажам, свежие в насыпи, здание сверху. */
  seat(plot: number) {
    if (!this.state) return
    const s = this.state.plots[plot]!, x = this.layout.x(plot), z = this.layout.z(plot), top = this.top
    const byEra = new Map<Era, number>()
    for (const r of s.ruins) byEra.set(DEF.get(r.id)!.era, (byEra.get(DEF.get(r.id)!.era) ?? 0) + 1)
    const used = new Map<Era, number>(), live = this.state.phase === 'build'
    for (const r of s.ruins) {
      const p = this.pieces.get(r.uid)!, era = p.era, n = byEra.get(era)!, i = used.get(era) ?? 0, place = spot(i, n), floor = this.floors.get(era) ?? top
      used.set(era, i + 1)
      p.group.removeFromParent()
      floor.things.add(p.group)
      const inside = live && era === top.era
      p.group.position.set(x + (inside ? 0 : place.x), inside ? i * LIFT : 0, z + (inside ? 0 : place.z))
      p.group.scale.setScalar(inside ? 0.5 : place.scale)
      p.group.visible = !inside || !s.building
      p.group.rotation.y = inside ? 0 : ((r.uid * 37) % 5) * 0.12 - 0.24
    }
    if (s.building) {
      const p = this.pieces.get(s.building.uid)!
      p.group.removeFromParent()
      top.things.add(p.group)
      p.group.position.set(x, this.lift(plot), z)
      p.group.scale.setScalar(1)
    }
  }
  /** Высота насыпи под зданием. */
  lift(plot: number): number { return this.mounds(plot) * LIFT }
  private mounds(plot: number) { const s = this.state?.plots[plot]; return s?.building ? s.ruins.filter((r) => DEF.get(r.id)!.era === this.top.era).length : 0 }

  /** Рельеф, стены, шахты, зола, насыпи и мелочь на пустых участках. */
  furnish(state: GameState) {
    this.props.clear()
    this.deco.clear()
    this.top.group.add(this.props)
    const put = (name: string, x: number, z: number, turn = 0) => { if (!this.models.has(name)) return null; const m = this.models.make(name); m.position.set(x, 0, z); m.rotation.y = turn; this.props.add(m); return m }
    state.plots.forEach((plot, p) => {
      const x = this.layout.x(p), z = this.layout.z(p), n = this.mounds(p)
      if (plot.terrain) put(plot.terrain, x, z)
      if (plot.shaft) put('shaft', x, z)
      if (plot.ash) put('ash', x, z)
      if (n) { const m = mound(this.top.era, n); m.position.set(x, 0, z); this.props.add(m) }
      if (state.phase === 'build' && !plot.building && !plot.terrain && !plot.ash && (p * 13 + state.epoch * 5) % 3 !== 0) {
        const d = put(`deco${state.epoch}${'abc'[(p * 7 + state.epoch) % 3]}`, x, z, ((p * 5) % 4) * (Math.PI / 2))
        if (d) this.deco.set(p, d)
      }
    })
    for (const side of state.walls) this.wall(side)
    for (const r of state.raids) if (state.phase === 'build' && r.generation >= state.generation) for (const side of r.sides) {
      const line = this.layout.along(side), mid = line[Math.floor(line.length / 2)]!, o = this.outside(side), f = put('raidFlag', this.layout.x(mid) + o.x * 0.72, this.layout.z(mid) + o.z * 0.72)
      if (f) f.userData.raid = r.generation
    }
  }
  outside(side: Side) { return { x: side === 'left' ? -1 : side === 'right' ? 1 : 0, z: side === 'back' ? -1 : side === 'front' ? 1 : 0 } }
  wall(side: Side): THREE.Object3D[] {
    const o = this.outside(side), out: THREE.Object3D[] = []
    for (const p of this.layout.along(side)) {
      const m = this.models.has('wall') ? this.models.make('wall') : new THREE.Mesh(new THREE.BoxGeometry(1, 0.3, 0.14).translate(0, 0.15, 0), new THREE.MeshStandardMaterial({ color: COLOR.wall }))
      m.position.set(this.layout.x(p) + o.x * 0.46, 0, this.layout.z(p) + o.z * 0.46)
      m.rotation.y = o.x ? Math.PI / 2 : 0
      this.props.add(m)
      out.push(m)
    }
    return out
  }

  // ───────────────────────────── Этажи и камера ─────────────────────────────

  /** Высоты этажей по числу слоёв и раздвижению. */
  arrange() {
    const top = this.top.era
    for (const [era, f] of this.floors) {
      f.group.position.y = this.layout.y(top - era - (top - 1 - this.depth), this.open)
      f.squeeze(this.open)
    }
    const world = this.layout.y(this.depth, this.open) - LAYER - ROCK + 0.12
    this.world.group.position.y = world
    this.world.volcano.visible = true
  }

  aimCamera(now = false) {
    const h = this.layout, depth = this.depth, low = h.y(depth, this.wantOpen)
    const box = new THREE.Box3(new THREE.Vector3(-h.w / 2 - 0.1, (this.wantOpen ? low : Math.max(low, -1.9)) - 0.3, -h.h / 2), new THREE.Vector3(h.w / 2 + 0.1, 0.75, h.h / 2 + 0.1))
    const region = !this.state ? REST : this.wantOpen ? SPLIT : PLAY
    this.goal = frame(this.stage.camera, box, region, this.wantOpen ? PITCH_OPEN : PITCH, this.yaw)
    this.goal.distance /= this.zoom
    if (now || !this.now) { this.now = this.goal; this.applyCamera(); return }
    this.fly()
  }
  private flying = false
  private fly() {
    if (this.flying) return
    this.flying = true
    this.stage.animate((dt) => {
      const k = 1 - Math.exp(-dt * 6)
      this.now = mixPose(this.now!, this.goal!, settings.calm ? 1 : k)
      const done = Math.abs(this.now.distance - this.goal!.distance) < 0.01 && this.now.target.distanceTo(this.goal!.target) < 0.004 && Math.abs(this.now.yaw - this.goal!.yaw) < 0.001 && Math.abs(this.now.pitch - this.goal!.pitch) < 0.001
      if (done) this.now = this.goal
      this.applyCamera()
      if (done) this.flying = false
      return !done
    })
  }
  private applyCamera() { pose(this.stage.camera, this.now!); this.marks.sync(); this.stage.invalidate() }

  /** Слои раздвигаются или складываются. */
  private sliding = false
  private slide() {
    this.aimCamera()
    if (this.sliding) return
    this.sliding = true
    this.stage.animate((dt) => {
      const step = (dt / (settings.calm ? 0.05 : 0.85)) * Math.sign(this.wantOpen - this.open)
      this.open = THREE.MathUtils.clamp(this.open + step, 0, 1)
      const linear = this.open
      this.open = ease.inOut(linear)
      this.arrange()
      this.open = linear
      this.marks.sync()
      const done = linear === this.wantOpen
      if (done) { this.sliding = false; this.arrange(); this.hints(this.game) }
      return !done
    })
  }

  // ───────────────────────────── Мышь ─────────────────────────────

  private listen() {
    const c = this.stage.canvas, ray3 = new THREE.Raycaster(), p = new THREE.Vector2(), hit = new THREE.Vector3()
    let drag: { x: number; yaw: number } | null = null
    const aim = (e: PointerEvent): Aim | null => {
      if (!this.state) return null
      p.set((e.offsetX / c.clientWidth) * 2 - 1, 1 - (e.offsetY / c.clientHeight) * 2)
      ray3.setFromCamera(p, this.stage.camera)
      const wall = this.game.hand?.kind === 'tool' && this.game.hand.tool === 'wall'
      // Раздвинутые слои читаются сверху вниз: первый этаж под мышью и есть нужный столбец.
      for (const era of [...this.floors.keys()].sort((a, b) => b - a)) {
        const y = this.floors.get(era)!.group.position.y
        if (!ray3.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), hit)) continue
        const plot = this.layout.plot(hit.x, hit.z)
        if (wall && Math.abs(hit.x) < this.layout.w / 2 + 0.8 && Math.abs(hit.z) < this.layout.h / 2 + 0.8) return { side: this.layout.side(hit.x, hit.z) }
        if (plot !== null) return { plot }
        if (!this.open) break
      }
      // Мимо земли, но по зданию: берём то, в которое попали.
      const list = [...this.pieces.values()].filter((x) => !x.ruin && x.group.visible), found = ray3.intersectObjects(list.map((x) => x.group), true)[0]
      const piece = found && list.find((x) => { let o: THREE.Object3D | null = found.object; while (o && o !== x.group) o = o.parent; return !!o })
      return piece ? { plot: piece.plot } : null
    }
    c.addEventListener('pointermove', (e) => {
      if (drag) { this.yaw = THREE.MathUtils.clamp(drag.yaw + (drag.x - e.clientX) * 0.004, -0.6, 0.6); this.aimCamera(); return }
      this.game.point(aim(e))
    })
    c.addEventListener('pointerleave', () => { if (!drag) this.game.point(null) })
    c.addEventListener('pointerdown', (e) => { if (e.button === 1) { e.preventDefault(); drag = { x: e.clientX, yaw: this.yaw }; c.setPointerCapture(e.pointerId) } })
    c.addEventListener('pointerup', () => { drag = null })
    c.addEventListener('click', (e) => { const a = aim(e as PointerEvent); if (a) this.game.click(a); else if (this.game.playing) this.game.skip() })
    c.addEventListener('contextmenu', (e) => { e.preventDefault(); this.game.take(null) })
    c.addEventListener('wheel', (e) => { e.preventDefault(); this.zoom = THREE.MathUtils.clamp(this.zoom * Math.exp(-e.deltaY * 0.0009), 0.75, 1.9); this.aimCamera() }, { passive: false })
  }

  // ───────────────────────────── Подсветка участка и прогноз ─────────────────────────────

  private clearOverlay() {
    for (const o of [...this.overlay.children]) { if (o.userData.shared) o.removeFromParent(); else dispose(o) }
    for (const off of this.offs.splice(0)) off()
    for (const d of this.deco.values()) d.visible = true
    for (const x of this.pieces.values()) if (!x.ruin) x.group.visible = true
    this.ghostKey = ''
  }
  private show(o: THREE.Object3D, shared = false) { o.userData.shared = shared; this.overlay.add(o); return o }

  /** Что видно до щелчка: столбец насквозь, руины сквозь землю, лучи, призрак и числа. */
  hints(game: Game) {
    if (game.playing || !this.state) { if (this.overlay.children.length) this.clearOverlay(); return }
    const { aim, hand, forecast, refusal } = game
    const key = JSON.stringify([aim, hand, this.open === this.wantOpen, this.wantOpen, this.state.generation, this.state.nextUid, this.state.labor, this.state.coins])
    if (key === this.ghostKey) return
    this.clearOverlay()
    this.ghostKey = key
    if (!aim) return
    if ('side' in aim) { this.sideHint(aim.side, !!refusal); return }
    const plot = aim.plot, s = this.state.plots[plot]!, x = this.layout.x(plot), z = this.layout.z(plot), y = this.top.group.position.y
    const color = hand && refusal ? COLOR.bad : hand ? COLOR.good : COLOR.idle
    const column = this.show(shaft(-this.floors.get(1)!.group.position.y + y + 0.02, color, 0.13))
    column.position.set(x, y + 0.01, z)
    const ring = this.show(new THREE.Mesh(new THREE.RingGeometry(0.62, 0.7, 4, 1).rotateZ(Math.PI / 4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, depthTest: false, toneMapped: false })))
    ring.position.set(x, y + 0.03, z)
    ring.renderOrder = 21
    this.deco.get(plot) && (this.deco.get(plot)!.visible = false)

    // Чьи прибавки показать: прогноз для руки или расчёт здания, на которое смотрят.
    const parts: readonly Part[] = forecast ? forecast.parts : s.building ? game.city.find((b) => b.plot === plot)?.parts ?? [] : []
    const helps = new Set(parts.filter((p) => p.from.at === 'ruin' && p.from.plot === plot).map((p) => (p.from as { layer: number }).layer))
    s.ruins.forEach((r, i) => {
      const piece = this.pieces.get(r.uid)!, on = helps.has(i), copy = ghost(piece.model.clone(), on ? COLOR.ruin : COLOR.idle, on ? 0.75 : 0.32)
      copy.traverse((o) => { if (o instanceof THREE.Mesh) { (o.material as THREE.MeshStandardMaterial).depthTest = false; o.renderOrder = 12 } })
      const at = piece.group.getWorldPosition(new THREE.Vector3())
      copy.position.copy(at); copy.scale.copy(piece.group.scale); copy.rotation.copy(piece.group.rotation)
      this.show(copy, true)
    })
    const lift = this.lift(plot) + (hand?.kind === 'tray' && s.building && !this.sameBuilding(game, plot) ? LIFT : 0), head = new THREE.Vector3(x, y + 0.42 + lift, z)
    // Одна руина может дать и силу, и проценты: луч у неё один.
    const lit = new Set<string>()
    for (const part of parts) { const key = JSON.stringify(part.from); if (!lit.has(key)) { lit.add(key); this.beam(part, plot, head) } }

    if (hand?.kind === 'tray') this.ghostBuilding(this.state.trays[hand.tray]?.id, plot, !!refusal, y + lift)
    if (hand?.kind === 'tool' && hand.tool === 'move' && hand.from !== undefined) this.ghostBuilding(this.state.plots[hand.from]!.building?.id, plot, !!refusal, y)
    if (forecast) {
      const n = forecast.after - forecast.before
      if (n || forecast.glory) this.offs.push(this.marks.add(new THREE.Vector3(x, y + 1.25 + lift, z), n >= 0 ? `+${n}` : String(n), n >= 0 ? 'big plus' : 'big minus', Infinity))
      if (forecast.glory) this.offs.push(this.marks.add(new THREE.Vector3(x, y + 0.98 + lift, z), `сразу +${forecast.glory}`, 'glory', Infinity))
      for (const c of forecast.changes) if (c.plot !== plot && c.after !== c.before) {
        const d = c.after - c.before
        this.offs.push(this.marks.add(new THREE.Vector3(this.layout.x(c.plot), y + 0.95 + this.lift(c.plot), this.layout.z(c.plot)), d > 0 ? `+${d}` : String(d), d > 0 ? 'plus' : 'minus', Infinity))
      }
    }
  }
  private sameBuilding(game: Game, plot: number) { const h = game.hand, b = this.state!.plots[plot]!.building; return h?.kind === 'tray' && b?.id === this.state!.trays[h.tray]?.id }

  private ghostBuilding(id: BuildingId | undefined, plot: number, bad: boolean, y: number) {
    if (!id) return
    const g = ghost(this.shape(id, false), bad ? COLOR.bad : COLOR.good, 0.62)
    g.position.set(this.layout.x(plot), y, this.layout.z(plot))
    this.show(g, true)
    const old = this.find(plot)
    if (old && !bad) old.group.visible = false
  }

  /** Луч от источника прибавки: снизу янтарный, от соседа мятный. */
  private beam(part: Part, plot: number, head: THREE.Vector3) {
    const below = part.from.at === 'ruin' && part.from.plot === plot
    // Чужая руина скрыта под землёй: пока слои сложены, дуга идёт от её участка.
    const from = part.from.at === 'ruin' && !below && this.open < 0.5 ? this.at(part.from.plot, 0.05) : this.anchor(part.from)
    if (!from) return
    const color = part.n < 0 ? COLOR.bad : part.from.at === 'ruin' ? COLOR.ruin : part.from.at === 'legend' ? COLOR.legend : part.from.at === 'terrain' ? COLOR.idle : COLOR.good
    if (below) this.show(ray(from, head, color))
    else if (part.from.at === 'building' && part.from.plot === plot) return
    else if (part.from.at === 'legend' || part.from.at === 'terrain') return
    else this.show(arc(from, head, color))
  }
  anchor(ref: Ref): THREE.Vector3 | null {
    if (ref.at === 'ruin') { const r = this.state?.plots[ref.plot]?.ruins[ref.layer], p = r && this.pieces.get(r.uid); return p ? p.group.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.12, 0)) : null }
    if ('plot' in ref) return new THREE.Vector3(this.layout.x(ref.plot), this.top.group.position.y + 0.42 + this.lift(ref.plot), this.layout.z(ref.plot))
    if (ref.at === 'wall') { const o = this.outside(ref.side), line = this.layout.along(ref.side), mid = line[Math.floor(line.length / 2)]!; return new THREE.Vector3(this.layout.x(mid) + o.x * 0.46, this.top.group.position.y + 0.3, this.layout.z(mid) + o.z * 0.46) }
    return null
  }

  private sideHint(side: Side, bad: boolean) {
    const o = this.outside(side), y = this.top.group.position.y
    for (const p of this.layout.along(side)) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(1, 0.34, 0.14).translate(0, 0.17, 0), new THREE.MeshBasicMaterial({ color: bad ? COLOR.bad : COLOR.good, transparent: true, opacity: 0.55, depthWrite: false }))
      m.position.set(this.layout.x(p) + o.x * 0.46, y, this.layout.z(p) + o.z * 0.46)
      m.rotation.y = o.x ? Math.PI / 2 : 0
      this.show(m)
    }
  }

  // ───────────────────────────── Журнал ─────────────────────────────

  readonly moves: Promise<void>[] = []
  /** Движение внутри показа: пропуск и новый показ его обрывают. */
  tween(seconds: number, step: (k: number) => void, curve = ease.out, delay = 0): Promise<void> {
    const run = this.run
    const p = new Promise<void>((done) => {
      let t = -delay
      this.stage.animate((dt) => {
        if (run !== this.run) { done(); return false }
        t += dt
        if (t < 0) return true
        const k = Math.min(1, t / seconds)
        step(curve(k))
        if (k >= 1) { done(); return false }
        return true
      })
    })
    this.moves.push(p)
    return p
  }

  find(plot: number): Piece | undefined { for (const p of this.pieces.values()) if (p.plot === plot && !p.ruin) return p }
  at(plot: number, up = 0): THREE.Vector3 { return new THREE.Vector3(this.layout.x(plot), this.top.group.position.y + this.lift(plot) + up, this.layout.z(plot)) }
  headOf(plot: number): THREE.Vector3 { const p = this.find(plot); return this.at(plot, p ? this.height(p) + 0.12 : 0.4) }

  /** Одно событие журнала. Катастрофы живут в dooms.ts. */
  act(e: GameEvent, _before: GameState, after: GameState) {
    switch (e.type) {
      case 'built': this.drop(e.plot, e.building.uid, e.building.id, e.building.star); break
      case 'upgraded': { const p = this.find(e.plot); if (p) { this.setStar(p, true); this.pulse(p, 0.22); this.fx.burst({ at: this.headOf(e.plot), color: COLOR.gold, count: 34, glow: true, up: 1.8, speed: 0.9, size: 0.11 }) } break }
      case 'moved': this.jump(e.from, e.to); break
      case 'fortified': { const p = this.find(e.plot); if (p) { this.extra(p, 'scaffold', true); this.pulse(p, 0.08) } break }
      case 'capsuled': { const p = this.find(e.plot); if (p) { this.extra(p, 'capsule', true); this.fx.burst({ at: this.at(e.plot, 0.3), color: '#bfe8ff', count: 24, glow: true, up: 1.4 }) } break }
      case 'stationed': for (const plot of e.plots) { const p = this.find(plot); if (p) { this.extra(p, 'station', true); this.pulse(p, 0.08) } } break
      case 'walled': this.wall(e.side).forEach((m, i) => { m.scale.y = 0.01; void this.tween(0.35, (k) => { m.scale.y = Math.max(0.01, k) }, ease.back, i * 0.05); this.fx.burst({ at: m.position.clone(), color: '#cdbb9a', count: 6 }) }); break
      case 'shafted': this.furnish(after); this.fx.burst({ at: this.at(e.plot), color: COLOR.ruin, count: 40, glow: true, up: 2.4, spread: 0.2 }); break
      case 'dug': this.dig(e.plot, e.ruin.uid); break
      case 'buried': this.crumble(e.plot, e.ruin.uid, e.reason === 'overbuilt'); break
      case 'buildingLost': this.lose(e.uid); break
      case 'ruinLost': this.lose(e.uid); break
      case 'drifted': { const p = this.pieces.get(e.uid); if (p) { const from = p.group.position.clone(), to = new THREE.Vector3(this.layout.x(e.to), 0, this.layout.z(e.to)); p.plot = e.to; void this.tween(0.9, (k) => { p.group.position.lerpVectors(from, to, k); p.group.position.y = Math.sin(k * Math.PI) * 0.18 }, ease.inOut) } break }
      case 'folded': this.fold(e.from, e.to, e.uids); break
      case 'grew': { const p = this.find(e.plot); if (p) this.pulse(p, 0.06); this.marks.add(this.headOf(e.plot), `+${e.n}`, 'grow', 0.9); break }
      case 'starred': { const at = this.anchor(e.target); if (at) this.fx.burst({ at, color: COLOR.gold, count: 26, glow: true, up: 1.6, size: 0.1 }); const p = 'plot' in e.target ? this.find(e.target.plot) : undefined; if (p && e.target.at === 'building') this.setStar(p, true); break }
      case 'gloryGained': { const at = this.anchor(e.from); if (at) this.marks.add(at.setY(at.y + 0.5), `+${e.n}`, 'glory', 1.3); break }
      case 'coinsChanged': { const at = e.from && this.anchor(e.from); if (at && e.n) { this.marks.add(at.setY(at.y + 0.4), `${e.n > 0 ? '+' : ''}${e.n}`, 'coin', 1.1); this.fx.burst({ at, color: COLOR.gold, count: 8, glow: true, size: 0.08, up: 1.2 }) } break }
      case 'legendFormed': this.legend(e.plot, LEGENDS.find((l) => l.id === e.id)?.name ?? ''); break
      case 'raided': this.raid(e.sides, e.robbed); break
      case 'scored': this.score(e.plot, e.time, e.n, e.breakdown.parts); break
      case 'epochStarted': this.rise(after); break
      case 'layerSettled': this.shake(0.5, 0.03); break
      case 'finaleScored': { const r = after.plots[e.plot]?.ruins[e.layer], p = r && this.pieces.get(r.uid); if (p) { const at = p.group.getWorldPosition(new THREE.Vector3()); this.marks.add(at.clone().setY(at.y + 0.4), `+${e.n}`, 'glory', 1.5); this.fx.burst({ at, color: COLOR.gold, count: 26, glow: true, up: 2 }); this.pulse(p, 0.2) } break }
      case 'doomStruck': this.shake(0.8, 0.06); break
      default: break
    }
  }

  /** Здание прыгает на месте: сработало. */
  pulse(p: Piece, amount: number) {
    const s = p.group.scale.x
    void this.tween(0.3, (k) => { const b = Math.sin(k * Math.PI) * amount; p.model.scale.set(1 - b * 0.4, 1 + b, 1 - b * 0.4); p.group.scale.setScalar(s) }, ease.linear)
  }

  drop(plot: number, uid: number, id: BuildingId, star: boolean) {
    const p = this.put(uid, id, plot, false, star), y = this.lift(plot)
    this.top.things.add(p.group)
    this.deco.get(plot) && (this.deco.get(plot)!.visible = false)
    const n = this.mounds(plot)
    if (n) { const m = mound(this.top.era, n); m.position.set(this.layout.x(plot), 0, this.layout.z(plot)); this.props.add(m); void this.tween(0.25, (k) => { m.scale.y = Math.max(0.01, k) }) }
    p.group.position.set(this.layout.x(plot), y + 1.3, this.layout.z(plot))
    p.group.scale.setScalar(1)
    void this.tween(0.26, (k) => { p.group.position.y = y + 1.3 * (1 - k) }, ease.in).then(() => {
      this.fx.burst({ at: this.at(plot, 0.02), color: '#d9c39c', count: 20, spread: 0.42, speed: 1.1, up: 0.25, size: 0.2 })
      this.shake(0.16, 0.012)
      return this.tween(0.28, (k) => { const b = Math.sin(k * Math.PI) * 0.16 * (1 - k); p.model.scale.set(1 + b, 1 - b, 1 + b) }, ease.linear)
    })
  }

  jump(from: number, to: number) {
    const p = this.find(from)
    if (!p) return
    p.plot = to
    const a = p.group.position.clone(), b = new THREE.Vector3(this.layout.x(to), this.lift(to), this.layout.z(to))
    void this.tween(0.45, (k) => { p.group.position.lerpVectors(a, b, k); p.group.position.y += Math.sin(k * Math.PI) * 0.9 }, ease.inOut).then(() => { this.fx.burst({ at: this.at(to, 0.02), color: '#d9c39c', count: 14, spread: 0.4, size: 0.18 }) })
  }

  /** Здание оседает в руину: крошится, поднимает пыль и уходит вниз. */
  crumble(plot: number, uid: number, sink: boolean) {
    const p = this.pieces.get(uid)
    if (!p) return
    this.fx.burst({ at: this.at(plot, 0.15), color: '#b7a183', count: 26, spread: 0.4, speed: 0.7, up: 0.9, size: 0.26, life: 1.2 })
    void this.tween(0.32, (k) => { p.model.scale.set(1 + k * 0.12, 1 - k * 0.72, 1 + k * 0.12); p.model.rotation.z = k * 0.05 }, ease.in).then(() => {
      this.turn(p, true)
      p.model.scale.set(1, 1, 1)
      this.setStar(p, !!this.state?.plots[plot]?.ruins.find((r) => r.uid === uid)?.star)
      if (sink) p.group.scale.setScalar(0.5)
      return this.tween(0.2, (k) => { p.model.scale.y = 0.5 + k * 0.5 }, ease.back)
    })
  }
  lose(uid: number) {
    const p = this.pieces.get(uid)
    if (!p) return
    this.fx.burst({ at: p.group.getWorldPosition(new THREE.Vector3()), color: '#8d8073', count: 22, size: 0.24, up: 0.9 })
    void this.tween(0.4, (k) => { p.group.scale.setScalar(Math.max(0.01, 1 - k)); p.group.rotation.y = k * 0.8 }, ease.in).then(() => { p.group.visible = false })
  }
  dig(plot: number, uid: number) {
    const p = this.pieces.get(uid), at = this.at(plot, 0.05)
    this.fx.burst({ at, color: '#8a6a4a', count: 30, spread: 0.3, up: 1.8, gravity: 4, size: 0.14, grow: 0 })
    if (!p) return
    const y = p.group.position.y, up = this.top.group.position.y - (p.group.parent?.parent?.position.y ?? 0)
    void this.tween(0.6, (k) => { p.group.position.y = y + (up + 0.7) * k; p.group.rotation.y = k * 3; p.group.scale.setScalar(0.8) }).then(() => { p.group.visible = false; this.fx.burst({ at: at.clone().setY(at.y + 0.7), color: COLOR.gold, count: 30, glow: true, up: 1.2 }) })
  }
  /** Складка: левый столбец съезжает на правый. */
  fold(from: number, to: number, uids: readonly number[]) {
    for (const uid of uids) {
      const p = this.pieces.get(uid)
      if (!p) continue
      const a = p.group.position.clone(), b = a.clone().setX(this.layout.x(to))
      p.plot = to
      void this.tween(0.8, (k) => { p.group.position.lerpVectors(a, b, k); p.group.position.y = a.y + Math.sin(k * Math.PI) * 0.12 }, ease.inOut)
    }
    void from
  }

  legend(plot: number, name: string) {
    const beam = shaft(-this.floors.get(1)!.group.position.y + this.top.group.position.y + 0.6, COLOR.legend, 0.5)
    beam.position.copy(this.at(plot, 0.6))
    this.root.add(beam)
    this.marks.add(this.headOf(plot).setY(this.headOf(plot).y + 0.25), name, 'legend', 1.9, 0.35)
    this.fx.burst({ at: this.at(plot, 0.1), color: COLOR.legend, count: 50, glow: true, up: 2.6, spread: 0.45, size: 0.12, life: 1.3 })
    void this.tween(1.1, (k) => { (beam.material as THREE.MeshBasicMaterial).opacity = 0.5 * (1 - k); beam.scale.set(1 + k * 0.15, 1, 1 + k * 0.15) }).then(() => dispose(beam))
  }

  raid(sides: readonly Side[], robbed: readonly number[]) {
    for (const side of sides) for (const p of this.layout.along(side)) { const o = this.outside(side); this.fx.burst({ at: this.at(p, 0.1).add(new THREE.Vector3(o.x * 0.7, 0, o.z * 0.7)), color: '#3a2a26', count: 10, size: 0.24, speed: 1.2 }) }
    for (const plot of robbed) { const p = this.find(plot); if (p) void this.tween(0.5, (k) => { p.model.rotation.z = Math.sin(k * 26) * 0.07 * (1 - k) }, ease.linear); this.marks.add(this.headOf(plot), 'ограблено', 'minus', 1.3) }
    this.shake(0.4, 0.02)
  }

  score(plot: number, time: number, n: number, parts: readonly Part[]) {
    const p = this.find(plot)
    if (!p) return
    this.pulse(p, 0.2)
    const head = this.headOf(plot)
    this.marks.add(head, `+${n}`, 'glory', 1, 0.6)
    if (time === 0) for (const part of parts) if (part.from.at === 'ruin') {
      const from = this.anchor(part.from)
      if (!from) continue
      const r = ray(from, this.at(plot, 0.3), COLOR.ruin)
      this.root.add(r)
      void this.tween(0.4, (k) => { r.traverse((o) => { if (o instanceof THREE.Mesh) (o.material as THREE.MeshBasicMaterial).opacity *= 1 - k * 0.12 }) }).then(() => dispose(r))
    }
  }

  /** Новая эпоха: сверху ложится новая земля, старый город уходит слоем вниз. */
  rise(after: GameState) {
    if (this.floors.has(after.epoch)) return
    this.props.clear()
    this.deco.clear()
    const f = this.addFloor(after.epoch), from = this.depth
    this.state = after
    for (const [plot, s] of after.plots.entries()) { void s; this.seat(plot) }
    f.tiles.forEach((tile, i) => {
      const x = i % this.layout.w, z = Math.floor(i / this.layout.w)
      tile.position.y = 5
      void this.tween(0.5, (k) => { tile.position.y = 5 * (1 - k) }, ease.out, 0.05 * (x + z)).then(() => { if (i % 3 === 0) this.fx.burst({ at: this.at(i), color: '#cbb492', count: 8, size: 0.24 }) })
    })
    void this.tween(1.3, (k) => { this.depth = from + (after.epoch - 1 - from) * k; this.arrange() }, ease.inOut)
    this.aimCamera()
  }

  shake(seconds: number, power: number) {
    if (settings.calm) return
    void this.tween(seconds, (k) => { const a = power * (1 - k); this.root.position.set((Math.random() - 0.5) * a, (Math.random() - 0.5) * a, 0) }, ease.linear).then(() => this.root.position.set(0, 0, 0))
  }

  private plotBox(plot: number, box: THREE.Box3) {
    const x = this.layout.x(plot), z = this.layout.z(plot), y = this.top.group.position.y
    box.expandByPoint(new THREE.Vector3(x - 0.45, y, z - 0.45)).expandByPoint(new THREE.Vector3(x + 0.45, y + 0.5, z + 0.45))
  }
}

export { LAYER }
