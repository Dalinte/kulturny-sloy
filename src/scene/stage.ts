import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { clock } from './matter.ts'

export interface StageOptions {
  background?: THREE.ColorRepresentation | null
  /** Сила мягкого отражённого света от окружения. */
  ambient?: number
  sun?: { color?: THREE.ColorRepresentation; intensity?: number; position?: [number, number, number]; area?: number; mapSize?: number }
  exposure?: number
  fov?: number
}

/**
 * Рендер, свет, размер окна и цикл кадров.
 * Кадр рисуется, только когда что-то меняется: вызови invalidate() после разовой правки
 * или держи движение через animate(). В покое процессор и видеокарта отдыхают.
 */
export class Stage {
  readonly canvas: HTMLCanvasElement
  readonly renderer: THREE.WebGLRenderer
  readonly scene = new THREE.Scene()
  readonly camera: THREE.PerspectiveCamera
  readonly sun: THREE.DirectionalLight
  /** Множитель времени для всех анимаций сцены. */
  speed = 1
  maxPixelRatio = 2
  private readonly tasks = new Set<(dt: number, time: number) => boolean | void>()
  private readonly resizeHooks = new Set<(w: number, h: number) => void>()
  private readonly slow = new Set<(dt: number, time: number) => boolean | void>()
  private slowDebt = 0
  private dirty = true
  private last = 0
  /** Доля полного размера кадра и сглаженная длина кадра в движении. */
  private sharp = 1
  private load = 0
  private rest = 2
  time = 0
  /** Своя отрисовка кадра вместо обычной: землетрясение рисует холм двумя половинами. */
  draw: ((r: THREE.WebGLRenderer) => void) | null = null

  constructor(canvas: HTMLCanvasElement, o: StageOptions = {}) {
    this.canvas = canvas
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: o.background === null, powerPreference: 'high-performance' })
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.NeutralToneMapping
    this.renderer.toneMappingExposure = o.exposure ?? 1
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.shadowMap.autoUpdate = false
    if (o.background !== null) this.scene.background = new THREE.Color(o.background ?? '#101218')

    const pmrem = new THREE.PMREMGenerator(this.renderer)
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    this.scene.environmentIntensity = o.ambient ?? 0.55
    pmrem.dispose()

    const s = o.sun ?? {}
    this.sun = new THREE.DirectionalLight(s.color ?? '#ffe2b8', s.intensity ?? 3)
    this.sun.position.set(...(s.position ?? [6, 12, 8]))
    this.sun.castShadow = true
    this.sun.shadow.mapSize.setScalar(s.mapSize ?? 2048)
    this.sun.shadow.bias = -0.0004
    this.sun.shadow.normalBias = 0.03
    this.sun.shadow.radius = 4
    const a = s.area ?? 10, cam = this.sun.shadow.camera
    cam.left = cam.bottom = -a; cam.right = cam.top = a; cam.near = 0.5; cam.far = 60
    this.scene.add(this.sun, this.sun.target)

    this.camera = new THREE.PerspectiveCamera(o.fov ?? 32, 1, 0.1, 200)
    new ResizeObserver(() => this.resize()).observe(canvas)
    this.resize()
    requestAnimationFrame(this.frame)
  }

  /** Тени пересчитываются, только когда что-то двигалось: медленная жизнь их не трогает. */
  private shade = true
  invalidate() { this.dirty = this.shade = true }

  /** Функция вызывается каждый кадр, пока не вернёт false. Возвращает отмену. */
  animate(task: (dt: number, time: number) => boolean | void): () => void {
    this.tasks.add(task)
    return () => { this.tasks.delete(task); this.invalidate() }
  }

  /** Медленная жизнь: дым, облака, птицы. Не чаще тридцати кадров в секунду и не быстрее от настройки скорости. */
  ambient(task: (dt: number, time: number) => boolean | void): () => void {
    this.slow.add(task)
    return () => { this.slow.delete(task); this.dirty = true }
  }

  onResize(hook: (w: number, h: number) => void) { this.resizeHooks.add(hook); hook(this.canvas.clientWidth, this.canvas.clientHeight) }

  /** Точка сцены в пикселях окна: сюда ставятся подписи интерфейса. */
  project(point: THREE.Vector3): { x: number; y: number; visible: boolean } {
    const v = point.clone().project(this.camera)
    return { x: ((v.x + 1) / 2) * this.canvas.clientWidth, y: ((1 - v.y) / 2) * this.canvas.clientHeight, visible: v.z < 1 }
  }

  /** Для снимков: пока hold включён, время идёт только через advance, и кадр снимается в точный момент. */
  hold = false
  async advance(seconds: number, step = 1 / 60) {
    for (let t = 0; t < seconds - 1e-6; t += step) { this.run(step, step * this.speed); await null; await null; await null; await null }
    this.renderNow()
  }

  renderNow(shadows = true) {
    clock.value = this.time
    this.renderer.shadowMap.needsUpdate = shadows
    this.shade = false
    if (this.draw) this.draw(this.renderer)
    else this.renderer.render(this.scene, this.camera)
    this.dirty = false
  }

  private resize() {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, this.maxPixelRatio) * this.sharp)
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    for (const hook of this.resizeHooks) hook(w, h)
    this.invalidate()
  }

  /** Держит шестьдесят кадров: если видеокарта не успевает за движением, кадр рисуется чуть мельче. В сборке для снимков выключено. */
  private pace(real: number) {
    if (import.meta.env.MODE === 'work' || !this.tasks.size || real > 0.1) return
    this.load += (real - this.load) * 0.06
    this.rest -= real
    if (this.rest > 0 || this.load < 0.0205 || this.sharp <= 0.7) return
    this.sharp = Math.max(0.7, this.sharp * 0.86)
    this.rest = 1.2
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, this.maxPixelRatio) * this.sharp)
  }

  private frame = (now: number) => {
    requestAnimationFrame(this.frame)
    const gap = (now - this.last) / 1000, real = Math.min(0.05, gap), dt = real * this.speed
    this.last = now
    if (document.hidden || this.hold) return
    this.pace(gap)
    this.run(real, dt)
    if (this.dirty) this.renderNow(this.shade)
  }
  private run(real: number, dt: number) {
    this.time += this.tasks.size ? dt : real
    this.slowDebt += real
    if (this.slow.size && this.slowDebt >= 0.031) {
      for (const task of [...this.slow]) if (task(this.slowDebt, this.time) === false) this.slow.delete(task)
      this.slowDebt = 0
      this.dirty = true
    }
    if (this.tasks.size) {
      for (const task of [...this.tasks]) if (task(dt, this.time) === false) this.tasks.delete(task)
      this.dirty = this.shade = true
    }
  }
}

/** Луч из мыши в сцену: ближайший объект из списка или null. */
export class Picker {
  private readonly ray = new THREE.Raycaster()
  private readonly point = new THREE.Vector2()
  private readonly stage: Stage
  constructor(stage: Stage) { this.stage = stage }
  at(e: { clientX: number; clientY: number }, targets: THREE.Object3D[]): THREE.Intersection | null {
    const r = this.stage.canvas.getBoundingClientRect()
    this.point.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
    this.ray.setFromCamera(this.point, this.stage.camera)
    return this.ray.intersectObjects(targets, true)[0] ?? null
  }
}
