import * as THREE from 'three'
import type { Game } from '../app/contract.ts'
import type { BuildingId, Forecast, Part, Side } from '../core/types.ts'
import { arc, dispose, ray, shaft } from './fx.ts'
import { LIFT } from './ground.ts'
import { COLOR, type Hill } from './hill.ts'
import { focus, gild } from './matter.ts'
import { ghost } from './models.ts'

/** Число одной прибавки: сила, проценты славы или лишний раз. */
const worth = (parts: readonly Part[]) => {
  const sum = (verb: Part['verb']) => parts.filter((p) => p.verb === verb).reduce((n, p) => n + p.n, 0), sign = (n: number) => (n > 0 ? '+' : '−') + Math.abs(n)
  const power = sum('power'), bonus = sum('bonus'), repeat = sum('repeat')
  return [power && sign(power), bonus && `${sign(bonus)}%`, repeat && `×${repeat + 1}`].filter(Boolean).join('  ')
}

/** Что видно до щелчка: столбец насквозь, руины сквозь землю, лучи, призрак здания и числа. */
export class Aimer {
  private readonly h: Hill
  private readonly group = new THREE.Group()
  private readonly offs: (() => void)[] = []
  private key = ''
  private dim = { below: 0, top: 0 }
  private dimming = false

  constructor(h: Hill) { this.h = h; h.root.add(this.group) }

  clear() {
    for (const o of [...this.group.children]) { if (o.userData.shared) o.removeFromParent(); else dispose(o) }
    for (const off of this.offs.splice(0)) off()
    for (const d of this.h.deco.values()) d.visible = true
    for (const x of this.h.pieces.values()) if (!x.ruin) x.group.visible = true
    this.key = ''
    this.fade(0, 0)
  }
  private put<T extends THREE.Object3D>(o: T, shared = false): T { o.userData.shared = shared; this.group.add(o); return o }

  /** Остальные столбцы плавно гаснут, выбранный остаётся ярким. */
  private fade(below: number, top: number) {
    this.dim = { below, top }
    if (this.dimming) return
    this.dimming = true
    this.h.stage.animate((dt) => {
      const k = 1 - Math.exp((-dt / this.h.stage.speed) * 14), at = focus.at.value
      at.w += (this.dim.below - at.w) * k
      focus.top.value += (this.dim.top - focus.top.value) * k
      if (Math.abs(this.dim.below - at.w) + Math.abs(this.dim.top - focus.top.value) > 0.004) return true
      at.w = this.dim.below; focus.top.value = this.dim.top
      return (this.dimming = false)
    })
  }

  show(game: Game) {
    const h = this.h, s = h.state
    if (game.playing || !s) { if (this.group.children.length || this.key) this.clear(); return }
    const { aim, hand, forecast, refusal } = game
    const key = JSON.stringify([aim, hand, h.still, h.opening, s.phase, s.generation, s.nextUid, s.labor, s.coins, s.walls.length])
    if (key === this.key) return
    this.clear()
    this.key = key
    if (!aim) return
    if ('side' in aim) { this.side(aim.side, !!refusal); if (forecast) this.gains(forecast, -1, 0); return }

    const plot = aim.plot, place = s.plots[plot]!, x = h.layout.x(plot), z = h.layout.z(plot), y = h.top.group.position.y, open = h.opening
    const color = hand && refusal ? COLOR.bad : hand ? COLOR.good : COLOR.idle
    focus.at.value.set(x, z, y, focus.at.value.w)
    this.fade(open ? 0.6 : 0.42, open ? 0.32 : 0)

    // Столбец: мягкий свет, четыре ребра и рамка участка.
    const deep = -h.floors.get(1)!.group.position.y + y + 0.02
    const column = this.put(shaft(deep, color, open ? 0.07 : 0.12))
    column.position.set(x, y + 0.01, z)
    const edges = this.put(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(0.96, deep, 0.96).translate(0, -deep / 2, 0)), new THREE.LineBasicMaterial({ color, transparent: true, opacity: open ? 0.55 : 0.4, depthTest: false, toneMapped: false, fog: false })))
    edges.position.copy(column.position)
    edges.renderOrder = 9
    const ring = this.put(new THREE.Mesh(new THREE.RingGeometry(0.625, 0.7, 4, 1).rotateZ(Math.PI / 4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, depthTest: false, toneMapped: false, fog: false })))
    ring.position.set(x, y + 0.035, z)
    ring.renderOrder = 21
    h.deco.get(plot) && (h.deco.get(plot)!.visible = false)

    // Чьи прибавки показать: прогноз для руки или расчёт здания, на которое смотрят.
    const parts: readonly Part[] = forecast ? forecast.parts : place.building ? game.city.find((b) => b.plot === plot)?.parts ?? [] : []
    const own = new Map<number, Part[]>()
    for (const p of parts) if (p.from.at === 'ruin' && p.from.plot === plot) own.set(p.from.layer, [...(own.get(p.from.layer) ?? []), p])
    const doomed = hand?.kind === 'tool' && hand.tool === 'dig' && !refusal ? place.ruins.length - 1 : -1, chosen = hand?.kind === 'tool' && hand.tool === 'restore' && !refusal ? place.ruins.length - 1 : -1
    place.ruins.forEach((r, i) => {
      const piece = h.pieces.get(r.uid)
      if (!piece) return
      const on = own.has(i), tone = i === doomed ? COLOR.bad : i === chosen ? COLOR.gold : on ? COLOR.ruin : COLOR.idle, copy = ghost(this.bare(piece.model), tone, i === doomed || i === chosen ? 0.8 : on ? (open ? 0.5 : 0.75) : open ? 0.12 : 0.3)
      copy.traverse((o) => { if (o instanceof THREE.Mesh) { (o.material as THREE.MeshStandardMaterial).depthTest = false; (o.material as THREE.MeshStandardMaterial).fog = false; o.renderOrder = 12 } })
      copy.position.copy(piece.group.getWorldPosition(new THREE.Vector3())); copy.scale.copy(piece.group.scale); copy.rotation.copy(piece.group.rotation)
      this.put(copy, true)
    })
    // Каждый раздвинутый слой подписан: сколько здание получает из него.
    if (open && h.still) for (const [era, f] of h.floors) {
      const text = worth(place.ruins.flatMap((r, i) => (h.pieces.get(r.uid)?.era === era ? own.get(i) ?? [] : [])))
      if (text) this.offs.push(h.marks.add(new THREE.Vector3(x + 0.56, f.group.position.y + 0.12, z + 0.2), text, text.startsWith('−') ? 'side minus' : 'side ruin', Infinity, 0, 0.5))
    }

    const stacked = hand?.kind === 'tray' && place.building && place.building.id !== s.trays[hand.tray]?.id, lift = h.lift(plot) + (stacked ? LIFT : 0), head = new THREE.Vector3(x, y + 0.42 + lift, z)
    // Одна руина может дать и силу, и проценты: луч у неё один. Когда в слое столбца помощников много, на слой хватает двух лучей.
    const lit = new Set<string>(), busy = new Map<number, number>()
    for (const part of parts) {
      const k = JSON.stringify(part.from)
      if (lit.has(k)) continue
      lit.add(k)
      if (part.from.at === 'ruin' && part.from.plot === plot) {
        const era = h.pieces.get(place.ruins[part.from.layer]?.uid ?? -1)?.era ?? 0, n = busy.get(era) ?? 0
        if (n >= 2) continue
        busy.set(era, n + 1)
      }
      this.beam(part, plot, head)
    }

    if (hand?.kind === 'tray') this.preview(s.trays[hand.tray]?.id, plot, !!refusal, y + lift)
    if (hand?.kind === 'tool' && hand.tool === 'move' && hand.from !== undefined) this.preview(s.plots[hand.from]!.building?.id, plot, !!refusal, y)
    if (forecast) this.gains(forecast, plot, lift)
  }

  /** Над каждым домом его собственная прибавка. Итог всего города пишет интерфейс на бирке у участка. */
  private gains(forecast: Forecast, plot: number, lift: number) {
    const h = this.h, y = h.top.group.position.y
    for (const c of forecast.changes) {
      const d = c.after - c.before, up = d > 0 ? 'plus' : 'minus', here = c.plot === plot, at = new THREE.Vector3(h.layout.x(c.plot), y + (here ? lift : 0.72 + h.lift(c.plot)), h.layout.z(c.plot) + (here ? 0.5 : 0))
      if (d) this.offs.push(h.marks.add(at, `${d > 0 ? '+' : '−'}${Math.abs(d).toLocaleString('ru')}`, here ? `big ${up}` : up, Infinity))
    }
  }

  /** Копия модели без золотого контура: иначе подсветка легла бы дважды. */
  private bare(model: THREE.Object3D): THREE.Object3D { const copy = model.clone(); gild(copy, false); return copy }

  private preview(id: BuildingId | undefined, plot: number, bad: boolean, y: number) {
    if (!id) return
    const h = this.h, g = ghost(h.shape(id, false), bad ? COLOR.bad : COLOR.good, 0.62)
    g.position.set(h.layout.x(plot), y, h.layout.z(plot))
    this.put(g, true)
    const old = h.find(plot)
    if (old && !bad) old.group.visible = false
  }

  /** Луч от источника прибавки: снизу янтарный, от соседа мятный дугой. */
  private beam(part: Part, plot: number, head: THREE.Vector3) {
    const h = this.h, { from } = part, below = from.at === 'ruin' && from.plot === plot
    if (from.at === 'legend' || from.at === 'terrain' || from.at === 'curse' || from.at === 'ash' || (from.at === 'building' && from.plot === plot)) return
    // Чужая руина скрыта под землёй: пока слои сложены, дуга идёт от её участка.
    const start = from.at === 'ruin' && !below && !h.opening ? h.at(from.plot, 0.05) : h.anchor(from)
    if (!start) return
    const color = part.n < 0 ? COLOR.bad : from.at === 'ruin' ? COLOR.ruin : COLOR.good
    // Лучи столбца идут вверх рядом, а не сходятся в одну точку.
    this.put(below ? ray(start, new THREE.Vector3(start.x, head.y, start.z), color) : arc(start, head, color, h.opening && from.at === 'ruin' ? 0.1 : 0.55))
  }

  private side(side: Side, bad: boolean) {
    const h = this.h, o = h.outside(side), y = h.top.group.position.y
    for (const p of h.layout.along(side)) {
      const m = h.models.has('wall') ? ghost(h.models.make('wall'), bad ? COLOR.bad : COLOR.good, 0.6) : new THREE.Mesh(new THREE.BoxGeometry(1, 0.34, 0.14).translate(0, 0.17, 0), new THREE.MeshBasicMaterial({ color: bad ? COLOR.bad : COLOR.good, transparent: true, opacity: 0.55, depthWrite: false }))
      m.position.set(h.layout.x(p) + o.x * 0.46, y, h.layout.z(p) + o.z * 0.46)
      m.rotation.y = o.x ? Math.PI / 2 : 0
      this.put(m, true)
    }
  }
}
