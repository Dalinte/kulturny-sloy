import { BUILDINGS, EXHIBITS, HALLS, HILLS } from '../../content/index.ts'
import type { ExhibitDef, ExhibitId } from '../../core/types.ts'
import { settings } from '../../app/settings.ts'
import { icon, pic, thumb } from '../art.ts'
import { h, plural } from '../dom.ts'
import { doom, exhibit, find, tradition } from '../info.ts'
import { tip } from '../tip.ts'
import { plate, stage, type Desk, type Sheet } from './sheet.ts'

// План музея лежит на картинке 1672×941. Залы и двери измерены по ней, постаменты встают по полю at экспоната.
const W = 1672, H = 941
type Point = readonly [number, number]
interface Room { x: Point; y: Point; cols: number; rows: number; plate: Point }
const ROOMS: Record<string, Room> = {
  hills: { x: [50, 682], y: [48, 318], cols: 2, rows: 1, plate: [62, 37] },
  traditions: { x: [50, 682], y: [355, 555], cols: 2, rows: 1, plate: [62, 343] },
  funds: { x: [50, 682], y: [592, 888], cols: 3, rows: 2, plate: [62, 581] },
  dooms: { x: [708, 1620], y: [48, 408], cols: 3, rows: 2, plate: [726, 37] },
  workshop: { x: [708, 1620], y: [446, 888], cols: 4, rows: 3, plate: [726, 434] },
}
const spot = (x: ExhibitDef): Point => {
  const r = ROOMS[x.hall]!
  return [r.x[0] + ((x.at[0] + 0.5) * (r.x[1] - r.x[0])) / r.cols, r.y[0] + ((x.at[1] + 0.6) * (r.y[1] - r.y[0])) / r.rows]
}
/** Повороты дорожки, которая обходит чужой постамент или идёт через дверь. */
const DETOUR: Partial<Record<string, readonly Point[]>> = {
  'hallMerchants>projects': [[208, 508], [696, 508], [740, 508], [740, 474], [1050, 474]],
  'hallMerchants>fundTreasury': [[208, 526], [350, 526], [350, 630], [366, 630]],
  'hallUndertakers>fundGraves': [[524, 526], [398, 526], [398, 612], [471, 612], [471, 829]],
  'fundRelics>fundCurios': [[155, 616], [577, 616]],
  'fundTools>fundNotes': [[155, 872], [577, 872]],
}
/** Путь по прямым с округлёнными углами. */
function route(from: ExhibitDef, to: ExhibitDef): string {
  const a = spot(from), b = spot(to), via = DETOUR[`${from.id}>${to.id}`] ?? (Math.abs(a[1] - b[1]) > 4 && Math.abs(a[0] - b[0]) > 4 ? [[a[0], b[1]] as const] : [])
  const p = [a, ...via, b], cut = 20
  let d = `M${p[0]![0]} ${p[0]![1]}`
  for (let i = 1; i < p.length; i++) {
    const [x, y] = p[i]!, [px, py] = p[i - 1]!, next = p[i + 1]
    if (!next) { d += `L${x} ${y}`; break }
    const la = Math.hypot(x - px, y - py) || 1, lb = Math.hypot(next[0] - x, next[1] - y) || 1, ra = Math.min(cut, la / 2), rb = Math.min(cut, lb / 2)
    d += `L${x - ((x - px) / la) * ra} ${y - ((y - py) / la) * ra}Q${x} ${y} ${x + ((next[0] - x) / lb) * rb} ${y + ((next[1] - y) / lb) * rb}`
  }
  return d
}
const svg = (tag: string, attrs: Record<string, string>) => { const el = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v); return el }

/** Что экспонат открывает в игре, картинками. */
function opens(x: ExhibitDef): HTMLElement | null {
  const o = x.opens
  if (o?.tradition) { const id = o.tradition; return h('div', { class: 'opens' }, pic(`banners/${id}`, 'opens-banner'), BUILDINGS.filter((b) => b.tradition === id).filter((_, i) => i % 3 === 0).slice(0, 3).map((b) => thumb(b.id, b.occupation)), h('p', null, `${tradition(id).name}. ${tradition(id).text}`)) }
  if (o?.doom) return h('div', { class: 'opens' }, pic(`dooms/${o.doom}`, 'opens-doom'), h('p', null, doom(o.doom).upside.replace(/\[\[([^\]|]+)\|?([^\]]*)\]\]/g, (_, a: string, b: string) => b || a)))
  if (o?.finds) return h('div', { class: 'opens' }, o.finds.map((f) => h('span', { class: 'opens-find' }, pic(`finds/${f}`), find(f).name)))
  if (o?.hill) { const hill = HILLS.find((y) => y.id === o.hill)!; return h('div', { class: 'opens' }, h('p', null, `Участков ${hill.width * hill.height}, ${plural(hill.epochs, 'эпоха', 'эпохи', 'эпох')} ${hill.epochs}. Победа принесёт ${hill.tickets} ${plural(hill.tickets, 'билет', 'билета', 'билетов')}.`)) }
  return null
}
const tickets = (n: number) => `${n} ${plural(n, 'билет', 'билета', 'билетов')}`

/** Музей: купленный экспонат стоит под светом, доступный ждёт силуэтом с ценой, дальний укрыт чехлом. */
export function museumScreen(desk: Desk): Sheet {
  const { game } = desk, carpets = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'carpets', preserveAspectRatio: 'none' })
  const floor = h('div', { class: 'floor' }), purse = h('div', { class: 'museum-tickets' })
  const el = stage('museum', carpets as unknown as Node, HALLS.map((x) => h('span', { class: 'hall-name', style: { left: `${(ROOMS[x.id]!.plate[0] / W) * 100}%`, top: `${(ROOMS[x.id]!.plate[1] / H) * 100}%` } }, x.name)), floor, purse,
    h('div', { class: 'museum-go' }, plate('leather', 'Вернуться', () => desk.back()), plate('enamel', 'Новый забег', () => desk.go('camp'))))
  tip(purse, () => ({ title: 'Билеты', text: 'Билеты дают за пройденные эпохи, победы и первые встречи с легендами и катастрофами. За них музей покупает экспонаты.' }))
  const paths = new Map<string, SVGElement>(), cells = new Map<ExhibitId, HTMLButtonElement>()

  for (const x of EXHIBITS) for (const from of x.after) {
    const d = route(exhibit(from), x), narrow = exhibit(from).hall !== x.hall, g = svg('g', { class: `carpet${narrow ? ' narrow' : ''}` })
    g.append(svg('path', { d, class: 'chalk' }), svg('path', { d, class: 'gold', pathLength: '1' }), svg('path', { d, class: 'red', pathLength: '1' }), svg('path', { d, class: 'thread', pathLength: '1' }))
    paths.set(`${from}>${x.id}`, g as SVGElement)
    carpets.append(g)
  }
  for (const x of [...EXHIBITS].sort((a, b) => spot(a)[1] - spot(b)[1])) {
    const [px, py] = spot(x)
    const cell = h('button', { class: 'exhibit', 'data-exhibit': x.id, style: { left: `${(px / W) * 100}%`, top: `${(py / H) * 100}%` } },
      h('span', { class: 'spot-light' }), pic('props/pedestal', 'pedestal'), pic(`exhibits/${x.id}`, 'exhibit-pic'), pic('props/cover', 'exhibit-cover'),
      h('span', { class: 'exhibit-price num' }, x.price, icon('ticket')), h('span', { class: 'exhibit-name' }, x.name))
    tip(cell, () => {
      const can = game.canBuyExhibit(x.id), need = x.after.filter((a) => !game.profile.exhibits.includes(a))
      return {
        title: x.name, kind: 'exhibit', body: () => h('div', null, h('p', null, x.text), opens(x)),
        foot: can === 'owned' ? 'Уже стоит в твоём музее.' : can === 'closed' ? `Сначала купи: ${need.map((a) => exhibit(a).name).join(', ')}.` : can === 'poor' ? `Стоит ${tickets(x.price)}. Не хватает ${x.price - game.profile.tickets}.` : `Нажми, чтобы купить за ${tickets(x.price)}.`,
      }
    }, 90)
    cell.addEventListener('click', () => {
      const can = game.canBuyExhibit(x.id)
      if (can === 'yes') desk.confirm(`Купить экспонат «${x.name}» за ${tickets(x.price)}?`, 'Купить', () => buy(x), cell)
      else if (can !== 'owned') { cell.classList.remove('no'); void cell.offsetWidth; cell.classList.add('no') }
    })
    cells.set(x.id, cell)
    floor.append(cell)
  }

  /** Чехол слетает, загорается лампа, дорожка тянется к тем, кто стал доступен. */
  function buy(x: ExhibitDef) {
    const cell = cells.get(x.id)!, before = new Set(EXHIBITS.filter((y) => game.canBuyExhibit(y.id) === 'closed').map((y) => y.id))
    if (!game.buyExhibit(x.id)) return
    cell.classList.add('bought')
    const opened = EXHIBITS.filter((y) => before.has(y.id) && game.canBuyExhibit(y.id) !== 'closed')
    for (const y of opened) { const c = cells.get(y.id)!; c.classList.add('uncover'); setTimeout(() => c.classList.remove('uncover'), settings.calm ? 0 : 1900) }
    setTimeout(() => cell.classList.remove('bought'), 1600)
  }
  function draw() {
    const own = game.profile.exhibits
    purse.replaceChildren(icon('ticket'), h('b', { class: 'num' }, game.profile.tickets), h('span', { class: 'sr' }, plural(game.profile.tickets, 'билет', 'билета', 'билетов')))
    for (const x of EXHIBITS) {
      const c = cells.get(x.id)!, can = game.canBuyExhibit(x.id)
      for (const s of ['owned', 'yes', 'poor', 'closed']) c.classList.toggle(s, s === can)
      c.setAttribute('aria-label', `${x.name}. ${can === 'owned' ? 'Куплено' : can === 'closed' ? 'Закрыто' : `Цена ${tickets(x.price)}`}`)
      for (const from of x.after) paths.get(`${from}>${x.id}`)!.classList.toggle('rolled', own.includes(from))
    }
  }
  draw()
  return { el, draw, closable: true }
}
