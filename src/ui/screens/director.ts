import type { RunResult } from '../../app/contract.ts'
import { slot } from '../../app/save.ts'
import type { EpochRecord, GameEvent, Ruin } from '../../core/types.ts'
import { building } from '../info.ts'
import type { Screens } from '../screens.ts'
import { epochScreen } from './epoch.ts'
import { findScreen } from './find.ts'
import { omensScreen, type EpochEnd } from './omens.ts'
import { resultScreen, type Best } from './result.ts'
import type { Desk, Sheet } from './sheet.ts'
import { shopScreen } from './shop.ts'

/** В состоянии забега лежит только слава лучшего здания, а имя помним здесь: перезагрузка его не стирает. */
const BEST = slot<{ run: string; best: Best }>('sloy.best', 1)

type Kind = 'ending' | 'find' | 'shop' | 'epoch' | 'result'

/**
 * Решает, какой экран забега сейчас открыт. Журнал показывает холм, экраны ждут, пока он доиграет:
 * итог эпохи → находка из дара → лавка → начало новой эпохи.
 */
export function createDirector(desk: Desk, screens: Screens) {
  const { game } = desk
  let now: { kind: Kind; sheet: Sheet } | null = null
  let ending: EpochEnd | null = null, epoch: Extract<GameEvent, { type: 'epochStarted' }> | null = null, finished: RunResult | null = null
  let laid: Ruin[] = [], lost: string[] = [], best: Best | null = null, run = ''

  /** Закрытый экран сам зовёт следующий: смотри onClose. */
  function close() { if (now) screens.close(now.sheet.el) }
  function open(kind: Kind, sheet: Sheet) {
    now = { kind, sheet }
    screens.show(sheet.el, { closable: sheet.closable ?? false, onClose: () => { sheet.onClose?.(); if (now?.sheet === sheet) { now = null; next() } } })
  }
  /** После перезагрузки журнала нет: итог собираем из состояния. */
  function restore(record: EpochRecord): EpochEnd {
    const s = game.state!
    return { record, coins: 0, laid: s.plots.flatMap((p) => p.ruins.filter((r) => building(r.id).era === record.era)), lost: [] }
  }
  function next() {
    const s = game.state
    if (now || !s || game.playing) return
    if (finished) { const r = finished; finished = null; ending = epoch = null; return open('result', resultScreen(desk, r, best)) }
    if (s.phase === 'won' || s.phase === 'lost') return
    if (!ending && s.phase === 'omen' && s.history.length && !s.choice) ending = restore(s.history.at(-1)!)
    if (ending) { const e = ending; ending = null; return open('ending', omensScreen(desk, e, () => close())) }
    if (s.choice) return open('find', findScreen(desk))
    if (s.phase === 'shop') { if (restoring()) return; return open('shop', shopScreen(desk)) }
    if (epoch) { const e = epoch; epoch = null; return open('epoch', epochScreen(e, { epochs: s.epochs, width: s.width, step: s.config.step, newcomer: game.profile.runs < 2, signs: !(s.config.script && e.epoch === 1) }, () => close())) }
  }

  game.on('journal', ({ event: e }) => {
    const s = game.state!
    fresh()
    if (e.type === 'doomStruck') { laid = []; lost = [] }
    if (e.type === 'buried' && e.reason === 'doom') laid.push(e.ruin)
    if (e.type === 'buildingLost') { const id = names.get(e.uid); if (id) lost.push(id) }
    if (e.type === 'built') names.set(e.building.uid, e.building.id)
    if (e.type === 'scored' && e.breakdown.glory > (best?.glory ?? 0)) { const id = at.get(e.plot); if (id) { best = { id, glory: e.breakdown.glory, era: s.epoch }; BEST.save({ run, best }) } }
    if (e.type === 'epochEnded') ending = { record: e.record, coins: e.coins, laid, lost }
    if (e.type === 'epochStarted') epoch = e
  })
  // Номер предмета говорит, какое здание погибло: к этому моменту в состоянии его уже нет.
  const names = new Map<number, string>(), at = new Map<number, string>()
  /** Новый забег: рекорд здания считаем заново. */
  const fresh = () => { const seed = game.state?.config.seed ?? ''; if (run === seed) return; run = seed; const old = BEST.load(); best = old?.run === seed ? old.best : null }
  const remember = () => { if (game.playing) return; fresh(); at.clear(); game.state?.plots.forEach((p, i) => { if (p.building) { names.set(p.building.uid, p.building.id); at.set(i, p.building.id) } }) }

  // Реставрация: лавка уступает место холму, после покупки возвращается.
  let restored = 0
  const restoring = () => game.state?.phase === 'shop' && game.hand?.kind === 'tool' && game.hand.tool === 'restore'

  game.on('finished', (r) => { finished = r; next() })
  game.on('change', () => {
    remember()
    if (!game.state) { ending = epoch = null; finished = null; if (now) close(); return }
    if (restoring() && !game.playing) {
      const n = game.state.shop?.restored ?? 0
      if (now?.kind === 'shop') { restored = n; close(); return }
      if (n !== restored) { restored = n; return game.take(null) }
    }
    if (now) {
      if (!game.playing && now.sheet.done?.()) close()
      else now.sheet.draw?.()
    }
    next()
  })
  return { get open() { return now !== null }, next }
}
