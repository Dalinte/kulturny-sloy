import * as THREE from 'three'
import type { Aim } from '../app/contract.ts'
import type { Hill } from './hill.ts'

/** Мышь над холмом: на какой участок или сторону она показывает, щелчок, поворот и приближение. */
export function listen(h: Hill) {
  const c = h.stage.canvas, ray = new THREE.Raycaster(), p = new THREE.Vector2(), hit = new THREE.Vector3(), plane = new THREE.Plane()
  let drag: { x: number; yaw: number } | null = null
  /** Участок здания под лучом. */
  const house = (): number | null => {
    const list = [...h.pieces.values()].filter((x) => !x.ruin && (x.group.visible || (h.game.aim && 'plot' in h.game.aim && x.plot === h.game.aim.plot))), found = ray.intersectObjects(list.map((x) => x.model), true)[0]
    return (found && list.find((x) => { let o: THREE.Object3D | null = found.object; while (o && o !== x.model) o = o.parent; return !!o })?.plot) ?? null
  }
  const aim = (e: PointerEvent): Aim | null => {
    if (!h.state) return null
    p.set((e.offsetX / c.clientWidth) * 2 - 1, 1 - (e.offsetY / c.clientHeight) * 2)
    ray.setFromCamera(p, h.stage.camera)
    const wall = h.game.hand?.kind === 'tool' && h.game.hand.tool === 'wall'
    // С пустой рукой смотрят на дома, поэтому шпиль дальнего ряда важнее участка за ним.
    if (!h.game.hand && !h.open) { const plot = house(); if (plot !== null) return { plot } }
    // Раздвинутые слои читаются сверху вниз: первый этаж под мышью и есть нужный столбец.
    for (const era of [...h.floors.keys()].sort((a, b) => b - a)) {
      plane.set(new THREE.Vector3(0, 1, 0), -h.floors.get(era)!.group.position.y)
      if (!ray.ray.intersectPlane(plane, hit)) continue
      const plot = h.layout.plot(hit.x, hit.z)
      if (wall && Math.abs(hit.x) < h.layout.w / 2 + 0.8 && Math.abs(hit.z) < h.layout.h / 2 + 0.8) return { side: h.layout.side(hit.x, hit.z) }
      if (plot !== null) return { plot }
      if (!h.open) break
    }
    // Мимо земли, но по зданию: берём то, в которое попали.
    const plot = house()
    return plot === null ? null : { plot }
  }
  c.addEventListener('pointermove', (e) => { if (drag) h.spin(drag.yaw + (drag.x - e.clientX) * 0.004); else h.game.point(aim(e)) })
  c.addEventListener('pointerleave', () => { if (!drag) h.game.point(null) })
  c.addEventListener('pointerdown', (e) => { if (e.button === 1) { e.preventDefault(); drag = { x: e.clientX, yaw: h.turned }; c.setPointerCapture(e.pointerId) } })
  c.addEventListener('pointerup', () => { drag = null })
  c.addEventListener('click', (e) => { const a = aim(e as PointerEvent); if (a) h.game.click(a); else if (h.game.playing) h.game.skip() })
  c.addEventListener('contextmenu', (e) => { e.preventDefault(); h.game.take(null) })
  c.addEventListener('wheel', (e) => { e.preventDefault(); h.zoomBy(Math.exp(-e.deltaY * 0.0009)) }, { passive: false })
}
