import { DOOMS, EXHIBITS, FINDS, FIRST_RUN, HILLS, LEGENDS, OPENS_AFTER_RUNS, STEPS, TICKETS, TRADITIONS } from '../content/index.ts'
import type { Aftermath, Breakdown, Command, Core, ExhibitId, Feature, Forecast, GameEvent, GameState, LegendHint, Profile, Refusal, RunConfig } from '../core/types.ts'
import type { Aim, Game, GameEvents, Hand, HillView, RunResult } from './contract.ts'
import { slot } from './save.ts'

// Держит забег: рука игрока, отмена, показ журнала, профиль и сохранения. Правила считает ядро.

const PROFILE = 1, RUN = 2
export const NEW_PROFILE: Profile = {
  version: PROFILE, tickets: 0, exhibits: [], runs: 0, hills: {}, guide: [],
  seen: { buildings: [], ruins: [], finds: [], legends: [], dooms: [] },
}
const FEATURE_NAMES: Partial<Record<Feature, string>> = { gifts: 'Дары в лотках', shop: 'Монеты, наём и лавка антиквара', omens: 'Выбор катастрофы на развилке' }
/** После этих команд прошлое не вернуть: открылось случайное. */
const FINAL = new Set<Command['type']>(['dig', 'takeFind', 'refresh', 'endGeneration', 'summon', 'chooseOmen', 'buy', 'refreshShop', 'leaveShop'])

const add = <T>(list: readonly T[], items: readonly T[]) => (items.every((x) => list.includes(x)) ? list : [...new Set([...list, ...items])])

/** Системы, открытые к этому моменту: сами после забегов и экспонатами. */
export function features(p: Profile): Feature[] {
  const own = (Object.entries(OPENS_AFTER_RUNS) as [Feature, number][]).filter(([, runs]) => p.runs >= runs).map(([f]) => f)
  return [...own, ...EXHIBITS.filter((x) => x.opens?.feature && p.exhibits.includes(x.id)).map((x) => x.opens!.feature!)]
}
const open = <T extends { id: string; from?: ExhibitId }>(list: readonly T[], p: Profile): T['id'][] => list.filter((x) => !x.from || p.exhibits.includes(x.from)).map((x) => x.id)

/** Забеги первой версии не знали, сколько славы добавили прежние города. */
const revive = (old: unknown, from: number): GameState | null => {
  const s = old as GameState
  return from === 1 ? { ...s, stats: { ...s.stats, heritage: 0 }, history: s.history.map((r) => ({ ...r, heritage: 0 })) } : null
}

export function createGame(core: Core, store: { hill: HillView | null }): Game & { attach(hill: HillView): void; load(state: GameState): void } {
  const profiles = slot<Profile>('sloy.profile', PROFILE), runs = slot<GameState>('sloy.run', RUN, revive), news = slot<{ run: string; legends: number; dooms: number }>('sloy.news', 1)
  const listeners = new Map<string, Set<(payload: never) => void>>()
  let profile = profiles.load() ?? NEW_PROFILE
  let state: GameState | null = null, hand: Hand | null = null, aim: Aim | null = null
  let playing = false, layersOpen = false, past: GameState[] = []
  /** Прицел, где инструмент только что сработал. Пока мышь не ушла, отказ «уже сделано» игроку не показываем. */
  let served: string | null = null
  let show: Promise<void> = Promise.resolve()
  let cache: { command: Command | null; refusal: Refusal | null; forecast: Forecast | null; city: readonly Breakdown[] | null; hints: readonly LegendHint[] | null; doom: { before: Aftermath; after: Aftermath } | null | undefined } | null = null

  const emit = <K extends keyof GameEvents>(kind: K, payload: GameEvents[K]) => { for (const l of listeners.get(kind) ?? []) (l as (p: GameEvents[K]) => void)(payload) }
  const change = () => { cache = null; store.hill?.update(game); emit('change', undefined) }
  const saveProfile = (p: Profile) => { profile = p; profiles.save(p) }

  /** Команда, которую выполнит щелчок. */
  function wanted(): Command | null {
    if (!state || !hand || !aim) return null
    if ('side' in aim) return hand.kind === 'tool' && hand.tool === 'wall' ? { type: 'wall', side: aim.side } : null
    const plot = aim.plot
    if (hand.kind === 'tray') return { type: 'build', tray: hand.tray, plot }
    if (hand.tool === 'move') return hand.from === undefined ? null : { type: 'move', from: hand.from, to: plot }
    if (hand.tool === 'restore') { const item = state.shop?.items.findIndex((x) => x.kind === 'restore') ?? -1; return item < 0 ? null : { type: 'buy', item, plot } }
    return hand.tool === 'wall' ? null : { type: hand.tool, plot }
  }
  const view = () => {
    if (!cache) {
      const command = served !== null && served === JSON.stringify(aim) ? null : wanted(), refusal = command && state ? core.check(state, command) : null
      cache = { command, refusal, forecast: command && !refusal ? core.forecast(state!, command) : null, city: null, hints: null, doom: undefined }
    }
    return cache
  }

  /** Катастрофу считаем только по просьбе: она вдвое дороже обычного прогноза. */
  function doom() {
    const v = view()
    if (v.doom === undefined) {
      const before = state?.phase === 'build' ? core.aftermath(state) : null
      v.doom = before && { before, after: v.forecast && v.command ? core.aftermath(state!, v.command) : before }
    }
    return v.doom
  }

  /** Что из события запомнит справочник. */
  function remember(e: GameEvent) {
    const s = profile.seen
    let seen = s
    if (e.type === 'built') seen = { ...s, buildings: add(s.buildings, [e.building.id]) }
    if (e.type === 'buried') seen = { ...s, ruins: add(s.ruins, [e.ruin.id]) }
    if (e.type === 'findTaken') seen = { ...s, finds: add(s.finds, [e.id]) }
    if (e.type === 'legendFormed' && !s.legends.includes(e.id)) { seen = { ...s, legends: add(s.legends, [e.id]) }; first.legends++ }
    if (e.type === 'doomStruck' && !s.dooms.includes(e.doom.id)) { seen = { ...s, dooms: add(s.dooms, [e.doom.id]) }; first.dooms++ }
    if (seen === s) return
    saveProfile({ ...profile, seen })
    if (state) news.save({ run: state.config.seed, ...first })
  }
  /** Легенды и катастрофы, встреченные впервые за этот забег: за них дают билеты. Лежат рядом с сохранением, чтобы выход из забега их не стирал. */
  let first = { legends: 0, dooms: 0 }

  function finish(s: GameState) {
    const won = s.phase === 'won', hill = HILLS.find((h) => h.id === s.config.hill)!, old = profile.hills[hill.id]
    const epochs = s.history.filter((r) => r.glory >= r.goal).length, glory = s.history.reduce((a, r) => a + r.glory, 0)
    const step = won ? s.config.step : -1, newStep = won && s.config.step > 0 && s.config.step > (old?.step ?? 0)
    const tickets = [
      { reason: 'Первый забег', n: profile.runs === 0 ? TICKETS.firstRun : 0 },
      { reason: `Пройдено эпох: ${epochs}`, n: epochs * TICKETS.epoch },
      { reason: `Новых легенд места: ${first.legends}`, n: first.legends * TICKETS.firstLegend },
      { reason: `Новых катастроф: ${first.dooms}`, n: first.dooms * TICKETS.firstDoom },
      { reason: `Победа на холме «${hill.name}»`, n: won ? hill.tickets : 0 },
      { reason: `Новая ступень: ${STEPS[s.config.step - 1]?.name ?? ''}`, n: newStep ? TICKETS.newStep : 0 },
    ].filter((x) => x.n > 0)
    const total = tickets.reduce((a, x) => a + x.n, 0), before = features(profile)
    saveProfile({
      ...profile, runs: profile.runs + 1, tickets: profile.tickets + total,
      hills: { ...profile.hills, [hill.id]: { won: won || !!old?.won, step: Math.max(old?.step ?? 0, step), best: Math.max(old?.best ?? 0, glory) } },
    })
    const opened = features(profile).filter((f) => !before.includes(f)).map((f) => FEATURE_NAMES[f] ?? f)
    if (won && !old?.won) opened.push('Ступени сложности на этом холме')
    runs.clear()
    const result: RunResult = { won, tickets, total, opened, record: glory > (old?.best ?? 0) }
    emit('finished', result)
  }

  /** Имена действий для обучения. */
  function report(command: Command, before: GameState, after: GameState) {
    const names: Partial<Record<Command['type'], string>> = { build: 'built', dig: 'dug', fortify: 'fortified', wall: 'walled', endGeneration: 'ended', chooseOmen: 'omenChosen' }
    const name = names[command.type]
    if (name) emit('did', name)
    if (['dig', 'move', 'refresh', 'fortify', 'capsule', 'wall', 'station', 'shaft'].includes(command.type)) emit('did', 'laborSpent')
    if (command.type === 'build') {
      const was = before.plots[command.plot]!, id = before.trays[command.tray]?.id
      if (was.building?.id === id) emit('did', 'upgraded')
      if (was.ruins.length || (was.building && was.building.id !== id)) emit('did', 'builtAbove')
      const x = command.plot % after.width, y = Math.floor(command.plot / after.width)
      if (after.plots.some((p, i) => p.building && Math.abs((i % after.width) - x) + Math.abs(Math.floor(i / after.width) - y) === 1)) emit('did', 'builtBeside')
    }
  }

  const game: Game & { attach(hill: HillView): void; load(state: GameState): void } = {
    core,
    get state() { return state },
    get profile() { return profile },
    get hand() { return hand },
    get aim() { return aim },
    get playing() { return playing },
    get layersOpen() { return layersOpen },
    get canUndo() { return past.length > 0 && !playing },
    get command() { return view().command },
    get refusal() { return view().refusal },
    get forecast() { return view().forecast },
    get city() { const v = view(); return (v.city ??= state ? core.city(state) : []) },
    get finale() {
      const last = !!state && state.epoch === state.epochs
      if (!state || (!last && state.generation < core.rule(state, 'generations'))) return null
      const d = doom()
      return d && (last || d.before.glory || d.after.glory) ? { before: d.before.glory, after: d.after.glory } : null
    },
    get fates() { const d = doom(); return d && { before: d.before.fates, after: d.after.fates } },
    get hints() { const v = view(); return (v.hints ??= state && aim && 'plot' in aim ? core.hints(state, aim.plot) : []) },
    get hasSave() { return runs.load() !== null },

    on(kind, listener) {
      const set = listeners.get(kind) ?? new Set()
      listeners.set(kind, set)
      set.add(listener as (p: never) => void)
      return () => set.delete(listener as (p: never) => void)
    },
    attach(hill) { store.hill = hill; hill.reset(state); change() },
    load(next) {
      const old = news.load()
      first = old && old.run === next.config.seed ? { legends: old.legends, dooms: old.dooms } : { legends: 0, dooms: 0 }
      state = next
      hand = aim = null
      past = []
      store.hill?.reset(state)
      change()
    },

    take(next) {
      const same = JSON.stringify(next) === JSON.stringify(hand)
      hand = same ? null : next
      change()
      if (hand?.kind === 'tray') emit('did', 'picked')
    },
    point(next) {
      if (JSON.stringify(next) === JSON.stringify(aim)) return
      aim = next
      served = null
      change()
    },
    click(at) {
      aim = at
      served = null
      cache = null
      if (!state || playing) { if (playing) game.skip(); return }
      // Перенос идёт в два щелчка: сначала здание, потом место.
      if (hand?.kind === 'tool' && hand.tool === 'move' && hand.from === undefined && 'plot' in at) {
        if (state.plots[at.plot]!.building) { hand = { ...hand, from: at.plot }; change() } else emit('refused', { reason: 'plotEmpty', command: { type: 'move', from: at.plot, to: at.plot } })
        return
      }
      const command = view().command
      if (command) void game.send(command)
    },

    async send(command) {
      if (!state) return false
      if (playing) { store.hill?.skip(); await show }
      const reason = core.check(state, command)
      if (reason) { emit('refused', { reason, command }); return false }
      const before = state, applied = core.apply(before, command)
      past = FINAL.has(command.type) ? [] : [...past, before]
      state = applied.state
      // Инструмент остаётся в руке, пока хватает труда. Лоток и перенос кладём обратно.
      if (command.type === 'move') hand = { kind: 'tool', tool: 'move' }
      else if (hand?.kind === 'tray' || FINAL.has(command.type) && command.type !== 'dig' && command.type !== 'buy') hand = null
      if (state.phase === 'build' || state.phase === 'omen' || state.phase === 'shop') runs.save(state)
      served = hand?.kind === 'tool' && aim ? JSON.stringify(aim) : null
      playing = true
      change()
      show = store.hill ? store.hill.play(before, applied, (event, skipped) => { remember(event); emit('journal', { event, skipped }) }) : Promise.resolve()
      await show
      playing = false
      report(command, before, applied.state)
      change()
      if (applied.state.phase === 'won' || applied.state.phase === 'lost') finish(applied.state)
      return true
    },
    undo() {
      const last = past.at(-1)
      if (!last || playing) return
      past = past.slice(0, -1)
      state = last
      hand = null
      runs.save(last)
      store.hill?.reset(state)
      change()
    },
    skip() { store.hill?.skip() },
    openLayers(value) { if (value === layersOpen) return; layersOpen = value; change(); if (value) emit('did', 'layersOpened') },
    did(action) { emit('did', action) },

    start(choice) {
      const opened = features(profile)
      // Самый первый забег идёт по сценарию обучения.
      const lesson = profile.runs === 0 && choice.hill === FIRST_RUN.hill && !profile.guide.includes('finale')
      const config: RunConfig = lesson
        ? { seed: choice.seed ?? newSeed(), ...FIRST_RUN }
        : { ...choice, seed: choice.seed ?? newSeed(), features: opened, dooms: open(DOOMS, profile), finds: open(FINDS, profile), known: open(TRADITIONS, profile), exhibits: EXHIBITS.filter((x) => x.effects && profile.exhibits.includes(x.id)).map((x) => x.id) }
      const applied = core.createRun(config)
      news.clear()
      game.load(applied.state)
      runs.save(applied.state)
      playing = true
      change()
      show = store.hill ? store.hill.play(applied.state, applied, (event, skipped) => { remember(event); emit('journal', { event, skipped }) }) : Promise.resolve()
      void show.then(() => { playing = false; change() })
    },
    resume() {
      const saved = runs.load()
      if (!saved) return false
      game.load(saved)
      return true
    },
    abandon() {
      if (!state) return
      const lost: GameState = { ...state, phase: 'lost' }
      state = lost
      change()
      finish(lost)
    },
    leave() { state = null; hand = aim = null; past = []; store.hill?.reset(null); change() },

    canBuyExhibit(id) {
      const x = EXHIBITS.find((e) => e.id === id)!
      if (profile.exhibits.includes(id)) return 'owned'
      if (!x.after.every((a) => profile.exhibits.includes(a))) return 'closed'
      return profile.tickets >= x.price ? 'yes' : 'poor'
    },
    buyExhibit(id) {
      if (game.canBuyExhibit(id) !== 'yes') return false
      const x = EXHIBITS.find((e) => e.id === id)!
      saveProfile({ ...profile, tickets: profile.tickets - x.price, exhibits: [...profile.exhibits, id] })
      change()
      emit('did', 'exhibitBought')
      return true
    },
    resetProfile() { saveProfile(NEW_PROFILE); runs.clear(); game.leave() },
    saveGuide(seen) { saveProfile({ ...profile, guide: [...seen] }) },
  }
  return game
}

/** Короткое зерно, которое можно прочитать вслух. */
function newSeed(): string {
  const abc = 'абвгдежзиклмнпрстуэюя', r = crypto.getRandomValues(new Uint8Array(6))
  return [...r].map((x) => abc[x % abc.length]).join('')
}

/** Сколько легенд всего: для справочника и экрана итога. */
export const LEGENDS_TOTAL = LEGENDS.length
