import type { Game, HillView } from '../../app/contract.ts'
import type { GameEvent, GameState } from '../../core/types.ts'
import type { View } from '../view.ts'
import type { Piece } from './arrive.ts'

export interface Ctx {
  readonly game: Game
  readonly hill: HillView
  readonly state: GameState
  /** Состояние до команды, журнал которой сейчас идёт: здания, которых в новом уже нет. */
  readonly before: GameState
  readonly view: View
  /** Идёт подсчёт поколения или катастрофа: показ длинный, его можно пропустить. */
  readonly scoring: boolean
  /** Предмет уже на столе. false бывает только в учебном забеге, пока не пришёл его урок. */
  has(piece: Piece): boolean
}
/** Предмет стола. draw рисует его заново, event оживляет по событию журнала. */
export interface Thing {
  el: HTMLElement
  draw(c: Ctx): void
  event?(e: GameEvent, c: Ctx, skipped: boolean): void
}

/** Перезапуск короткой анимации по классу. */
export function pulse(el: Element, cls: string) {
  el.classList.remove(cls)
  void (el as HTMLElement).offsetWidth
  el.classList.add(cls)
}

/** Перерисовать содержимое, только если изменился ключ: наведение и фокус не слетают. */
export function keyed(el: HTMLElement, key: string, make: () => (Node | string)[]) {
  if (el.dataset.key === key) return
  el.dataset.key = key
  el.replaceChildren(...make())
}
