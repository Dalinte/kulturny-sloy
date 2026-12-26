import * as THREE from 'three'
import type { Pose } from './layout.ts'
import { bend, clock, cover, curved } from './matter.ts'
import { glow, type Models } from './models.ts'
import { day, mixMood, type Mood } from './mood.ts'
import type { Stage } from './stage.ts'

// Долина вокруг холма: луга, река и лес на загнутой земле, дальше горы, вулкан и облака, над ними небо.
// Долина стоит под холмом, а дали едут вместе с камерой и всегда стоят на линии горизонта.

export const NOISE = `float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*noise(p);p=p*2.03+7.3;a*=.5;}return s;}`

const SKY_V = `varying vec3 vAt; void main(){ vec4 w=modelMatrix*vec4(position,1.); vAt=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`
const SKY_F = `uniform vec3 uTop,uMid,uLow,uGlow,uCloud,uSun; uniform float uDip,uHalo,uStorm,uTime,uFlash; varying vec3 vAt;
${NOISE}
void main(){
  vec3 d=normalize(vAt-cameraPosition); float h=d.y-uDip;
  vec3 c=mix(uLow,uMid,smoothstep(0.,.13,h)); c=mix(c,uTop,smoothstep(.09,.5,h));
  float s=max(0.,dot(d,normalize(uSun)));
  c+=uGlow*(pow(s,6.)*.2+pow(s,50.)*.26)*uHalo;
  vec2 p=d.xz/max(.1,h+.2)*vec2(1.1,1.5)+vec2(uTime*.035,uTime*.012);
  float n=fbm(p*1.4), m=fbm(p*2.6-uTime*.03);
  float k=smoothstep(.78-uStorm*.62,1.02-uStorm*.5,n*.75+m*.45)*smoothstep(.0,.1,h+.03);
  c=mix(c,uCloud*(.42+.75*m)+uGlow*uHalo*.12*(1.-smoothstep(0.,.3,h)),k*min(1.,.25+uStorm));
  c=mix(c,vec3(1.,.97,.9),uFlash);
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
}`

const wave = (x: number, z: number) => Math.sin(x * 0.31 + z * 0.17) * 0.5 + Math.sin(x * 0.13 - z * 0.29 + 1.7) * 0.8 + Math.sin((x + z) * 0.07 + 0.4) * 1.1
/** Река огибает холм сзади и уходит вправо. */
const river = (x: number) => -9.4 - Math.sin(x * 0.12) * 3.4 - x * 0.12
const relief = (x: number, z: number) => { const far = Math.max(0, Math.hypot(x, z) - 7) / 20; return wave(x, z) * 0.5 * Math.min(1.5, far) + Math.max(0, far - 1) * 0.4 }

/** Пролёты виадука и их масштаб. */
const SPANS = 25, SPAN = 0.92
/** Дали стоят на таком расстоянии от камеры. */
const FAR = 70
/** Доля экрана над горизонтом, когда камера стоит в игровой позе, при раздвинутых слоях и в катастрофу. */
export const SKYLINE = { play: 0.17, open: 0.52, doom: 0.31, final: 0.5, end: 0.5, rest: 0.3 }

export class World {
  readonly land = new THREE.Group()
  readonly far = new THREE.Group()
  readonly volcano = new THREE.Group()
  /** Лава на склонах: от нуля до единицы стекает до подножия. */
  readonly lava: THREE.Mesh[] = []
  readonly crater = new THREE.Object3D()
  mood: Mood = day
  /** Виадук и поезд: стоят на загнутой земле, поэтому их высота считается заново при каждом движении камеры. */
  private readonly road = new THREE.Group()
  private spans: THREE.InstancedMesh[] = []
  private train: THREE.Object3D | null = null
  private ride = 6
  private readonly stage: Stage
  private readonly rnd: () => number
  private readonly dome: THREE.ShaderMaterial
  private readonly ground: THREE.MeshStandardMaterial
  private readonly stream: THREE.MeshStandardMaterial
  private readonly wood: THREE.MeshStandardMaterial[] = []
  private readonly rocks: THREE.MeshStandardMaterial[] = []
  private readonly clouds: { mesh: THREE.InstancedMesh; list: { a: number; y: number; s: number; v: number; puffs: [number, number, number, number][] }[] }
  private readonly mouth: THREE.MeshBasicMaterial
  private readonly river: THREE.Mesh
  /** Дальняя равнина под горами: земля загибается, а за её краем не должно быть пустоты. */
  private readonly plain = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide, toneMapped: false })
  private stop: (() => void) | null = null
  private distance = 14

  constructor(stage: Stage) {
    this.stage = stage
    let s = 7
    this.rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
    stage.scene.fog = new THREE.Fog('#e8c198', 15, 54)
    this.dome = new THREE.ShaderMaterial({ vertexShader: SKY_V, fragmentShader: SKY_F, side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uLow: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() }, uCloud: { value: new THREE.Color() }, uSun: { value: new THREE.Vector3(-0.55, -0.34, -0.76) }, uDip: { value: -0.42 }, uHalo: { value: 1 }, uStorm: { value: 0 }, uTime: clock, uFlash: { value: 0 } } })
    const dome = new THREE.Mesh(new THREE.SphereGeometry(150, 24, 16), this.dome)
    dome.frustumCulled = false
    this.ground = curved(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }))
    this.stream = curved(new THREE.MeshStandardMaterial({ color: '#4f94a6', roughness: 0.18, metalness: 0.15 }))
    this.mouth = new THREE.MeshBasicMaterial({ color: '#ff8a3c', fog: false, toneMapped: false })
    this.river = this.water()
    this.land.add(this.meadow(), this.river)
    this.forest()
    this.ridge()
    this.cone()
    this.clouds = this.sheep()
    const skirt = new THREE.CylinderGeometry(FAR + 9, FAR + 9, 60, 40, 6, true, Math.PI - 1.6, 3.2).translate(0, -29.6, 0), shade: number[] = []
    for (let i = 0; i < skirt.attributes.position!.count; i++) { const k = THREE.MathUtils.clamp((0.4 - skirt.attributes.position!.getY(i)) / 26, 0, 1); shade.push(1 - 0.35 * k, 1 - 0.2 * k, 1 - 0.55 * k) }
    skirt.setAttribute('color', new THREE.Float32BufferAttribute(shade, 3))
    const flat = new THREE.Mesh(skirt, this.plain)
    flat.frustumCulled = false
    this.far.add(dome, flat, this.volcano)
    stage.scene.add(this.land, this.far)
    // Сначала рисуется холм, потом долина, дали и небо: закрытые точки видеокарта уже не считает.
    this.land.traverse((o) => { o.renderOrder = 1 })
    this.far.traverse((o) => { o.renderOrder = 2 })
    dome.renderOrder = 3
    this.paint()
  }

  /** Мост через реку за холмом. Детали берутся из набора моделей. */
  adopt(models: Models) {
    if (!models.has('bridge') || !models.has('train')) return
    const bridge = models.many('bridge', Array.from({ length: SPANS }, () => new THREE.Matrix4()))
    this.spans = bridge.children as THREE.InstancedMesh[]
    for (const m of this.spans) m.frustumCulled = false
    this.train = models.make('train')
    this.train.scale.setScalar(SPAN * 1.25)
    this.road.add(bridge, this.train)
    this.road.traverse((o) => { o.renderOrder = 1; o.castShadow = o.receiveShadow = false })
    this.stage.scene.add(this.road)
  }
  /** Холм рисуется отдельно от долины, когда расколот. */
  show(on: boolean) { this.land.visible = this.far.visible = this.road.visible = on }
  /** Точка на поверхности долины в координатах сцены. */
  surface(x: number, z: number): THREE.Vector3 { const far = Math.max(0, Math.hypot(x, z) - 7); return new THREE.Vector3(x, this.land.position.y + relief(x, z) - bend.value * far * far, z) }
  /** Точка на небе: a это поворот вправо, up высота над горизонтом. */
  sky(a: number, up: number): THREE.Vector3 { return this.far.localToWorld(new THREE.Vector3(Math.sin(a) * (FAR - 8), up, -Math.cos(a) * (FAR - 8))) }
  /** Точка полотна: k от 0 до 1 слева направо. */
  private track(k: number) {
    const x = -23 + k * 46, z = -11.6 - Math.sin(k * Math.PI) * 1.2, far = Math.max(0, Math.hypot(x, z) - 7)
    return new THREE.Vector3(x, this.land.position.y - 0.25 - bend.value * far * far, z)
  }
  private lay() {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), ahead = new THREE.Vector3(1, 0, 0)
    for (let i = 0; i < SPANS; i++) {
      const a = this.track(i / SPANS), b = this.track((i + 1) / SPANS), d = b.clone().sub(a), long = d.length()
      m.compose(a.add(b).multiplyScalar(0.5), q.setFromUnitVectors(ahead, d.normalize()), new THREE.Vector3(long / 2, SPAN, SPAN * 1.3))
      for (const s of this.spans) s.setMatrixAt(i, m)
    }
    for (const s of this.spans) s.instanceMatrix.needsUpdate = true
    this.drive()
  }
  private drive() {
    if (!this.train) return
    const k = this.ride / 26
    this.train.visible = k < 1
    if (k >= 1) return
    const a = this.track(k), b = this.track(k + 0.02)
    this.train.position.copy(a).setY(a.y + 0.81 * SPAN)
    this.train.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), b.sub(a).normalize())
  }
  /** Труба паровоза: отсюда идёт пар. null: поезда на мосту нет. */
  funnel(): THREE.Vector3 | null { return this.train?.visible ? this.train.localToWorld(new THREE.Vector3(0.42, 0.3, 0)) : null }

  // ───────────────────────────── Камера и горизонт ─────────────────────────────

  /** Загибает землю так, чтобы над горизонтом осталась доля экрана skyline, и ставит дали на эту линию. */
  horizon(camera: THREE.PerspectiveCamera, p: Pose, skyline: number, zoom = 1) {
    const fov = THREE.MathUtils.degToRad(camera.fov), slope = Math.tan(Math.max(0.05, p.pitch - fov / 2 + skyline * fov))
    const h = Math.max(1, camera.position.y - this.land.position.y), reach = Math.max(4, p.distance * Math.cos(p.pitch) + 7)
    const room = h - slope * reach
    bend.value = room > 0.2 ? THREE.MathUtils.clamp((slope * slope) / (4 * room), 0.0015, 0.06) : 0.06
    // Настоящая линия горизонта: точка касания взгляда и загнутой земли.
    const real = 2 * bend.value * (Math.sqrt(reach * reach + h / bend.value) - reach)
    this.dome.uniforms.uDip!.value = -real / Math.hypot(1, real)
    this.far.position.set(camera.position.x, camera.position.y - FAR * real, camera.position.z)
    this.far.scale.setScalar(1)
    this.volcano.scale.setScalar(zoom)
    this.distance = p.distance
    this.haze()
    this.lay()
  }
  /** Дымка отсчитывается от холма, а не от камеры: отъехали дальше, и холм всё равно чистый. */
  private haze() {
    const fog = this.stage.scene.fog as THREE.Fog, back = Math.max(0, this.distance - 14)
    fog.near = this.mood.near + back; fog.far = this.mood.far + back * 1.3
  }

  // ───────────────────────────── Настроение ─────────────────────────────

  to(target: Mood, seconds: number) {
    this.stop?.()
    this.stop = null
    if (seconds <= 0) { this.mood = target; this.paint(); return }
    const from = this.mood
    let t = 0
    this.stop = this.stage.animate((dt) => {
      t += dt
      const k = Math.min(1, t / seconds)
      this.mood = mixMood(from, target, k * k * (3 - 2 * k))
      this.paint()
      return k < 1
    })
  }
  /** Вспышка на весь небосвод от 0 до 1. */
  set flash(k: number) { this.dome.uniforms.uFlash!.value = k }

  private paint() {
    const m = this.mood, u = this.dome.uniforms, { stage } = this
    ;(u.uTop!.value as THREE.Color).copy(m.top); (u.uMid!.value as THREE.Color).copy(m.mid); (u.uLow!.value as THREE.Color).copy(m.low)
    ;(u.uGlow!.value as THREE.Color).copy(m.glow); (u.uCloud!.value as THREE.Color).copy(m.cloud)
    u.uHalo!.value = m.halo; u.uStorm!.value = m.storm
    const fog = stage.scene.fog as THREE.Fog
    fog.color.copy(m.fog)
    this.haze()
    stage.sun.color.copy(m.sun)
    stage.sun.intensity = m.power
    stage.scene.environmentIntensity = m.ambient
    stage.renderer.toneMappingExposure = m.exposure
    this.ground.color.copy(m.land)
    for (const w of this.wood) w.color.copy(m.land)
    // Горы почти растворены в небе: дальняя гряда светлее ближней.
    for (const r of this.rocks) { r.color.copy(m.low).lerp(m.mid, 0.35).lerp(m.top, r.userData.near ? 0.5 : 0.34).multiplyScalar(r.userData.near ? 0.5 : 0.56); r.emissive.copy(r.color).multiplyScalar(0.7) }
    this.plain.color.copy(m.fog).lerp(m.mid, 0.25).multiplyScalar(0.94)
    this.stream.color.copy(m.water)
    ;(this.clouds.mesh.material as THREE.MeshStandardMaterial).color.copy(m.cloud)
    ;(this.clouds.mesh.material as THREE.MeshStandardMaterial).emissive.copy(m.cloud).multiplyScalar(0.3)
    cover.amount.value = m.cover; cover.color.value.copy(m.coverColor); cover.rough.value = m.coverRough
    glow.color.setScalar(m.lamps)
    stage.invalidate()
  }

  // ───────────────────────────── Земля ─────────────────────────────

  private meadow() {
    const g = new THREE.PlaneGeometry(110, 78, 124, 88).rotateX(-Math.PI / 2).toNonIndexed(), pos = g.attributes.position!
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i) - 18, bank = THREE.MathUtils.smoothstep(Math.abs(z - river(x)), 0.7, 2.2)
      pos.setY(i, relief(x, z) * bank - (1 - bank) * 0.55)
      pos.setZ(i, z)
    }
    g.computeVertexNormals()
    const col = new Float32Array(pos.count * 3), n = g.attributes.normal!, c = new THREE.Color(), grass = ['#6b8238', '#5d7533', '#768a3e', '#64803a'].map((t) => new THREE.Color(t)), fields = ['#b39a4c', '#a58a45', '#8f9444', '#c0a75a'].map((t) => new THREE.Color(t))
    for (let i = 0; i < pos.count; i += 3) {
      const x = pos.getX(i), z = pos.getZ(i), cell = Math.abs(Math.sin(Math.floor((x + z * 0.3) / 3.4) * 12.9 + Math.floor((z - x * 0.2) / 2.3) * 78.2) * 43758.5), tilled = wave(x * 0.8 + 20, z * 0.8) > 0.55 && Math.hypot(x, z) > 9
      c.copy((tilled ? fields : grass)[Math.floor(cell) % 4]!).multiplyScalar(0.72 + n.getY(i) * 0.28 + this.rnd() * 0.07)
      for (let k = 0; k < 3; k++) c.toArray(col, (i + k) * 3)
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    const m = new THREE.Mesh(g, this.ground)
    m.receiveShadow = true
    m.frustumCulled = false
    return m
  }

  private water() {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(110, 64, 80, 44).rotateX(-Math.PI / 2).translate(0, -0.3, -17), this.stream)
    m.frustumCulled = false
    return m
  }

  private forest() {
    const spots: [number, number, number][] = []
    for (let i = 0; i < 9000 && spots.length < 1150; i++) {
      const x = (this.rnd() - 0.5) * 72, z = 10 - this.rnd() * 44, d = Math.hypot(x * 0.8, z)
      if (d < 7.4 || Math.abs(z - river(x)) < 2.3 || wave(x * 1.7, z * 1.7) < (z < -13 ? -0.5 : 0.25)) continue
      spots.push([x, z, 0.42 + this.rnd() * 0.7])
    }
    const leaf = curved(new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true })), bark = curved(new THREE.MeshStandardMaterial({ color: '#6b4a2f', roughness: 1 }))
    this.wood.push(leaf)
    const half = Math.floor(spots.length * 0.62), kinds = [new THREE.IcosahedronGeometry(0.42, 0).translate(0, 0.62, 0), new THREE.ConeGeometry(0.34, 1.05, 6).translate(0, 0.72, 0)]
    const m = new THREE.Matrix4(), c = new THREE.Color(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0)
    kinds.forEach((shape, kind) => {
      const list = kind ? spots.slice(half) : spots.slice(0, half), crown = new THREE.InstancedMesh(shape, leaf, list.length), trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.07, 0.4, 5).translate(0, 0.2, 0), bark, list.length)
      list.forEach(([x, z, k], i) => {
        m.compose(new THREE.Vector3(x, relief(x, z) - 0.05, z), q.setFromAxisAngle(up, this.rnd() * 6), new THREE.Vector3(k, k * (0.9 + this.rnd() * 0.5), k))
        crown.setMatrixAt(i, m); trunk.setMatrixAt(i, m)
        crown.setColorAt(i, c.set(kind ? (this.rnd() > 0.5 ? '#36502c' : '#415c30') : this.rnd() > 0.88 ? '#b9782f' : this.rnd() > 0.5 ? '#54722d' : '#456128'))
      })
      crown.frustumCulled = trunk.frustumCulled = false
      this.land.add(crown, trunk)
    })
  }

  // ───────────────────────────── Дали ─────────────────────────────

  /** Две гряды гор: дальняя почти растворяется в дымке. */
  private ridge() {
    for (const [row, count, low, high] of [[4, 22, 3.2, 5.8], [0, 26, 1.4, 3.4]] as const) {
      const pos: number[] = [], add = (x: number, w: number, h: number) => {
        const seg = 7, peak = new THREE.Vector3(x + (this.rnd() - 0.5) * w * 0.4, h, -FAR - row)
        for (let i = 0; i < seg; i++) {
          const a = (i / seg) * Math.PI * 2, b = ((i + 1) / seg) * Math.PI * 2, r = (t: number) => w * (0.85 + 0.3 * Math.abs(Math.sin(t * 2 + x)))
          pos.push(x + Math.cos(a) * r(a), -5, -FAR - row - Math.sin(a) * 3, ...(peak.toArray() as number[]), x + Math.cos(b) * r(b), -5, -FAR - row - Math.sin(b) * 3)
        }
      }
      for (let i = 0; i < count; i++) add(-62 + (i / (count - 1)) * 124 + (this.rnd() - 0.5) * 3, 4.6 + this.rnd() * 3.4, low + this.rnd() * (high - low))
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
      g.computeVertexNormals()
      const m = new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true, fog: false, side: THREE.DoubleSide })
      m.userData.near = row === 0
      this.rocks.push(m)
      const mesh = new THREE.Mesh(g, m)
      mesh.frustumCulled = false
      this.far.add(mesh)
    }
  }

  /** Вулкан справа на горизонте. Высота считается от подножия, начало координат стоит на линии горизонта. */
  private cone() {
    const H = 5.4, wide = 8.6, top = 1.15, sides = 13, rows = 6, radius = (t: number) => top + (wide - top) * (1 - t) ** 1.75
    const at = (i: number, j: number) => { const t = j / rows, a = (i / sides) * Math.PI * 2, r = radius(t) * (1 + 0.09 * Math.sin(i * 2.7 + j * 1.3)), notch = j === rows ? 0.28 * Math.sin(i * 1.9) : 0; return new THREE.Vector3(Math.cos(a) * r, t * H + notch, Math.sin(a) * r) }
    const pos: number[] = [], col: number[] = [], low = new THREE.Color('#6d5a5e'), high = new THREE.Color('#5a3a36'), c = new THREE.Color()
    for (let j = 0; j < rows; j++) for (let i = 0; i < sides; i++) {
      const [p, q, r, s] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]
      for (const tri of [[p, s, q], [q, s, r]]) {
        c.copy(low).lerp(high, j / rows).multiplyScalar(0.9 + this.rnd() * 0.25)
        for (const v of tri) { pos.push(v!.x, v!.y, v!.z); col.push(c.r, c.g, c.b) }
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    g.computeVertexNormals()
    const body = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true, fog: false }))
    const pool = new THREE.Mesh(new THREE.CylinderGeometry(top * 1.02, top * 0.8, 0.3, 11).translate(0, H - 0.12, 0), this.mouth)
    this.volcano.add(body, pool, this.crater)
    this.crater.position.y = H
    // Ручьи лавы: ломаные ленты вниз по склону, ближнему к зрителю.
    for (const [k, a0] of [1.05, 1.45, 1.75, 2.2, 0.7].entries()) {
      const line: number[] = [], n = 12, reach = [1, 0.8, 1, 0.7, 0.6][k]!
      const point = (i: number, side: number) => { const t = 1 - (i / n) * reach, a = a0 + Math.sin(i * 1.7 + k * 2) * 0.09, r = radius(t) * 1.045 + 0.05, w = (0.17 + 0.2 * (i / n)) * side; return [Math.cos(a) * r - Math.sin(a) * w, t * H + 0.06, Math.sin(a) * r + Math.cos(a) * w] }
      for (let i = 0; i < n; i++) line.push(...point(i, -1), ...point(i, 1), ...point(i + 1, 1), ...point(i, -1), ...point(i + 1, 1), ...point(i + 1, -1))
      const lg = new THREE.BufferGeometry()
      lg.setAttribute('position', new THREE.Float32BufferAttribute(line, 3))
      const m = new THREE.Mesh(lg, new THREE.MeshBasicMaterial({ color: k % 2 ? '#ff7a24' : '#ffa53a', fog: false, toneMapped: false, side: THREE.DoubleSide }))
      m.frustumCulled = false
      this.lava.push(m)
      this.volcano.add(m)
    }
    this.pour(0)
    this.volcano.position.set(12.4, -0.3, -FAR + 5)
    this.volcano.traverse((o) => { o.frustumCulled = false })
  }
  /** Река поднимается перед потопом. */
  swell(k: number) { this.river.position.y = k * 0.42 }
  /** Сколько лавы стекло: 0 сухие склоны, 1 ручьи дошли до подножия. */
  pour(k: number) { for (const m of this.lava) { const n = m.geometry.attributes.position!.count; m.visible = k > 0; m.geometry.setDrawRange(0, Math.floor((k * n) / 6) * 6) } this.mouth.color.set('#ff8a3c').multiplyScalar(1 + k * 0.8) }
  /** Жерло вулкана в координатах сцены. */
  vent(): THREE.Vector3 { return this.crater.getWorldPosition(new THREE.Vector3()) }

  /** Облака из округлых комьев плывут над горами. */
  private sheep() {
    const list = Array.from({ length: 13 }, (_, i) => ({
      a: -0.95 + (i / 12) * 1.9 + (this.rnd() - 0.5) * 0.1, y: 5.4 + this.rnd() * 9, s: 0.8 + this.rnd() * 0.9, v: 0.0016 + this.rnd() * 0.002,
      puffs: Array.from({ length: 5 + Math.floor(this.rnd() * 3) }, (_, k): [number, number, number, number] => [(k - 2.5) * 1.15 + this.rnd() * 0.5, this.rnd() * 0.5 + (k === 2 || k === 3 ? 0.55 : 0), this.rnd() * 0.8, 0.8 + this.rnd() * 0.75 + (k === 2 || k === 3 ? 0.5 : 0)]),
    }))
    const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true, fog: false }), list.reduce((n, c) => n + c.puffs.length, 0))
    mesh.frustumCulled = false
    this.far.add(mesh)
    queueMicrotask(() => this.drift(0))
    return { mesh, list }
  }
  /** Медленная жизнь долины. */
  live(dt: number) { this.drift(dt); this.ride = (this.ride + dt) % 48; this.drive() }
  private drift(dt: number) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), swell = 1 + this.mood.storm * 0.55
    let i = 0
    for (const c of this.clouds.list) {
      c.a += c.v * dt * (1 + this.mood.storm * 3)
      if (c.a > 1.05) c.a -= 2.1
      const x = Math.sin(c.a) * (FAR - 4), z = -Math.cos(c.a) * (FAR - 4)
      for (const [px, py, pz, r] of c.puffs) mesh(this.clouds.mesh).setMatrixAt(i++, m.compose(new THREE.Vector3(x + px * c.s * swell, c.y + py * c.s, z + pz), q, new THREE.Vector3(r * c.s * swell, r * c.s * 0.66 * swell, r * c.s)))
    }
    this.clouds.mesh.instanceMatrix.needsUpdate = true
  }
}
const mesh = (m: THREE.InstancedMesh) => m
