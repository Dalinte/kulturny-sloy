import { BUILDINGS, DOOMS, ERAS, FINDS, LEGENDS, TERMS, TERRAIN, describe } from '../../content/index.ts'
import { icon, pic, thumb } from '../art.ts'
import { h } from '../dom.ts'
import { RARITY, doom, doomSigns, find, findSet, findText, legendText, lives, tags } from '../info.ts'
import { rich } from '../tip.ts'
import { plate, stage, type Desk, type Sheet } from './sheet.ts'

interface Card { id: string; name: string; known: boolean; group?: string; face: () => Node; open: () => (Node | string | false | null | undefined)[] }
/** velvet: ящик с бархатными ячейками, вещи лежат по наборам. Имя вещи видно на карточке справа. */
interface Drawer { name: string; cols: number; velvet?: true; cards: () => Card[]; hint: string }
/** Середины ящиков на картинке шкафа, в процентах высоты. */
const DRAWERS_Y = [11.1, 20.2, 29.4, 38.6, 47.7, 56.8, 65.7, 74.5, 83.3, 91.7]
const count = (list: readonly Card[]) => `${list.filter((c) => c.known).length} из ${list.length}`

export function catalogScreen(desk: Desk): Sheet {
  const { seen } = desk.game.profile, state = desk.game.state
  // Здания и находки идущего забега игрок уже видит, поэтому они открыты и здесь.
  const near = new Set([...seen.buildings, ...(state ? [...state.trays.map((t) => t.id), ...state.plots.flatMap((p) => [...(p.building ? [p.building.id] : []), ...p.ruins.map((r) => r.id)])] : [])])
  const ruins = new Set([...seen.ruins, ...(state?.plots.flatMap((p) => p.ruins.map((r) => r.id)) ?? [])]), finds = new Set([...seen.finds, ...(state?.finds ?? [])])
  const dooms = new Set<string>([...seen.dooms, ...(state ? [state.doom.id] : [])]), legends = new Set(seen.legends)

  const drawers: Drawer[] = [
    ...ERAS.map((e): Drawer => ({
      name: e.name, cols: BUILDINGS.length > 55 ? 4 : 3, hint: 'Поставь здание хотя бы раз, и о нём появится запись.',
      cards: () => BUILDINGS.filter((b) => b.era === e.era).map((b) => ({
        id: b.id, name: b.name, known: near.has(b.id), face: () => thumb(b.id),
        open: () => [h('h2', null, b.name), tags(b), lives(b, { big: true }), h('p', { class: 'card-best' }, h('b', null, 'Когда ставить. '), b.best), !ruins.has(b.id) && h('p', { class: 'dim' }, 'Руину этого здания ты ещё не видел.')],
      })),
    })),
    { name: 'Находки', cols: 6, velvet: true, hint: 'Возьми находку из раскопа или купи её у антиквара.', cards: () => FINDS.map((f) => ({ id: f.id, name: f.name, group: f.set ? findSet(f.set).name : 'Без набора', known: finds.has(f.id), face: () => pic(`finds/${f.id}`), open: () => { const set = f.set ? findSet(f.set) : null; return [h('div', { class: 'card-pic' }, pic(`finds/${f.id}`)), h('h2', null, f.name), h('p', { class: `rarity ${f.rarity}` }, RARITY[f.rarity]), h('p', null, rich(findText(f))), set && h('p', { class: 'set' }, h('b', null, `Набор «${set.name}». `), rich(describe(set.text, set.effects)), ` В него входят: ${FINDS.filter((x) => x.set === set.id).map((x) => find(x.id).name).join(', ')}.`)] } })) },
    { name: 'Легенды места', cols: 4, hint: 'Легенда откроется, когда сложится в столбце.', cards: () => LEGENDS.map((l) => ({ id: l.id, name: l.name, known: legends.has(l.id), face: () => pic(`seals/${l.id}`), open: () => [h('div', { class: 'card-pic' }, pic(`seals/${l.id}`)), h('h2', null, l.name), h('p', { class: 'need' }, `${l.need}.`), h('p', null, rich(legendText(l)))] })) },
    { name: 'Катастрофы', cols: 4, hint: 'Переживи катастрофу, и о ней появится запись.', cards: () => DOOMS.map((d) => ({ id: d.id, name: d.name, known: dooms.has(d.id), face: () => pic(`dooms/${d.id}`), open: () => [h('div', { class: 'card-pic' }, pic(`dooms/${d.id}`)), h('h2', null, d.name), doomSigns(d.id, true), h('p', null, rich(doom(d.id).text)), h('p', { class: 'upside' }, rich(d.upside))] })) },
    { name: 'Рельеф', cols: 4, hint: '', cards: () => TERRAIN.map((t) => ({ id: t.id, name: t.name, known: true, face: () => icon(t.id), open: () => [h('div', { class: 'card-pic' }, icon(t.id)), h('h2', null, t.name), h('p', null, rich(describe(t.text, t.effects)))] })) },
    { name: 'Слова', cols: 3, hint: '', cards: () => Object.entries(TERMS).map(([id, t]) => ({ id, name: t.title, known: true, face: () => h('span', null), open: () => [h('h2', null, t.title), h('p', { class: 'word-text' }, rich(t.text))] })) },
  ]
  let at = state ? state.epoch - 1 : 0, chosen = ''
  const pad = h('div', { class: 'pad' }), card = h('div', { class: 'index-card sheet' }), column = h('nav', { class: 'drawers' })
  const title = h('header', { class: 'pad-title' }), el = stage('catalog', column, title, pad, card, plate('leather', 'Вернуться', () => desk.back(), { cls: 'catalog-back' }))

  function show(c: Card, d: Drawer) {
    chosen = c.id
    for (const b of pad.querySelectorAll('[data-id]')) b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.id === c.id))
    card.replaceChildren(...(c.known ? c.open() : [h('div', { class: 'card-pic unknown' }, c.face()), h('h2', null, 'Записи пока нет'), h('p', null, d.hint)]).filter((x): x is Node | string => !!x))
    card.classList.remove('flip')
    void card.offsetWidth
    card.classList.add('flip')
  }
  function draw() {
    column.replaceChildren(...drawers.map((d, i) => h('button', { class: 'drawer', 'aria-pressed': String(i === at), style: { top: `${DRAWERS_Y[i]}%` }, onclick: () => { at = i; chosen = ''; draw() } }, h('span', { class: 'drawer-name' }, d.name))))
    const d = drawers[at]!, cards = d.cards(), all = cards.every((c) => c.known)
    title.replaceChildren(h('h1', null, d.name), h('span', null, all ? '' : `Открыто ${count(cards)}`))
    pad.className = `pad${d.name === 'Слова' ? ' words' : ''}${d.velvet ? ' velvet' : ''}`
    pad.style.setProperty('--cols', String(d.cols))
    pad.style.setProperty('--rows', String(Math.ceil(cards.length / d.cols)))
    const mini = (c: Card, i: number) => h('button', { class: `mini${c.known ? '' : ' unknown'}`, 'data-id': c.id, style: { '--i': i }, onclick: () => show(c, d), onpointerenter: () => show(c, d), onfocus: () => show(c, d), 'aria-label': c.known ? c.name : 'Не встречалось' }, h('span', { class: 'mini-face' }, c.face()), !d.velvet && h('span', { class: 'mini-name' }, c.known ? c.name : 'Не встречалось'))
    const groups = [...new Set(cards.map((c) => c.group))]
    pad.replaceChildren(...(d.velvet ? groups.map((g) => h('section', { class: 'find-set-box' }, h('h3', null, g), h('div', null, cards.filter((c) => c.group === g).map(mini)))) : cards.map(mini)))
    show(cards.find((c) => c.id === chosen) ?? cards.find((c) => c.known) ?? cards[0]!, d)
  }
  draw()
  return { el, closable: true }
}
