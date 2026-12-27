import { BUILDINGS, DOOMS, ERAS, EXHIBITS, FINDS, FIND_SETS, LEGENDS, MATERIALS, OCCUPATIONS, STEPS, TERRAIN, TRADITIONS, describe } from '../content/index.ts'
import type { Breakdown, BuildingDef, DoomId, DoomPlan, DoomTwist, Era, Fate, FindDef, LegendDef, Material, Part, Rarity, Ref, Ruin, TerrainId, TraditionId } from '../core/types.ts'
import { art, icon, pic, thumb } from './art.ts'
import { h, num, plural } from './dom.ts'
import { rich, termsTip, type Tip } from './tip.ts'

// Быстрый доступ к содержимому и подсказки, которые нужны и на холме, и в справочнике.
const index = <T extends { id: string }>(list: readonly T[]) => {
  const map = new Map(list.map((x) => [x.id, x]))
  return (id: string): T => map.get(id)!
}
export const building = index(BUILDINGS)
export const find = index(FINDS)
export const legend = index(LEGENDS)
export const doom = index(DOOMS)
export const terrain = index(TERRAIN)
export const tradition = index(TRADITIONS)
export const exhibit = index(EXHIBITS)
export const findSet = index(FIND_SETS)
export const era = (n: Era) => ERAS[n - 1]!

/** «Здания мудрецов». */
export const TRADITION_OF: Record<TraditionId, string> = { priests: 'жрецов', smiths: 'кузнецов', merchants: 'купцов', undertakers: 'гробовщиков', builders: 'строителей', farmers: 'землепашцев', warriors: 'воинов', sages: 'мудрецов' }

/** Насколько ступень подняла цели, вместе с прошлыми ступенями. */
const stepGoal = (step: number) => STEPS.filter((s) => s.step <= step).flatMap((s) => s.effects).reduce((a, e) => a + ('rule' in e && e.rule === 'goal' ? e.n : 0), 0)
/** «Ступень 3, «Смутные времена». Цели выше на 16%.» */
export const stepLine = (step: number) => `Ступень ${step}, «${STEPS[step - 1]!.name}». Цели выше на ${stepGoal(step)}%.`
/** Все действующие правила ступени одним списком: общий итог по целям, потом остальное с прошлых ступеней. */
export const stepRules = (step: number) => [`Цели выше на ${stepGoal(step)}%.`, ...STEPS.filter((s) => s.step <= step).map((s) => describe(s.text, s.effects).replace(/^Цели[^.]*\.\s*/, '')).filter(Boolean)]
export const stepTip = (step: number, foot?: string): Tip => ({ title: `Ступень ${step}, «${STEPS[step - 1]!.name}»`, body: (found) => h('ul', { class: 'step-rules' }, stepRules(step).map((x) => h('li', null, rich(x, found)))), foot })

export const RARITY: Record<Rarity, string> = { common: 'обычная находка', rare: 'редкая находка', legendary: 'легендарная находка' }
const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1)

/** Описание с числами, термины остаются в скобках. */
export const lifeText = (b: BuildingDef, star: boolean) => describe(b.text, b.effects, star)
export const ruinText = (b: BuildingDef, star: boolean) => describe(b.ruin.text, b.ruin.effects, star)

const starMark = (on: boolean) => on && icon('star', 'star')

/** Занятие и материал: значок и слово. */
export const tags = (b: BuildingDef) => h('div', { class: 'tags' },
  h('span', null, icon(b.occupation), OCCUPATIONS[b.occupation].name),
  h('span', null, icon(b.material), MATERIALS[b.material].name),
  b.tradition && h('span', { class: 'tag-tradition' }, tradition(b.tradition).name.toLowerCase()))

/** Обе жизни здания: сверху бумага, снизу земля его эпохи. under: false, пока новичок не знает о руинах. */
export function lives(b: BuildingDef, o: { star?: boolean; found?: Set<string>; big?: boolean; under?: boolean } = {}) {
  const star = o.star ?? false
  const all = h('div', { class: `lives${o.big ? ' big' : ''}` },
    h('div', { class: 'life life-up' },
      thumb(b.id),
      h('div', null, h('div', { class: 'life-where' }, 'Наверху', h('span', { class: 'life-power' }, 'Сила', icon('power'), b.power * (star ? 2 : 1))), h('p', null, rich(lifeText(b, star), o.found)), b.buries && h('p', { class: 'life-note' }, rich('[[погребение|Погребает]]: встаёт поверх любого здания.', o.found)))),
    o.under !== false && h('div', { class: 'life life-down', 'data-era': b.era, style: { '--tex': `url("${art('strata/' + b.era)}")` } },
      thumb(b.id, true),
      h('div', null, h('div', { class: 'life-where' }, 'Под землёй', h('span', { class: 'life-ruin' }, b.ruin.name)), h('p', null, rich(ruinText(b, star), o.found)))))
  // Слово «сила» объясняем последним: карточек терминов бывает не больше трёх.
  o.found?.add('сила')
  return all
}

/** Что катастрофа сделает со зданием. */
export const FATE: Record<Fate, { icon: string; text: string }> = {
  lost: { icon: 'ash', text: 'погибнет без следа' }, ruin: { icon: 'layers', text: 'станет руиной' }, star: { icon: 'star', text: 'станет руиной со звездой' }, cursed: { icon: 'curse', text: 'останется проклятым домом' },
}
export const fateLine = (fate: Fate) => h('p', { class: 'fate-line', 'data-fate': fate }, icon(FATE[fate].icon), h('span', null, 'Катастрофа: ', h('b', null, FATE[fate].text)))
/** Чем поможет укрепление или капсула. star: у здания уже есть звезда. */
export const fateChange = (was: Fate, will: Fate, star: boolean) => (was === 'ruin' && will === 'star' ? `Руина ${star ? 'сохранит' : 'получит'} звезду` : `${was === 'lost' ? 'Погибнет' : cap(FATE[was].text)} → ${FATE[will].text}`)

export function buildingTip(id: string, o: { star?: boolean; foot?: string; under?: boolean; fate?: Fate } = {}): Tip {
  const b = building(id)
  return { title: b.name, kind: 'building', body: (found) => h('div', null, starMark(!!o.star), tags(b), lives(b, { star: o.star, found, under: o.under }), o.fate && fateLine(o.fate)), foot: o.foot }
}

/** «Руины добавили 320 славы, это 17%». Пусто, пока руины молчат. word: рядом с числом славы её можно не называть. */
export const heritageText = (n: number, all: number, word = ' славы') => (n > 0 ? `Руины добавили ${num(n)}${word}, это ${Math.max(1, Math.round((n * 100) / Math.max(1, all)))}%` : '')

/** Что здание принесёт в конце этого поколения. */
export const yields = (row: Breakdown) => (row.robbed ? 'Этим вечером придёт набег и заберёт славу здания.' : `Сейчас приносит ${num(row.glory)} славы за поколение.`)

/** Коротко о здании, когда слои раздвинуты: столбец, лучи и суммы по слоям показывает сама сцена. */
export function buildingGlance(id: string, star: boolean, row: Breakdown | undefined, fate?: Fate): Tip {
  const b = building(id)
  return { title: b.name, kind: 'glance', terms: false, body: () => h('div', null, starMark(star), tags(b), h('p', null, rich(lifeText(b, star))), fate && fateLine(fate)), foot: row && yields(row) }
}

export function ruinTip(ruin: Ruin, foot?: string): Tip {
  const b = building(ruin.id)
  return {
    title: b.ruin.name, kind: 'ruin', era: b.era,
    body: (found) => h('div', null, starMark(ruin.star), tags(b),
      h('p', null, rich(ruinText(b, ruin.star), found)),
      ruin.grown > 0 && h('p', { class: 'dim' }, `Здание успело вырасти на ${ruin.grown}.`)),
    foot: foot ?? `${era(b.era).name}. Здесь стояло здание «${b.name}».`,
  }
}

export const findText = (f: FindDef) => describe(f.text, f.effects)
/** Текст находки уже написан на ярлыке: по наведению объясняем только термины из него и из набора. */
export const findTerms = (id: string) => { const f = find(id), set = f.set ? findSet(f.set) : null; return termsTip(`${findText(f)} ${set ? describe(set.text, set.effects) : ''}`) }
export function findTip(id: string, o: { foot?: string; owned?: readonly string[] } = {}): Tip {
  const f = find(id), set = f.set ? findSet(f.set) : null
  const have = set ? FINDS.filter((x) => x.set === set.id && o.owned?.includes(x.id)).length : 0
  return {
    title: f.name, kind: 'find',
    body: (found) => h('div', null,
      h('div', { class: `rarity ${f.rarity}` }, cap(RARITY[f.rarity])),
      h('p', null, rich(findText(f), found)),
      set && h('p', { class: 'set' }, h('b', null, `Набор «${set.name}», ${have}\u00a0из\u00a03. `), rich(describe(set.text, set.effects), found))),
    foot: o.foot,
  }
}

export const legendText = (l: LegendDef) => describe(l.text, l.effects)
export function legendTip(id: string, foot?: string): Tip {
  const l = legend(id)
  return { title: l.name, kind: 'legend', body: (found) => h('div', null, h('p', { class: 'need' }, `${l.need}.`), h('p', null, rich(legendText(l), found))), foot }
}

export const landText = (id: TerrainId) => describe(terrain(id).text, terrain(id).effects)
export const terrainTip = (id: TerrainId): Tip => ({ title: terrain(id).name, text: landText(id) })

const MATERIAL_ORDER: readonly Material[] = ['wood', 'clay', 'stone', 'metal', 'bone', 'gold']
/** Материал не заменяет здание: «здания из дерева и кости». */
const MADE_OF: Record<Material, string> = { wood: 'дерева', clay: 'глины', stone: 'камня', metal: 'металла', bone: 'кости', gold: 'золота' }
/** Какие материалы теряют звезду и какие получают. */
export function doomStars(id: DoomId) {
  const stars = doom(id).stars
  return { lose: MATERIAL_ORDER.filter((m) => stars[m] === -1), gain: MATERIAL_ORDER.filter((m) => stars[m] === 1) }
}
/** Особое последствие в несколько слов: для знака катастрофы и предзнаменования. */
const TWIST: Partial<Record<DoomTwist, string>> = {
  drift: 'Руины из дерева и кости уплывут вправо', loot: 'Здания у края без стены теряют звезду', fold: 'Левые столбцы лягут на правые', curse: 'Дома останутся проклятыми', crater: 'Один участок станет кратером',
}
/** Куда ударит метеорит и где пройдёт трещина: место известно всю эпоху. Ряды и столбцы игрок считает от дальнего левого угла. */
export const doomPlace = (d: DoomPlan, width: number) => d.plot !== undefined ? `Упадёт в ряд ${Math.floor(d.plot / width) + 1}, участок ${(d.plot % width) + 1}` : d.crack !== undefined ? `Столбец ${d.crack + 1} ляжет на столбец ${d.crack + 2}` : undefined
/** Строка значков: что катастрофа сделает с материалами. place: место удара, если оно известно. */
export function doomSigns(id: DoomId, words = false, place?: string) {
  const { lose, gain } = doomStars(id), twist = place ?? TWIST[doom(id).twist ?? 'ash']
  const row = (list: Material[], cls: string, text: string) => list.length > 0 && h('div', { class: `fate ${cls}` }, h('span', { class: 'fate-sign' }, icon('star'), cls === 'gain' ? '+' : '−'), list.map((m) => h('span', { class: 'fate-mat' }, icon(m))), words && h('span', { class: 'fate-word' }, `здания из ${list.map((m) => MADE_OF[m]).join(' и ')} ${text}`))
  return h('div', { class: 'fates' }, row(lose, 'lose', 'теряют звезду'), row(gain, 'gain', 'получают звезду'), twist && h('div', { class: 'fate-twist' }, twist))
}
export function doomTip(id: DoomId, foot?: string): Tip {
  const d = doom(id)
  return { title: d.name, kind: 'doom', body: (found) => h('div', { class: 'doom-tip' }, pic(`dooms/${id}`), h('div', null, h('p', null, rich(d.text, found)), h('p', { class: 'upside' }, rich(d.upside, found)))), foot }
}

/** Кто прибавил: для подписи под числом. */
export function refName(ref: Ref, plots: readonly { ruins: readonly Ruin[]; building: { id: string } | null; terrain: TerrainId | null }[], finds: readonly string[]): string {
  switch (ref.at) {
    case 'building': return building(plots[ref.plot]!.building?.id ?? '')?.name ?? 'Сосед'
    case 'ruin': return building(plots[ref.plot]!.ruins[ref.layer]?.id ?? '')?.ruin.name ?? 'Руина'
    case 'terrain': return plots[ref.plot]!.terrain ? terrain(plots[ref.plot]!.terrain!).name : 'Рельеф'
    case 'legend': return legend(ref.id).name
    case 'find': return find(finds[ref.slot] ?? '')?.name ?? 'Находка'
    case 'set': return `Набор «${findSet(ref.id).name}»`
    case 'wall': return 'Стена'
    case 'ash': return 'Зола'
    case 'curse': return 'Проклятие'
  }
}
/** «+5», «+30%», «ещё раз». Проклятый дом стоит без славы. */
export const partText = (p: Pick<Part, 'verb' | 'n'>) => p.verb === 'repeat' ? (p.n < 0 ? 'без славы' : p.n === 1 ? 'ещё раз' : `ещё ${p.n} ${plural(p.n, 'раз', 'раза', 'раз')}`) : `${p.n < 0 ? '−' : '+'}${Math.abs(p.n)}${p.verb === 'bonus' ? '%' : ''}`
