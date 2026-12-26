import * as THREE from 'three'
import type { CreateHill, Game, HillView, Spot } from '../app/contract.ts'
import { onSettings, settings } from '../app/settings.ts'
import { BUILDINGS, HILLS, LEGENDS } from '../content/index.ts'
import type { Applied, BuildingId, DoomId, Era, GameEvent, GameState, Part, Ref, Side } from '../core/types.ts'
import type { Place } from '../ui/tip.ts'
import { Aimer } from './aim.ts'
import { BANNER, bannerSpots, Dooms, strikeOf, warm } from './dooms.ts'
import { Finale } from './finale.ts'
import { dispose, Fx, ray, shaft } from './fx.ts'
import { Floor, LIFT, mound } from './ground.ts'
import { frame, LAYER, Layout, mixPose, pose, ROCK, spot, type Pose, type Region } from './layout.ts'
import { Life } from './life.ts'
import { Marks } from './marks.ts'
import { coat, gild, strip } from './matter.ts'
import { Models } from './models.ts'
import { day, DAWN, DOOM_MOOD, mixMood, TRIUMPH, type Mood } from './mood.ts'
import { ease, Timeline } from './motion.ts'
import { listen } from './pointer.ts'
import { Signs } from './signs.ts'
import { margin } from './slope.ts'
import { Stage } from './stage.ts'
import { Sky, type Kind } from './weather.ts'
import { SKYLINE, World } from './world.ts'

export const DEF = new Map(BUILDINGS.map((b) => [b.id, b]))
export const COLOR = { good: '#74dba6', bad: '#e2583e', ruin: '#ffb23a', idle: '#9fc4c9', legend: '#f7e08a', gold: '#ffd257', wall: '#d9c7a3' }
/** Цвет материала здания: им летят обломки. */
export const TONE = { wood: '#8a5a34', clay: '#c46a45', stone: '#b9b2a3', metal: '#7f8c94', bone: '#ede3cc', gold: '#e3b341' }

/** Куда вписан холм при каждом виде: середина между керном, лотками и колесом. */
export type View = 'play' | 'open' | 'doom' | 'final' | 'end' | 'rest'
const VIEWS: Record<View, { region: Region; pitch: number }> = {
  play: { region: { left: 0.187, right: 0.798, top: 0.075, bottom: 0.72 }, pitch: 0.52 },
  open: { region: { left: 0.19, right: 0.79, top: 0.085, bottom: 0.955 }, pitch: 0.34 },
  doom: { region: { left: 0.187, right: 0.798, top: 0.24, bottom: 0.735 }, pitch: 0.43 },
  // Подсчёт финала: над верхним этажом нужно место для крупных чисел.
  final: { region: { left: 0.19, right: 0.79, top: 0.2, bottom: 0.955 }, pitch: 0.36 },
  // Экран итога: холм со склонами стоит в музейной нише, слева место под бирки эпох.
  end: { region: { left: 0.276, right: 0.88, top: 0.13, bottom: 0.78 }, pitch: 0.3 },
  rest: { region: { left: 0.2, right: 0.8, top: 0.2, bottom: 0.84 }, pitch: 0.42 },
}
/** Погода, которая подсказывает катастрофу за два поколения до удара. */
const OMEN: Partial<Record<DoomId, [Kind, number]>> = { fire: ['embers', 0.35], eruption: ['ash', 0.16], flood: ['rain', 0.35], plague: ['spores', 0.4] }

/** Предмет холма: здание, которое потом станет руиной с тем же номером. */
export interface Piece {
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
  cursed: boolean
}
/** Где стоит предмет, когда всё улеглось. */
export interface Seat { floor: Floor; x: number; y: number; z: number; scale: number; turn: number; visible: boolean }

/** Сколько этажей видно. На развилке и в лавке номер эпохи уже новый, но её земля ляжет только по событию epochStarted. */
const shown = (s: GameState): Era => (s.phase === 'omen' || s.phase === 'shop' ? Math.max(1, s.epoch - 1) : s.epoch) as Era

const starShape = (() => {
  const s = new THREE.Shape()
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.045 : 0.1; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r) }
  return new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1 }).translate(0, 0, -0.015)
})()
const starMaterial = new THREE.MeshStandardMaterial({ color: '#ffcf4a', emissive: '#ff9d1e', emissiveIntensity: 0.7, metalness: 0.5, roughness: 0.3 })
const plank = new THREE.MeshStandardMaterial({ color: '#7d6a55', roughness: 1 })
const plankShape = new THREE.BoxGeometry(0.34, 0.055, 0.025)

export const createHill: CreateHill = async (canvas, game) => {
  const stage = new Stage(canvas, { background: null, ambient: 0.5, exposure: 1.06, fov: 26, sun: { color: '#ffd9a0', intensity: 3.1, position: [-7, 12, 8], area: 5.4, mapSize: 2048 } })
  // Мелкие детали домов дают зубчатую тень при большом сдвиге по нормали.
  stage.sun.shadow.normalBias = 0.012
  stage.sun.shadow.bias = -0.0009
  stage.sun.shadow.radius = 3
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
  readonly sky: Sky
  readonly marks: Marks
  readonly timeline: Timeline<GameEvent>
  readonly dooms: Dooms
  readonly finale: Finale
  readonly life: Life
  readonly signs: Signs
  readonly aimer: Aimer
  /** Всё, что качается вместе с холмом: землетрясение двигает эту группу. */
  readonly root = new THREE.Group()
  /** Всё, что летает перед холмом: частицы, погода, вода, туман. */
  readonly front = new THREE.Group()
  /** Огонь без теней стоит на сцене всегда: новый источник света заставил бы пересобрать материалы. */
  readonly lamp = new THREE.PointLight('#ff8a3c', 0, 14, 1.5)
  layout = new Layout(6, 4)
  state: GameState | null = null
  floors = new Map<Era, Floor>()
  readonly pieces = new Map<number, Piece>()
  /** Сколько слоёв лежит под верхним этажом. Меняется плавно, когда начинается эпоха. */
  depth = 0
  open = 0
  readonly deco = new Map<number, THREE.Object3D>()
  private readonly mounds = new Map<number, THREE.Object3D>()
  private readonly props = new THREE.Group()
  private wantOpen = 0
  /** Забег закончен, и показ доигран. */
  private ended = false
  private view: View = 'rest'
  private now: Pose | null = null
  private goal: Pose | null = null
  private skyline = SKYLINE.rest
  private skyGoal = SKYLINE.rest
  private zoom = 1
  private yaw = 0
  private sway = 0
  /** Насколько быстро едет камера: в катастрофу медленнее. */
  private haste = 6
  /** Анимации одного показа. Новый показ или пропуск отменяет старые. */
  private run = 0
  /** Запасные предметы катастроф: держат готовые шейдеры. */
  readonly spare: THREE.Object3D

  constructor(stage: Stage, models: Models, game: Game) {
    this.stage = stage
    this.models = models
    this.game = game
    this.world = new World(stage)
    this.world.adopt(models)
    this.fx = new Fx(stage, this.front)
    this.sky = new Sky(this.front, () => this.stage.canvas.height * 1.75)
    this.marks = new Marks(stage)
    this.timeline = new Timeline(stage)
    stage.scene.add(this.root, this.front)
    this.root.add(this.props, this.lamp)
    this.finale = new Finale(this)
    this.aimer = new Aimer(this)
    this.life = new Life(this)
    this.dooms = new Dooms(this)
    this.signs = new Signs(this)
    onSettings((s) => { stage.speed = s.speed; this.fx.calm = s.calm; this.life.set(!!this.state && !s.calm); this.signs.live(!s.calm); this.tint(0.4) })
    stage.onResize(() => this.aimCamera(true))
    listen(this)
    this.spare = warm(this)
  }

  // ───────────────────────────── Договор ─────────────────────────────

  reset(state: GameState | null) {
    this.run++
    this.timeline.stop()
    this.fx.clear()
    this.marks.clear()
    this.dooms.stop()
    this.finale.stop()
    this.state = state
    this.sway = 0
    // Главный экран закрывает холм целиком: рисовать под ним нечего.
    this.life.set(!!state && !settings.calm)
    this.build(state)
    this.signs.finish()
    this.tint(0)
    this.aimCamera(true)
    this.stage.refresh()
    this.stage.invalidate()
  }

  async play(before: GameState, applied: Applied, onEvent: (event: GameEvent, skipped: boolean) => void) {
    const run = ++this.run
    this.aimer.clear()
    this.state = applied.state
    const strike = strikeOf(before, applied)
    await this.timeline.play(applied.events, applied.duration, (e, skipped) => {
      if (!skipped) {
        if (e.type === 'doomStruck' && strike) this.dooms.begin(strike)
        if (!this.dooms.on(e)) this.act(e, applied.state)
      }
      onEvent(e, skipped)
    })
    // Последним движениям даём закончиться, если показ не пропустили.
    if (run !== this.run) return
    await Promise.race([Promise.all(this.moves), new Promise((ok) => setTimeout(ok, 1700 / this.stage.speed))])
    if (run !== this.run) return
    this.run++
    this.settle(applied.state)
  }

  skip() { this.run++; this.moves.length = 0; this.fx.clear(); this.timeline.skip(); if (this.state) { this.dooms.stop(); this.settle(this.state) } }

  update(game: Game) {
    // Пока идёт показ, холм раскрывает финал, а не готовое состояние.
    const ended = !game.playing && (game.state?.phase === 'won' || game.state?.phase === 'lost')
    // Игрок сдался: журнала нет, холм узнаёт об этом отсюда.
    if (ended && this.state?.phase !== game.state!.phase) this.settle(game.state!)
    if (ended !== this.ended) { this.ended = ended; this.aimCamera() }
    this.wantOpen = game.layersOpen || ended || this.finale.active ? 1 : 0
    if (this.wantOpen !== this.open) this.slide()
    this.aimer.show(game)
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
    this.aimer.clear()
    const width = state?.width ?? 6, height = state?.height ?? 4, count = state ? shown(state) : 3
    // Отмена хода и загрузка на том же холме не перестраивают землю: предметы расставит settle.
    if (!state || width !== this.layout.w || height !== this.layout.h || this.floors.size !== count) {
      this.signs.clear()
      for (const f of this.floors.values()) f.dispose()
      this.floors.clear()
      this.pieces.clear()
      this.clearProps()
      this.layout = new Layout(width, height)
      for (let e = 1; e <= count; e++) this.addFloor(e as Era)
    }
    this.depth = count - 1
    if (state) this.settle(state)
    this.arrange()
  }

  addFloor(era: Era): Floor {
    const f = new Floor(era, this.layout, this.models)
    this.floors.set(era, f)
    this.root.add(f.group)
    for (const x of this.floors.values()) x.crown(x.era === this.top.era)
    return f
  }
  get top(): Floor { return this.floors.get(Math.max(...this.floors.keys()) as Era)! }

  /** Приводит холм точно к состоянию: после показа, пропуска, отмены. */
  settle(state: GameState) {
    this.state = state
    this.moves.length = 0
    this.dooms.stop()
    this.finale.stop()
    while (this.floors.size < shown(state)) this.addFloor((this.floors.size + 1) as Era)
    for (const f of this.floors.values()) { f.grow(1); for (let p = 0; p < this.layout.count; p++) f.lay(p, 0) }
    this.depth = shown(state) - 1
    this.root.position.set(0, 0, 0)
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
    for (const [uid, piece] of this.pieces) if (!seen.has(uid)) { strip(piece.model); piece.group.removeFromParent(); this.pieces.delete(uid) }
    state.plots.forEach((_, p) => this.seat(p))
    this.furnish(state)
    this.arrange()
    this.view = 'play'
    this.haste = 6
    this.aimCamera()
    this.tint(0.9)
    this.life.refresh()
    this.signs.show(state)
    if (state.phase === 'won' || state.phase === 'lost') this.finale.rest(state)
    else this.sway = 0
    this.stage.invalidate()
  }

  /** Создаёт или переделывает предмет. Тот же номер остаётся тем же предметом и встаёт в исходную позу. */
  put(uid: number, id: BuildingId, plot: number, ruin: boolean, star: boolean): Piece {
    let piece = this.pieces.get(uid)
    if (!piece || piece.id !== id) {
      piece?.group.removeFromParent()
      const group = new THREE.Group()
      piece = { uid, id, era: DEF.get(id)!.era, plot, ruin, group, model: this.shape(id, ruin), star: null, extras: new Map(), cursed: false }
      group.add(piece.model)
      this.pieces.set(uid, piece)
    }
    if (piece.ruin !== ruin) this.turn(piece, ruin)
    strip(piece.model)
    piece.cursed = false
    this.extra(piece, 'boards', false)
    piece.model.position.set(0, 0, 0)
    piece.model.rotation.set(0, 0, 0)
    piece.model.scale.setScalar(1)
    piece.model.visible = true
    piece.plot = plot
    piece.group.visible = true
    piece.group.rotation.set(0, 0, 0)
    this.setStar(piece, star)
    return piece
  }

  shape(id: BuildingId, ruin: boolean): THREE.Object3D {
    const name = ruin ? `${id}_ruin` : id
    if (this.models.has(name)) {
      const m = this.models.make(name)
      // Крылья мельницы это отдельная модель: их крутит медленная жизнь.
      if (!ruin && this.models.has(`${id}_sails`)) { const sails = this.models.make(`${id}_sails`); sails.position.set(0, 0.78, 0.2); m.add(sails) }
      return m
    }
    // Модели ещё нет: брусок цвета материала.
    const h = ruin ? 0.18 : 0.35 + (id.length % 5) * 0.12, m = new THREE.Mesh(new THREE.BoxGeometry(0.62, h, 0.56).translate(0, h / 2, 0), new THREE.MeshStandardMaterial({ color: TONE[DEF.get(id)!.material], roughness: 0.9 }))
    m.castShadow = m.receiveShadow = true
    const g = new THREE.Group()
    g.add(m)
    return g
  }

  /** Здание превращается в руину и обратно. */
  turn(piece: Piece, ruin: boolean) {
    strip(piece.model)
    piece.model.removeFromParent()
    piece.ruin = ruin
    piece.model = this.shape(piece.id, ruin)
    piece.group.add(piece.model)
    for (const k of [...piece.extras.keys()]) this.extra(piece, k, false)
    if (piece.star) { piece.star.removeFromParent(); piece.star = null }
  }

  /** Звезда висит у крыши перед фасадом, а не над шпилями: так видно, чья она. */
  setStar(piece: Piece, on: boolean) {
    if (on === !!piece.star) return
    gild(piece.model, on)
    if (!on) { piece.star!.removeFromParent(); piece.star = null; return }
    const s = new THREE.Mesh(starShape, starMaterial), h = this.height(piece)
    s.scale.setScalar(piece.ruin ? 0.62 : 0.86)
    s.position.set(piece.ruin ? 0.28 : 0.3, Math.min(h + 0.1, 0.4 + h * 0.36), piece.ruin ? 0.26 : 0.3)
    piece.star = s
    piece.group.add(s)
  }
  height(piece: Piece): number {
    const known = piece.model.userData.height as number | undefined
    if (known) return known
    const box = new THREE.Box3()
    piece.model.updateWorldMatrix(true, true)
    piece.model.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.boundingBox ?? o.geometry.computeBoundingBox(); box.union((o.geometry as THREE.BufferGeometry).boundingBox!) } })
    return (piece.model.userData.height = Math.max(0.2, box.max.y))
  }

  extra(piece: Piece, name: string, on: boolean) {
    const old = piece.extras.get(name)
    if (on === !!old) return
    if (!on) { old!.removeFromParent(); piece.extras.delete(name); return }
    const m = name === 'boards' ? this.boards() : this.models.has(name) ? this.models.make(name) : new THREE.Group()
    piece.extras.set(name, m)
    piece.group.add(m)
  }
  private boards(): THREE.Object3D {
    const g = new THREE.Group()
    for (const [y, r] of [[0.1, 0.32], [0.16, -0.3], [0.13, 0.04]] as const) { const m = new THREE.Mesh(plankShape, plank); m.position.set(0, y, 0.4 + Math.abs(r) * 0.03); m.rotation.z = r; m.castShadow = true; g.add(m) }
    return g
  }
  /** Проклятый дом: серый, окна погасли, дверь заколочена. k от 0 до 1 для показа. */
  curse(piece: Piece, k = 1) {
    const c = coat(piece.model)
    for (const m of c.body) { (m.userData.grey as THREE.IUniform).value = 0.9 * k; m.color.setScalar(1 - 0.38 * k) }
    for (const m of c.lamps) m.color.setRGB(1 - 0.9 * k, 1 - 0.89 * k, 1 - 0.88 * k)
    if (k >= 1 && !piece.cursed) { piece.cursed = true; this.extra(piece, 'boards', true) }
  }

  /** Место руины по состоянию: в прошлых слоях открыто, в этой эпохе внутри насыпи под зданием. */
  seatOf(plot: number, uid: number): Seat {
    const s = this.state!.plots[plot]!, x = this.layout.x(plot), z = this.layout.z(plot), top = this.top, live = this.state!.phase === 'build'
    if (s.building?.uid === uid) return { floor: top, x, y: this.lift(plot), z, scale: 1, turn: 0, visible: true }
    const era = this.pieces.get(uid)!.era, same = s.ruins.filter((r) => DEF.get(r.id)!.era === era), i = same.findIndex((r) => r.uid === uid), floor = this.floors.get(era) ?? top, inside = live && era === top.era
    if (inside) return { floor, x, y: i * LIFT, z, scale: 0.5, turn: 0, visible: !s.building }
    const p = spot(i, same.length)
    return { floor, x: x + p.x, y: 0, z: z + p.z, scale: p.scale, turn: ((uid * 37) % 5) * 0.12 - 0.24, visible: true }
  }
  seat(plot: number) {
    const s = this.state?.plots[plot]
    if (!s) return
    for (const uid of [...s.ruins.map((r) => r.uid), ...(s.building ? [s.building.uid] : [])]) {
      const p = this.pieces.get(uid)!, to = this.seatOf(plot, uid)
      to.floor.things.add(p.group)
      p.group.position.set(to.x, to.y, to.z)
      p.group.scale.setScalar(to.scale)
      p.group.rotation.set(0, to.turn, 0)
      p.group.visible = to.visible
    }
  }
  /** Плавно ведёт предметы участка на их места: руины теснятся, когда приходит новая. hop это высота прыжка. */
  glide(plot: number, seconds = 0.5, hop: (uid: number) => number = () => 0, delay = 0) {
    const s = this.state?.plots[plot]
    if (!s) return
    for (const uid of s.ruins.map((r) => r.uid)) {
      const p = this.pieces.get(uid)
      // Руина, которая ещё плывёт или съезжает сюда, придёт по своему событию.
      if (!p || p.plot !== plot) continue
      const to = this.seatOf(plot, uid), a = p.group.position.clone(), scale = p.group.scale.x, turn = p.group.rotation.y, up = hop(uid), parent = p.group.parent
      if (parent && parent !== to.floor.things) { a.y += (parent.parent?.position.y ?? 0) - to.floor.group.position.y; to.floor.things.add(p.group) }
      p.group.visible = true
      void this.tween(seconds, (k) => {
        p.group.position.set(a.x + (to.x - a.x) * k, a.y + (to.y - a.y) * k + Math.sin(k * Math.PI) * up, a.z + (to.z - a.z) * k)
        p.group.scale.setScalar(scale + (to.scale - scale) * k)
        p.group.rotation.set(up ? Math.sin(k * Math.PI) * 0.5 : 0, turn + (to.turn - turn) * k, up ? -Math.sin(k * Math.PI * 2) * 0.5 : 0)
      }, ease.inOut, delay)
    }
  }
  /** Высота насыпи под зданием. */
  lift(plot: number): number { return this.steps(plot) * LIFT }
  private steps(plot: number) { const s = this.state?.plots[plot]; return s?.building ? s.ruins.filter((r) => DEF.get(r.id)!.era === this.top.era).length : 0 }

  /** Рельеф, стены, шахты, зола, насыпи, мелочь на пустых участках и следы прошлой катастрофы. */
  furnish(state: GameState) {
    this.props.clear()
    this.deco.clear()
    this.mounds.clear()
    this.top.group.add(this.props)
    state.plots.forEach((plot, p) => {
      const x = this.layout.x(p), z = this.layout.z(p)
      if (plot.terrain) this.prop(plot.terrain, x, z)
      if (plot.shaft) this.prop('shaft', x, z)
      if (plot.ash) this.prop('ash', x, z)
      this.heap(p)
      // Мелочь стоит в дальнем углу редкого пустого участка: место должно читаться пустым.
      if (state.phase === 'build' && !plot.building && !plot.terrain && !plot.ash && (p * 7 + state.epoch * 2) % 4 === 0) {
        const kind = ['ac', 'ac', 'ac', 'ab', 'abc'][state.epoch - 1]!, d = this.prop(`deco${state.epoch}${kind[(p + state.epoch) % kind.length]}`, x - 0.31, z - 0.29, ((p * 5) % 7) * 0.4)
        if (d) { d.scale.setScalar(0.52); this.deco.set(p, d) }
      }
    })
    for (const side of state.walls) this.wall(side)
    this.trim()
    for (const r of state.raids) if (state.phase === 'build' && r.generation >= state.generation) for (const side of r.sides) {
      const line = this.layout.along(side), mid = line[Math.floor(line.length / 2)]!, o = this.outside(side)
      this.prop('raidFlag', this.layout.x(mid) + o.x * 0.66, this.layout.z(mid) + o.z * 0.6)
    }
    // Нашествие ушло, флаги остались до новой эпохи.
    if ((state.phase === 'omen' || state.phase === 'shop') && state.history.at(-1)?.doom === 'invasion') for (const b of bannerSpots(this.layout)) this.prop('raidFlag', b.x, b.z, b.turn)?.scale.setScalar(BANNER)
  }
  prop(name: string, x: number, z: number, turn = 0) { if (!this.models.has(name)) return null; const m = this.models.make(name); m.position.set(x, 0, z); m.rotation.y = turn; this.props.add(m); return m }
  /** Насыпь над свежими руинами. */
  heap(plot: number): THREE.Object3D | null {
    this.mounds.get(plot)?.removeFromParent()
    this.mounds.delete(plot)
    const n = this.steps(plot)
    if (!n) return null
    const m = mound(this.top.era, n)
    m.position.set(this.layout.x(plot), 0, this.layout.z(plot))
    this.props.add(m)
    this.mounds.set(plot, m)
    return m
  }
  /** Насыпь оседает: дом над ней стал руиной. */
  flatten(plot: number) { const m = this.mounds.get(plot); if (m) { this.mounds.delete(plot); void this.tween(0.4, (k) => { m.scale.y = Math.max(0.01, 1 - k) }).then(() => { m.removeFromParent() }) } }
  clearProps() { this.props.clear(); this.deco.clear(); this.mounds.clear() }

  /** Две стены сошлись в углу: лишняя башня убирается. */
  private trim() {
    const seen = new Set<string>()
    for (const o of [...this.props.children]) if (o.name === 'wallTower') { const key = `${o.position.x}:${o.position.z}`; if (seen.has(key)) o.removeFromParent(); else seen.add(key) }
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
    // Башни стоят по концам прясла: углы холма видно издалека.
    if (this.models.has('wallTower')) for (const end of [-1, 1]) {
      const t = this.models.make('wallTower'), w = this.layout.w / 2 - 0.05, h = this.layout.h / 2 - 0.05
      t.position.set(o.x ? o.x * w : end * w, 0, o.z ? o.z * h : end * h)
      this.props.add(t)
      out.push(t)
    }
    return out
  }

  // ───────────────────────────── Настроение ─────────────────────────────

  /** Небо и свет по состоянию. Последние два поколения уже подсказывают катастрофу, после неё остаётся её след. */
  moodOf(state: GameState | null): Mood {
    if (!state) return day
    if (state.phase === 'won') return TRIUMPH
    if (state.phase === 'lost') return DAWN
    if (state.phase !== 'build') { const m = mixMood(day, DOOM_MOOD[state.history.at(-1)!.doom], 0.42); m.cover = DOOM_MOOD[state.history.at(-1)!.doom].cover * 0.8; return m }
    const near = this.nearness(state)
    if (!near) return day
    const m = mixMood(day, DOOM_MOOD[state.doom.id], near)
    m.cover = 0
    return m
  }
  /** 0: катастрофа далеко, иначе доля её настроения. */
  nearness(state: GameState): number {
    if (state.phase !== 'build') return 0
    const left = (this.game.state === state ? this.game.core.rule(state, 'generations') : HILLS.find((h) => h.id === state.config.hill)!.generations) - state.generation
    return left > 1 ? 0 : left === 1 ? 0.26 : 0.48
  }
  tint(seconds: number) {
    const s = this.state
    this.world.to(this.moodOf(s), seconds)
    this.world.pour(s && s.doom.id === 'eruption' ? this.nearness(s) * 0.5 : 0)
    const near = s ? this.nearness(s) : 0
    this.world.swell(s?.doom.id === 'flood' ? near * 2 : 0)
    this.life.warn(near && s ? s.doom.id : null, near)
    const [kind, much] = (s && near && !settings.calm && OMEN[s.doom.id]) || [null, 0]
    this.sky.only(kind ? { [kind]: much * (near > 0.4 ? 1 : 0.5) } : {}, Math.max(0.3, seconds))
  }

  // ───────────────────────────── Этажи и камера ─────────────────────────────

  /** Высоты этажей по числу слоёв и раздвижению. Этажи расходятся один за другим, начиная с верхнего. */
  arrange() {
    const top = this.top.era
    let y = 0
    for (let era = top; era >= 1; era--) {
      const f = this.floors.get(era as Era)!, steps = top - era - (top - 1 - this.depth), k = this.part(top - era)
      if (era < top) y -= LAYER + this.layout.gap * k
      f.group.position.y = this.open ? y + (this.depth - (top - 1)) * -LAYER : this.layout.y(steps, 0)
      f.squeeze(this.part(top - era + 1))
      f.wood(era === top ? 1 : k)
    }
    this.world.land.position.y = this.floors.get(1)!.group.position.y - LAYER - ROCK + 0.12
    const sun = this.stage.sun, middle = this.floors.get(1)!.group.position.y * 0.5 * this.open, wide = 5.4 + this.open * 3
    sun.target.position.y = middle
    sun.position.set(-7, 12 + middle, 8)
    if (Math.abs(sun.shadow.camera.right - wide) > 0.01) { const c = sun.shadow.camera; c.left = c.bottom = -wide; c.right = c.top = wide; c.updateProjectionMatrix() }
    sun.shadow.intensity = 1 - this.open * 0.45
    this.horizon()
  }
  /** Линия горизонта зависит и от камеры, и от высоты долины: пересчитывается, когда двигается любая из них. Вулкан и горы ближе, когда небо шире: в катастрофу они играют главную роль. */
  private horizon() {
    if (this.now) this.world.horizon(this.stage.camera, this.now, this.skyline, 1 + THREE.MathUtils.clamp((this.skyline - SKYLINE.play) / (SKYLINE.doom - SKYLINE.play), 0, 1) * 0.45)
  }
  /** Доля раздвижения промежутка над этажом номер i сверху. */
  private part(i: number): number {
    const n = Math.max(1, this.floors.size - 1), late = 0.35, t = (this.open * (1 + late) - (late * Math.max(0, i - 1)) / n)
    return ease.inOut(THREE.MathUtils.clamp(t, 0, 1))
  }

  /** Ставит вид: игра, катастрофа с широким небом, отдых. */
  look(view: View, haste = 6) { this.view = view; this.haste = haste; this.aimCamera() }

  aimCamera(now = false) {
    const h = this.layout, open = this.wantOpen === 1, low = h.y(this.depth, this.wantOpen), view: View = open ? (this.ended ? 'end' : this.finale.active ? 'final' : 'open') : !this.state ? 'rest' : this.view === 'rest' ? 'play' : this.view, v = VIEWS[view], side = view === 'end' ? margin(1) + 1.1 : 0.12
    const box = new THREE.Box3(new THREE.Vector3(-h.w / 2 - side, open ? low - (view === 'end' ? LAYER + 0.5 : 0.35) : Math.max(low, view === 'doom' ? -0.75 : -1.5) - 0.3, -h.h / 2), new THREE.Vector3(h.w / 2 + side, view === 'open' ? 1.05 : view === 'end' ? 1.25 : open ? 0.7 : 0.95, h.h / 2 + 0.1))
    this.goal = frame(this.stage.camera, box, v.region, v.pitch, this.yaw + this.sway)
    this.goal.distance /= this.zoom
    this.skyGoal = SKYLINE[view]
    if (now || !this.now) { this.now = this.goal; this.skyline = this.skyGoal; this.applyCamera(); return }
    this.fly()
  }
  /** Поворот вокруг холма: средняя кнопка мыши и медленный облёт в конце забега. */
  spin(yaw: number) { this.yaw = THREE.MathUtils.clamp(yaw, -0.6, 0.6); this.aimCamera() }
  get turned() { return this.yaw }
  drift(sway: number) { this.sway = sway; this.aimCamera() }
  zoomBy(k: number) { this.zoom = THREE.MathUtils.clamp(this.zoom * k, 0.75, 1.9); this.aimCamera() }

  private flying = false
  private fly() {
    if (this.flying) return
    this.flying = true
    this.stage.animate((dt) => {
      const k = settings.calm ? 1 : 1 - Math.exp((-dt / this.stage.speed) * this.haste), g = this.goal!
      this.now = mixPose(this.now!, g, k)
      this.skyline += (this.skyGoal - this.skyline) * k
      const done = Math.abs(this.now.distance - g.distance) < 0.01 && this.now.target.distanceTo(g.target) < 0.004 && Math.abs(this.now.yaw - g.yaw) < 0.001 && Math.abs(this.now.pitch - g.pitch) < 0.001 && Math.abs(this.skyline - this.skyGoal) < 0.002
      if (done) { this.now = g; this.skyline = this.skyGoal }
      this.applyCamera()
      if (done) this.flying = false
      return !done
    })
  }
  private applyCamera() {
    pose(this.stage.camera, this.now!)
    this.horizon()
    this.marks.sync()
    this.stage.invalidate()
  }

  /** Слои раздвигаются или складываются. */
  private sliding = false
  private slide() {
    this.aimCamera()
    if (this.sliding) return
    this.sliding = true
    this.stage.animate((dt) => {
      const step = (dt / (settings.calm ? 0.05 : 1.05)) * Math.sign(this.wantOpen - this.open)
      this.open = THREE.MathUtils.clamp(this.open + step, 0, 1)
      this.arrange()
      this.marks.sync()
      const done = this.open === this.wantOpen
      if (done) { this.sliding = false; this.aimer.show(this.game) }
      return !done
    })
  }
  /** Слои стоят на месте: можно ставить подписи. */
  get still() { return this.open === this.wantOpen }
  get opening() { return this.wantOpen === 1 }

  // ───────────────────────────── Движения показа ─────────────────────────────

  readonly moves: Promise<void>[] = []
  /** Движение внутри показа. Пропуск и новый показ обрывают его, и продолжение после await уже не наступит. */
  tween(seconds: number, step: (k: number) => void, curve = ease.out, delay = 0): Promise<void> {
    const run = this.run
    const p = new Promise<void>((done) => {
      let t = -delay
      this.stage.animate((dt) => {
        if (run !== this.run) return false
        t += dt
        if (t < 0) return true
        const k = seconds <= 0 ? 1 : Math.min(1, t / seconds)
        step(curve(k))
        if (k >= 1) { done(); return false }
        return true
      })
    })
    this.moves.push(p)
    return p
  }
  /** Сделать что-то через delay секунд показа. */
  later(delay: number, act: () => void) { void this.tween(0, () => {}, ease.linear, delay).then(act) }

  find(plot: number): Piece | undefined { for (const p of this.pieces.values()) if (p.plot === plot && !p.ruin) return p }
  at(plot: number, up = 0): THREE.Vector3 { return new THREE.Vector3(this.layout.x(plot), this.top.group.position.y + this.lift(plot) + up, this.layout.z(plot)) }
  headOf(plot: number): THREE.Vector3 { const p = this.find(plot); return this.at(plot, p ? Math.min(this.height(p), 0.85) + 0.12 : 0.4) }
  anchor(ref: Ref): THREE.Vector3 | null {
    if (ref.at === 'ruin') { const r = this.state?.plots[ref.plot]?.ruins[ref.layer], p = r && this.pieces.get(r.uid); return p ? p.group.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.12, 0)) : null }
    if ('plot' in ref) return new THREE.Vector3(this.layout.x(ref.plot), this.top.group.position.y + 0.42 + this.lift(ref.plot), this.layout.z(ref.plot))
    if (ref.at === 'wall') { const o = this.outside(ref.side), line = this.layout.along(ref.side), mid = line[Math.floor(line.length / 2)]!; return new THREE.Vector3(this.layout.x(mid) + o.x * 0.46, this.top.group.position.y + 0.3, this.layout.z(mid) + o.z * 0.46) }
    return null
  }

  // ───────────────────────────── Журнал ─────────────────────────────

  /** Одно событие журнала. Катастрофы живут в dooms.ts, финал в finale.ts. */
  act(e: GameEvent, after: GameState) {
    switch (e.type) {
      case 'built': this.drop(e.plot, e.building.uid, e.building.id, e.building.star); break
      case 'upgraded': { const p = this.find(e.plot); if (p) { this.setStar(p, true); this.pulse(p, 0.22); this.fx.burst({ at: this.headOf(e.plot), color: COLOR.gold, count: 34, glow: true, up: 1.8, speed: 0.9, size: 0.11 }) } break }
      case 'moved': this.jump(e.from, e.to); break
      case 'fortified': { const p = this.find(e.plot); if (p) { this.extra(p, 'scaffold', true); this.raise(p, 'scaffold') } break }
      case 'capsuled': { const p = this.find(e.plot); if (p) { this.extra(p, 'capsule', true); this.raise(p, 'capsule'); this.fx.burst({ at: this.at(e.plot, 0.3), color: '#bfe8ff', count: 24, glow: true, up: 1.4 }) } break }
      case 'stationed': for (const plot of e.plots) { const p = this.find(plot); if (p) { this.extra(p, 'station', true); this.raise(p, 'station') } } break
      case 'walled': this.wall(e.side).forEach((m, i) => { m.scale.y = 0.01; void this.tween(0.35, (k) => { m.scale.y = Math.max(0.01, k) }, ease.back, i * 0.05); this.fx.burst({ at: m.position.clone(), color: '#cdbb9a', count: 6 }) }); break
      case 'shafted': { const m = this.prop('shaft', this.layout.x(e.plot), this.layout.z(e.plot)); if (m) void this.tween(0.4, (k) => { m.scale.y = Math.max(0.01, k) }, ease.back); this.fx.burst({ at: this.at(e.plot), color: COLOR.ruin, count: 40, glow: true, up: 2.4, spread: 0.2 }); break }
      case 'dug': this.dig(e.plot, e.ruin.uid); break
      case 'buried': this.crumble(e.plot, e.ruin.uid, e.ruin.star, e.reason === 'overbuilt'); break
      case 'buildingLost': this.lose(e.uid); break
      case 'ruinLost': this.lose(e.uid); break
      case 'grew': { const p = this.find(e.plot); if (p) this.pulse(p, 0.06); this.marks.count(`рост${e.plot}`, this.headOf(e.plot), e.n, 'grow', 0.9); break }
      case 'starred': { const at = this.anchor(e.target); if (at) this.fx.burst({ at, color: COLOR.gold, count: 26, glow: true, up: 1.6, size: 0.1 }); const p = e.target.at === 'building' ? this.find(e.target.plot) : e.target.at === 'ruin' ? this.pieces.get(after.plots[e.target.plot]?.ruins[e.target.layer]?.uid ?? -1) : undefined; if (p) this.setStar(p, true); break }
      case 'gloryGained': { const at = this.anchor(e.from); if (at) this.marks.count(`слава${JSON.stringify(e.from)}`, at.setY(at.y + 0.5), e.n, 'glory', 1.3); break }
      case 'coinsChanged': { const at = e.from && this.anchor(e.from); if (at && e.n) { this.marks.add(at.setY(at.y + 0.4), `${e.n > 0 ? '+' : ''}${e.n}`, 'coin', 1.1); this.fx.burst({ at, color: COLOR.gold, count: 8, glow: true, size: 0.08, up: 1.2 }) } break }
      case 'legendFormed': this.legend(e.plot, LEGENDS.find((l) => l.id === e.id)?.name ?? ''); break
      case 'raided': this.raid(e.sides, e.robbed); break
      case 'scored': this.score(e.plot, e.time, e.n, e.breakdown.parts); break
      case 'epochStarted': this.rise(after); break
      case 'finaleScored': this.finale.score(e.plot, e.layer, e.n); break
      case 'runEnded': this.finale.end(e.won); break
      default: break
    }
  }

  /** Здание прыгает на месте: сработало. */
  pulse(p: Piece, amount: number) { void this.tween(0.3, (k) => { const b = Math.sin(k * Math.PI) * amount; p.model.scale.set(1 - b * 0.4, 1 + b, 1 - b * 0.4) }, ease.linear) }
  /** Украшение вырастает из земли. */
  private raise(p: Piece, name: string) { const m = p.extras.get(name); if (m) void this.tween(0.4, (k) => { m.scale.set(0.7 + 0.3 * k, Math.max(0.01, k), 0.7 + 0.3 * k) }, ease.back); this.pulse(p, 0.08) }

  drop(plot: number, uid: number, id: BuildingId, star: boolean) {
    const p = this.put(uid, id, plot, false, star), y = this.lift(plot)
    this.top.things.add(p.group)
    this.deco.get(plot) && (this.deco.get(plot)!.visible = false)
    const m = this.heap(plot)
    if (m) void this.tween(0.25, (k) => { m.scale.y = Math.max(0.01, k) })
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
    this.deco.get(to) && (this.deco.get(to)!.visible = false)
    void this.tween(0.45, (k) => { p.group.position.lerpVectors(a, b, k); p.group.position.y += Math.sin(k * Math.PI) * 0.9 }, ease.inOut).then(() => { this.fx.burst({ at: this.at(to, 0.02), color: '#d9c39c', count: 14, spread: 0.4, size: 0.18 }) })
  }

  /** Здание оседает в руину: вздрагивает, рушится, поднимает пыль. sink: его погребло новое здание, руина уходит в насыпь. */
  crumble(plot: number, uid: number, star: boolean, sink: boolean, dust = '#b7a183') {
    const p = this.pieces.get(uid)
    if (!p) return
    const tone = TONE[DEF.get(p.id)!.material], h = this.height(p)
    this.fx.burst({ at: this.at(plot, 0.12), color: dust, count: 22, spread: 0.42, speed: 0.8, up: 0.6, size: 0.3, life: 1.3 })
    this.fx.rubble({ at: this.at(plot, h * 0.45), floor: this.top.group.position.y, color: tone, count: 12, spread: 0.26, size: 0.045, up: 1.5 })
    void this.tween(0.3, (k) => { p.model.scale.set(1 + k * 0.1, 1 - k * 0.7, 1 + k * 0.1); p.model.rotation.z = Math.sin(k * 22) * 0.03 * (1 - k) + k * 0.04 }, ease.in).then(() => {
      this.turn(p, true)
      this.setStar(p, star)
      p.model.scale.set(1, 1, 1)
      if (sink) { const to = this.seatOf(plot, uid); p.group.scale.setScalar(to.scale); p.group.position.y = to.y; p.group.visible = to.visible } else this.glide(plot, 0.45)
      if (star) this.fx.burst({ at: this.at(plot, 0.25), color: COLOR.gold, count: 16, glow: true, up: 1.3, size: 0.1 })
      return this.tween(0.24, (k) => { p.model.scale.y = 0.45 + k * 0.55 }, ease.back)
    })
    if (!sink) this.flatten(plot)
  }
  lose(uid: number) {
    const p = this.pieces.get(uid)
    if (!p) return
    this.fx.burst({ at: p.group.getWorldPosition(new THREE.Vector3()), color: '#8d8073', count: 22, size: 0.24, up: 0.9 })
    const s = p.group.scale.x
    void this.tween(0.4, (k) => { p.group.scale.setScalar(Math.max(0.01, s * (1 - k))); p.group.rotation.y = k * 0.8 }, ease.in).then(() => { p.group.visible = false })
  }
  dig(plot: number, uid: number) {
    const p = this.pieces.get(uid), at = this.at(plot, 0.05)
    this.fx.burst({ at, color: '#8a6a4a', count: 26, spread: 0.3, up: 1.4, gravity: 4, size: 0.14, grow: 0 })
    this.fx.rubble({ at, color: '#7a5c40', count: 14, up: 2.2, size: 0.04, floor: this.top.group.position.y })
    if (!p) return
    const y = p.group.position.y, up = this.top.group.position.y - (p.group.parent?.parent?.position.y ?? 0)
    void this.tween(0.6, (k) => { p.group.position.y = y + (up + 0.7) * k; p.group.rotation.y = k * 3; p.group.scale.setScalar(0.8) }).then(() => { p.group.visible = false; this.fx.burst({ at: at.clone().setY(at.y + 0.7), color: COLOR.gold, count: 30, glow: true, up: 1.2 }) })
  }

  legend(plot: number, name: string) {
    const beam = shaft(-this.floors.get(1)!.group.position.y + this.top.group.position.y + 0.6, COLOR.legend, 0.5)
    beam.position.copy(this.at(plot, 0.6))
    this.root.add(beam)
    this.marks.add(this.headOf(plot).setY(this.headOf(plot).y + 0.25), name, 'legend', 1.9, 0.35)
    this.fx.burst({ at: this.at(plot, 0.1), color: COLOR.legend, count: 50, glow: true, up: 2.6, spread: 0.45, size: 0.12, life: 1.3 })
    this.sweep(beam, 1.1, (k) => { (beam.material as THREE.MeshBasicMaterial).opacity = 0.5 * (1 - k); beam.scale.set(1 + k * 0.15, 1, 1 + k * 0.15) })
  }
  /** Временный предмет: движется seconds секунд и исчезает. Пропуск убирает его сразу. */
  sweep(o: THREE.Object3D, seconds: number, step: (k: number) => void, curve = ease.out, delay = 0) {
    const run = this.run
    let t = -delay
    o.visible = delay <= 0
    this.stage.animate((dt) => {
      t += dt
      if (run !== this.run || t >= seconds) { dispose(o); return false }
      if (t < 0) return true
      o.visible = true
      step(curve(t / seconds))
      return true
    })
  }

  raid(sides: readonly Side[], robbed: readonly number[]) {
    for (const side of sides) {
      const o = this.outside(side), line = this.layout.along(side)
      for (const p of line) this.fx.burst({ at: this.at(p, 0.1).add(new THREE.Vector3(o.x * 0.7, 0, o.z * 0.7)), color: '#4a3a34', count: 8, size: 0.26, speed: 1.1 })
      line.forEach((p, i) => {
        if (i % 2 || !this.models.has('raidFlag')) return
        const f = this.models.make('raidFlag'), to = new THREE.Vector3(this.layout.x(p) + o.x * 0.62, 0, this.layout.z(p) + o.z * 0.56)
        f.userData.keep = true
        this.top.group.add(f)
        this.sweep(f, 1.3, (k) => { const out = 1.6 * (1 - Math.sin(Math.min(1, k * 1.25) * Math.PI * 0.8) ** 0.5); f.position.set(to.x + o.x * out, Math.abs(Math.sin(k * 24)) * 0.06, to.z + o.z * out); f.rotation.z = Math.sin(k * 20) * 0.12 }, ease.linear, i * 0.04)
      })
    }
    for (const plot of robbed) { const p = this.find(plot); if (p) void this.tween(0.5, (k) => { p.model.rotation.z = Math.sin(k * 26) * 0.07 * (1 - k) }, ease.linear, 0.4); this.later(0.4, () => { this.marks.add(this.headOf(plot), 'ограблено', 'minus', 1.3); this.fx.burst({ at: this.at(plot, 0.4), color: COLOR.gold, count: 10, glow: true, size: 0.07, up: 1.6, gravity: 3 }) }) }
    this.shake(0.4, 0.02)
  }

  score(plot: number, time: number, n: number, parts: readonly Part[]) {
    const p = this.find(plot)
    if (!p) return
    this.pulse(p, 0.2)
    this.marks.count(`счёт${plot}`, this.headOf(plot).add(new THREE.Vector3(0, 0.1, 0)), n, 'glory', 1.05, 0.35)
    if (time > 1) return
    const lit = new Set<string>()
    for (const part of parts) if (part.from.at === 'ruin') {
      const key = `${part.from.plot}:${part.from.layer}`, from = this.anchor(part.from)
      if (!from || lit.has(key) || part.from.plot !== plot) continue
      lit.add(key)
      const r = ray(from, this.at(plot, 0.3), COLOR.ruin), bits = r.children.map((o) => (o as THREE.Mesh).material as THREE.MeshBasicMaterial), full = bits.map((m) => m.opacity)
      this.root.add(r)
      this.sweep(r, 0.45, (k) => bits.forEach((m, i) => { m.opacity = full[i]! * (1 - k) }), ease.in)
    }
  }

  /** Новая эпоха: из руин поднимается земля, сверху ложатся плитки, старый город уходит слоем вниз. */
  rise(after: GameState) {
    this.state = after
    if (this.floors.has(after.epoch)) return
    this.clearProps()
    this.world.to(day, 1.2)
    this.sky.only({}, 0.6)
    const old = this.top, f = this.addFloor(after.epoch), from = this.depth, W = this.layout.w
    // Проклятые дома переживают смену эпохи: их поднимает новая земля.
    const kept = after.plots.flatMap((s, p) => (s.building ? [{ p, piece: this.pieces.get(s.building.uid)! }] : []))
    for (const { p, piece } of kept) if (piece) { f.things.add(piece.group); piece.group.position.set(this.layout.x(p), -LAYER, this.layout.z(p)); void this.tween(0.7, (k) => { piece.group.position.y = -LAYER * (1 - k) }, ease.inOut, 0.1) }
    f.grow(0)
    void this.tween(0.8, (k) => f.grow(k), ease.inOut)
    for (let i = 0; i < this.layout.count; i++) {
      const wait = 0.35 + 0.055 * ((i % W) + Math.floor(i / W))
      f.lay(i, 60)
      void this.tween(0.42, (k) => f.lay(i, 3.4 * (1 - k)), ease.in, wait).then(() => {
        this.fx.burst({ at: this.at(i, 0.02), color: '#cbb492', count: 5, size: 0.26, spread: 0.45, up: 0.3 })
        return this.tween(0.18, (k) => f.lay(i, Math.sin(k * Math.PI) * 0.05), ease.linear)
      })
    }
    for (let i = 0; i < 9; i++) this.later(i * 0.07, () => this.fx.burst({ at: new THREE.Vector3((Math.random() - 0.5) * W, old.group.position.y + 0.1, (Math.random() - 0.5) * this.layout.h), color: '#a98f6d', count: 7, size: 0.4, spread: 0.6, up: 0.5, life: 1.1 }))
    void this.tween(1.35, (k) => { this.depth = from + (after.epoch - 1 - from) * k; this.arrange() }, ease.inOut)
    this.shake(1, 0.02)
    this.aimCamera()
  }

  /** Дрожь холма. Складывается из волн, а не из случайных скачков, и затухает до нуля. */
  shake(seconds: number, power: number) {
    if (settings.calm) return
    const a = Math.random() * 9
    void this.tween(seconds, (k) => { const t = k * seconds * 34 + a, p = power * (1 - k) ** 1.5; this.root.position.set(Math.sin(t * 1.7) * p, Math.sin(t * 2.3) * p, 0) }, ease.linear).then(() => this.root.position.set(0, 0, 0))
  }

  plotBox(plot: number, box: THREE.Box3) {
    const x = this.layout.x(plot), z = this.layout.z(plot), y = this.top.group.position.y
    box.expandByPoint(new THREE.Vector3(x - 0.45, y, z - 0.45)).expandByPoint(new THREE.Vector3(x + 0.45, y + 0.5, z + 0.45))
  }
}
