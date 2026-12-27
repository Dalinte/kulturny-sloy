import type { DoomPlan, EpochRecord, Ruin } from '../../core/types.ts'
import { art, icon, pic, thumb } from '../art.ts'
import { h, num, plural } from '../dom.ts'
import { GIFT_ICON, giftText } from '../hud/trays.ts'
import { TRADITION_OF, building, doom, doomPlace, doomSigns, doomTip, era, heritageText, ruinTip } from '../info.ts'
import { tip } from '../tip.ts'
import { byNumber, peek, plate, stage, type Desk, type Sheet } from './sheet.ts'

export interface EpochEnd {
  record: EpochRecord
  coins: number
  /** Руины, которые легли в слой, и здания, от которых ничего не осталось. */
  laid: readonly Ruin[]
  lost: readonly string[]
}

const ENDING: Record<string, string> = {
  fire: 'Город сгорел и стал слоем истории', eruption: 'Пепел укрыл город, и он стал слоем истории', flood: 'Вода ушла, город стал слоем истории', invasion: 'Город сдался пришельцам и стал слоем истории',
  quake: 'Земля сомкнулась, город стал слоем истории', plague: 'Город опустел, но дома остались стоять', meteor: 'Метеорит оставил от города руины и кратер',
}
/** Место удара или трещина: словами, потому что холма здесь не видно. */
const where = (d: DoomPlan, width: number) => doomPlace(d, width)?.concat(d.plot === undefined ? ', если считать слева.' : ', если считать от дальнего левого угла.')

/** Итог эпохи сверху, предзнаменования на алтаре снизу. Без развилки алтарь показывает следующую катастрофу. */
export function omensScreen(desk: Desk, end: EpochEnd, finish: () => void): Sheet {
  const { game } = desk, r = end.record, over = r.glory - r.goal
  const relic = (x: Ruin) => { const b = building(x.id), el = h('span', { class: 'relic', tabindex: '0' }, thumb(b.id, true), x.star && icon('star', 'star')); tip(el, () => ruinTip(x), 60); return el }
  /** Здания, от которых не осталось руин. */
  function gone() {
    const n = end.lost.length, el = h('div', { class: 'laid-lost', tabindex: '0' }, h('span', null, n === 1 ? `Без следа пропало здание «${building(end.lost[0]!).name}»` : n === 2 ? `Без следа пропали «${end.lost.map((id) => building(id).name).join('» и «')}»` : `Без следа пропали здания: ${n}`), end.lost.slice(0, 5).map((id) => thumb(id, false, 'lost-thumb')))
    tip(el, () => ({ title: [...new Set(end.lost.map((id) => building(id).name))].join(', '), text: 'Катастрофа отнимает звезду у зданий из своих материалов. Если звезды не было, руины не останется.' }), 60)
    return el
  }
  /** Нашествие оставило на холме чужую традицию: её здания лежат в состоянии до начала новой эпохи. */
  const guests = r.doom === 'invasion' ? game.state!.foreign.map(building).find((b) => b.tradition)?.tradition : null
  const altar = h('div', { class: 'altar' })
  const el = stage('omens',
    h('div', { class: 'ending' },
      h('h1', null, ENDING[r.doom] ?? 'Город стал слоем истории'),
      h('div', { class: 'ending-row' },
        h('span', { class: 'ending-glory' }, icon('glory'), h('b', { class: 'num' }, num(r.glory)), ` из ${num(r.goal)}`),
        over >= r.goal * 0.2 && h('span', null, `цель перевыполнена на ${Math.floor((over * 100) / r.goal)}%`),
        end.coins > 0 && h('span', { class: 'ending-coins' }, icon('coin'), h('b', { class: 'num' }, `+${end.coins}`), plural(end.coins, 'монета', 'монеты', 'монет'))),
      h('div', { class: 'ending-row small' },
        h('span', null, `${r.built} ${plural(r.built, 'постройка', 'постройки', 'построек')} за эпоху`),
        r.heritage > 0 && h('span', { class: 'ending-heritage' }, heritageText(r.heritage, r.glory)),
        guests && h('span', { class: 'ending-guests' }, pic(`banners/${guests}`), `Пришельцы остались жить. В новой эпохе встретятся здания ${TRADITION_OF[guests]}.`)),
      h('div', { class: 'laid', 'data-era': r.era, style: { '--tex': `url("${art('strata/' + r.era)}")` } },
        h('div', { class: 'laid-name' }, h('b', null, era(r.era).name), end.laid.length ? `В слой ${plural(end.laid.length, 'легла', 'легли', 'легли')} ${end.laid.length} ${plural(end.laid.length, 'руина', 'руины', 'руин')}` : r.doom === 'plague' ? 'Проклятые дома ждут новых жителей' : 'Слой остался пустым'),
        h('div', { class: 'laid-row' }, end.laid.map(relic)),
        end.lost.length > 0 && gone())),
    altar)

  function omen(d: DoomPlan, i: number | null) {
    const o = i === null ? null : game.state!.omens![i]!, info = doom(d.id), place = where(d, game.state!.width)
    const box = h(o ? 'button' : 'div', { class: `omen${o ? '' : ' fixed'}`, style: { '--i': i ?? 0 }, ...(o ? { onclick: () => void game.send({ type: 'chooseOmen', index: i! }) } : {}) },
      h('span', { class: 'omen-ring' }), pic(`dooms/${d.id}`, 'omen-doom'),
      o && h('span', { class: `omen-gift ${o.gift.kind}` }, icon(GIFT_ICON[o.gift.kind]), o.gift.kind === 'coins' || o.gift.kind === 'labor' ? h('b', { class: 'num' }, o.gift.n) : null),
      h('span', { class: 'omen-label' }, h('b', { class: 'omen-name' }, info.name), doomSigns(d.id, true, doomPlace(d, game.state!.width)), o && h('span', { class: 'omen-gift-text' }, 'Дар: ', o.gift.kind === 'star' ? 'звезда всем зданиям первых лотков' : o.gift.kind === 'labor' ? `${giftText(o.gift)} в первом поколении` : giftText(o.gift))))
    tip(box as HTMLElement, () => doomTip(d.id, place), 260)
    return box
  }
  function draw() {
    const s = game.state
    if (!s) return
    if (s.phase === 'omen' && s.omens) altar.replaceChildren(h('h2', null, `Выбери, чем закончится ${era(s.epoch).name}`), h('div', { class: 'omen-row' }, s.omens.map((o, i) => omen(o.doom, i))))
    else altar.replaceChildren(h('h2', null, `${era(s.epoch).name} закончится так`), h('div', { class: 'omen-row' }, omen(s.doom, null)), plate('enamel', s.phase === 'shop' ? 'Зайти к антиквару' : 'Начать новую эпоху', finish, { cls: 'omen-go' }))
  }
  draw()
  byNumber(el, 'button.omen')
  const choosing = game.state!.phase === 'omen'
  if (choosing) el.append(peek(() => el))
  return { el, closable: false, done: () => choosing && game.state?.phase !== 'omen' }
}
