import { BAG, BUILDINGS, DOOMS, EPOCH_COINS, ERAS, FIND_WEIGHT, OMEN_GIFTS, PRICES, RAID_EVERY, SHOP_FINDS, SUMMON_COINS, TICKETS, TRAY_GIFTS, DIG_EMPTY_COINS } from '../content/index.ts'
import type { Breakdown, DoomId, DoomPlan, Era, GameState, Gift, RunConfig, ShopItem, Stream, Tray } from './types.ts'
import { chance, int, makeRng, pick, weighted, weightedMany, type RngState } from './rng.ts'
import { city } from './count.ts'
import { strike, welcomeForeigners } from './doom.ts'
import { addCoins, addLabor, morning, offerFinds, syncLegends } from './fire.ts'
import { DOOM, FIND, HILL, SIDES, emit, hasShop, left, onSide, open, rule, touch, type Draft, type World } from './world.ts'

// Ход забега: поколения, эпохи, развилка и лавка.

export const VERSION = 1
const STREAMS: readonly Stream[] = ['terrain', 'offer', 'gift', 'find', 'shop', 'omen', 'doom', 'raid']
const rng = (w: World, stream: Stream) => w.s.rng[stream] as RngState
const has = (w: World, f: RunConfig['features'][number]) => w.s.config.features.includes(f)

/** Забег до первой эпохи: рельеф разложен, катастрофа известна. */
export function emptyRun(config: RunConfig): GameState {
  const hill = HILL.get(config.hill)!, streams = Object.fromEntries(STREAMS.map((x) => [x, makeRng(config.seed, x)])) as GameState['rng']
  const plots = Array.from({ length: hill.width * hill.height }, (_, p) => ({ terrain: hill.front && p >= hill.width * (hill.height - 1) ? hill.front : null, ash: false, shaft: false, ruins: [], building: null })) as GameState['plots']
  for (const t of hill.terrain) (pick(streams.terrain, plots.filter((p) => !p.terrain)) as { terrain: typeof t }).terrain = t
  return {
    version: VERSION, config, rng: streams, phase: 'build', width: hill.width, height: hill.height, epochs: hill.epochs, epoch: 1, generation: 1, plots,
    glory: 0, goal: 0, history: [], coins: 0, labor: 0, freeUsed: { digs: 0, moves: 0, refreshes: 0 }, bag: [], trays: [], built: false, doom: { id: 'fire' }, raids: [], walls: [],
    finds: [], seenFinds: [], choice: null, omens: null, omenGift: null, shop: null, hired: 0, foreign: [], projects: [], capsuled: false, dug: 0, legends: {}, nextUid: 1,
    stats: { built: 0, upgraded: 0, buried: 0, moved: 0, coins: 0, legends: [], bestScore: 0, heritage: 0 },
  }
}

// ───────── Катастрофа новой эпохи ─────────

export function planDoom(w: World, id: DoomId): DoomPlan {
  const { twist } = DOOM.get(id)!, r = rng(w, 'doom')
  return { id, ...(twist === 'crater' && { plot: int(r, 0, w.s.plots.length - 1) }), ...(twist === 'fold' && { crack: int(r, 0, w.s.width - 2) }) }
}
/** Катастрофы, которые могут прийти в эту эпоху. */
function doomPool(w: World): DoomId[] {
  const { config, epoch, epochs } = w.s, ok = DOOMS.filter((d) => config.dooms.includes(d.id) && !(d.notLast && epoch === epochs) && epoch >= (d.era ?? 1)).map((d) => d.id)
  return ok.length ? ok : ['eruption']
}
export const nextDoom = (w: World) => planDoom(w, w.s.config.script?.dooms[w.s.epoch - 1] ?? pick(rng(w, 'omen'), doomPool(w)))

// ───────── Предложение ─────────

function fullBag(w: World, foreign: readonly string[] = []): string[] {
  const { epoch, config } = w.s
  return BUILDINGS.filter((b) => b.era === epoch).flatMap((b) => {
    const n = b.tradition === null ? BAG.common : config.traditions.includes(b.tradition) ? BAG.tradition : BAG.foreign * foreign.filter((x) => x === b.id).length
    return Array<string>(n).fill(b.id)
  })
}
export function offer(w: World, reason: 'generation' | 'refresh') {
  const s = w.s, size = rule(w, 'trays'), script = reason === 'generation' && s.epoch === 1 ? s.config.script?.offers[s.generation - 1] : undefined
  const ids: string[] = [], take = (id: string) => { ids.push(id); const i = s.bag.indexOf(id); if (i >= 0) s.bag.splice(i, 1) }
  const wanted = [...new Set([...(script ?? []), ...s.projects])]
  s.projects = []
  for (const id of wanted) if (ids.length < size) take(id)
  while (ids.length < size) {
    let rest = s.bag.filter((x) => !ids.includes(x))
    if (!rest.length) { s.bag.push(...fullBag(w)); rest = s.bag.filter((x) => !ids.includes(x)) }
    if (!rest.length) break
    take(pick(rng(w, 'offer'), rest))
  }
  const stars = s.omenGift?.kind === 'star'
  if (stars) s.omenGift = null
  const gift = (): Gift | null => (stars ? { kind: 'star', n: 1 } : script ? null : chance(rng(w, 'gift'), rule(w, 'giftChance') / 100) ? { ...weighted(rng(w, 'gift'), TRAY_GIFTS, (g) => g.weight).gift } : null)
  s.trays = ids.map((id): Tray => ({ id, gift: gift() }))
  emit(w, { type: 'offered', trays: s.trays.map((t) => ({ ...t })), reason })
}

// ───────── Поколение ─────────

function startGeneration(w: World) {
  const s = w.s
  Object.assign(s, { labor: 0, hired: 0, built: false, freeUsed: { digs: 0, moves: 0, refreshes: 0 } } satisfies Partial<Draft>)
  touch(w)
  emit(w, { type: 'generationStarted', generation: s.generation, left: left(w) })
  addLabor(w, rule(w, 'labor'))
  if (s.omenGift?.kind === 'labor') { addLabor(w, s.omenGift.n); s.omenGift = null }
  offer(w, 'generation')
}

/** Набеги известны с начала эпохи. Песочные часы добавляют поколение, поэтому список достраивается. */
export function planRaids(w: World) {
  const s = w.s
  if (ERAS[s.epoch - 1]!.work !== 'wall' || s.phase !== 'build') return
  for (let g = RAID_EVERY; g <= rule(w, 'generations'); g += RAID_EVERY)
    if (!s.raids.some((r) => r.generation === g)) s.raids.push({ generation: g, sides: weightedMany(rng(w, 'raid'), SIDES, rule(w, 'raidSides'), () => 1) })
}

/** Конец поколения до катастрофы: монета за труд, утро, набег и подсчёт. Случайного здесь нет, поэтому им же пользуется прогноз. */
export function closeGeneration(w: World): { rows: Breakdown[]; robbed: number[] } {
  const s = w.s
  if (s.labor > 0) addCoins(w, rule(w, 'laborCoins'), 'labor')
  s.labor = 0
  morning(w)
  const rows = city(w), raid = s.raids.find((r) => r.generation === s.generation)
  let robbed: number[] = []
  if (raid) {
    const open = raid.sides.filter((x) => !s.walls.includes(x))
    robbed = rows.filter((r) => r.times > 0 && !r.fortified && open.some((x) => onSide(s, r.plot, x))).map((r) => r.plot)
    emit(w, { type: 'raided', sides: [...raid.sides], robbed, held: !robbed.length })
  }
  let sum = 0
  for (const r of rows) {
    if (robbed.includes(r.plot)) continue
    for (let time = 1; time <= r.times; time++) { s.glory += r.once; sum += r.once; emit(w, { type: 'scored', plot: r.plot, time, breakdown: r, n: r.once, total: s.glory }) }
    s.stats.bestScore = Math.max(s.stats.bestScore, r.glory)
  }
  emit(w, { type: 'cityScored', n: sum, total: s.glory })
  return { rows, robbed }
}

/** Сколько славы вечеру добавили прежние города: тот же город без руин принёс бы столько-то меньше. */
function heritage(w: World, rows: readonly Breakdown[], robbed: readonly number[]): number {
  const sum = (list: readonly Breakdown[]) => list.reduce((n, r) => n + (robbed.includes(r.plot) ? 0 : r.glory), 0)
  return sum(rows) - sum(city(open({ ...w.s, plots: w.s.plots.map((p) => ({ ...p, ruins: [] })) } as unknown as GameState, false)))
}

export function endGeneration(w: World, early: boolean) {
  const s = w.s, skipped = left(w)
  emit(w, { type: 'generationEnded', generation: s.generation })
  s.trays = []
  const { rows, robbed } = closeGeneration(w)
  s.stats.heritage += heritage(w, rows, robbed)
  if (!early && skipped > 0) { s.generation++; startGeneration(w); return }
  if (early) addCoins(w, SUMMON_COINS * skipped, 'summon')
  endEpoch(w, strike(w, rows, early))
}

// ───────── Эпоха ─────────

export function startEpoch(w: World) {
  const s = w.s, { config } = s, goal = HILL.get(config.hill)!.goals[s.epoch - 1]!
  Object.assign(s, { phase: 'build', generation: 1, glory: 0, raids: [], walls: [], shop: null, omens: null, capsuled: false } satisfies Partial<Draft>)
  touch(w)
  s.goal = Math.round((goal * rule(w, 'goal') * (config.script?.goal ?? 100)) / 10000)
  s.bag = fullBag(w, s.foreign)
  s.foreign = []
  planRaids(w)
  syncLegends(w, true)
  emit(w, { type: 'epochStarted', epoch: s.epoch, goal: s.goal, doom: { ...s.doom }, raids: s.raids.map((r) => ({ ...r })) })
  startGeneration(w)
}

function endEpoch(w: World, lost: number) {
  const s = w.s, passed = s.glory >= s.goal, last = s.epoch === s.epochs, past = (key: 'built' | 'ruined' | 'heritage') => s.history.reduce((n, r) => n + r[key], 0)
  const record = { era: s.epoch, glory: s.glory, goal: s.goal, doom: s.doom.id, built: s.stats.built - past('built'), ruined: s.stats.buried - past('ruined'), lost, heritage: s.stats.heritage - past('heritage') }
  s.history.push(record)
  const coins = passed && !last && hasShop(w) ? EPOCH_COINS.base + Math.min(EPOCH_COINS.overMax, Math.floor(((s.glory - s.goal) * 100) / s.goal / EPOCH_COINS.overStep)) : 0
  if (passed && !last && DOOM.get(s.doom.id)!.twist === 'loot') welcomeForeigners(w)
  syncLegends(w, true)
  emit(w, { type: 'epochEnded', record: { ...record }, passed, coins })
  if (!passed || last) {
    s.phase = passed ? 'won' : 'lost'
    const epochs = s.history.filter((r) => r.glory >= r.goal).length
    emit(w, { type: 'runEnded', won: passed, glory: s.history.reduce((n, r) => n + r.glory, 0), tickets: epochs * TICKETS.epoch + (passed ? HILL.get(s.config.hill)!.tickets : 0) })
    return
  }
  addCoins(w, coins, 'epoch')
  s.epoch = (s.epoch + 1) as Era
  touch(w)
  if (!has(w, 'omens')) { s.doom = nextDoom(w); openShop(w); return }
  const r = rng(w, 'omen'), dooms = weightedMany(r, doomPool(w), rule(w, 'omens'), () => 1), gifts = weightedMany(r, OMEN_GIFTS, dooms.length, (g) => g.weight)
  s.phase = 'omen'
  s.omens = dooms.map((id, i) => ({ doom: planDoom(w, id), gift: { ...gifts[i]!.gift } }))
  emit(w, { type: 'omensShown', omens: s.omens.map((o) => ({ ...o })) })
}

export function chooseOmen(w: World, index: number) {
  const s = w.s, { doom, gift } = s.omens![index]!
  s.doom = doom
  s.omens = null
  if (gift.kind === 'coins') addCoins(w, gift.n, 'gift')
  else if (gift.kind === 'find') { if (!offerFinds(w, gift.n, 'omen')) addCoins(w, DIG_EMPTY_COINS, 'gift') }
  else s.omenGift = { ...gift }
  openShop(w)
}

// ───────── Лавка ─────────

const price = (w: World, base: number) => Math.max(1, Math.round((base * rule(w, 'prices')) / 100))
/** Цены зависят от находок в витрине, поэтому пересчитываются после каждой покупки. */
export function reprice(w: World) {
  const { shop } = w.s
  if (!shop) return
  for (const x of shop.items) x.price = price(w, x.kind === 'find' ? PRICES.find[FIND.get(x.id)!.rarity] : x.kind === 'project' ? PRICES.project : PRICES.restore + PRICES.restoreStep * shop.restored)
  shop.refreshPrice = price(w, PRICES.refresh + PRICES.refreshStep * shop.refreshed)
}
/** Товары на прилавке. Не купленная находка может прийти снова, но не сразу после обновления. */
export function stock(w: World) {
  const s = w.s, shop = s.shop!, r = rng(w, 'shop'), shown = shop.items.flatMap((x) => ('id' in x ? [x.id] : [])), free = s.config.finds.filter((f) => !s.seenFinds.includes(f))
  const fresh = free.filter((f) => !shown.includes(f)), finds = weightedMany(r, fresh.length >= SHOP_FINDS ? fresh : free, SHOP_FINDS, (f) => FIND_WEIGHT[FIND.get(f)!.rarity])
  const items: ShopItem[] = finds.map((id) => ({ kind: 'find', id, price: 0, sold: false }))
  if (has(w, 'projects')) {
    const { traditions, known } = s.config, list = BUILDINGS.filter((b) => b.era === s.epoch && b.tradition && !traditions.includes(b.tradition) && (!known || known.includes(b.tradition)) && !s.projects.includes(b.id))
    if (list.length) items.push({ kind: 'project', id: pick(r, list).id, price: 0, sold: false })
  }
  if (has(w, 'restore')) items.push({ kind: 'restore', price: 0 })
  shop.items = items
  reprice(w)
}
function openShop(w: World) {
  const s = w.s
  if (!hasShop(w)) { startEpoch(w); return }
  s.phase = 'shop'
  s.shop = { items: [], refreshPrice: 0, refreshed: 0, restored: 0 }
  stock(w)
  emit(w, { type: 'shopOpened', shop: { ...s.shop, items: s.shop.items.map((x) => ({ ...x })) } })
}

