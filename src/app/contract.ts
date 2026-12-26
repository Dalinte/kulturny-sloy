// Договор между приложением, сценой, интерфейсом и звуком. Правит только координатор.
//
// Кто что делает:
//   ядро         считает правила и отдаёт журнал событий;
//   Game         держит забег, руку игрока, отмену, профиль и сохранения (src/app/game.ts);
//   HillView     рисует холм, проигрывает журнал и сообщает, на что показывает мышь (src/scene/hill.ts);
//   интерфейс    рисует предметы вокруг холма и экраны, сам подписывается на Game (src/ui/index.ts);
//   звук         подписывается на Game (src/audio/index.ts).
//
// Пока Game.playing равно true, на экране показаны числа из событий журнала: в каждом есть новый итог.
// Когда журнал доигран, приходит change, и всё рисуется из state.
import type { Aftermath, Applied, Breakdown, Command, Core, Era, ExhibitId, Forecast, GameEvent, GameState, LegendHint, Profile, Ref, Refusal, RunConfig, Side } from '../core/types.ts'
import type { Place } from '../ui/tip.ts'

export type Tool = 'dig' | 'move' | 'fortify' | 'capsule' | 'wall' | 'station' | 'shaft' | 'restore'

/** Что игрок держит в руке: здание из лотка или инструмент. from это здание, которое уже взяли для переноса. */
export type Hand = { kind: 'tray'; tray: number } | { kind: 'tool'; tool: Tool; from?: number }

/** На что показывает мышь на холме. Сторона нужна только стене. */
export type Aim = { plot: number } | { side: Side }

/** Итог забега для экрана победы и поражения. */
export interface RunResult {
  won: boolean
  /** Билеты по строкам: за что и сколько. */
  tickets: readonly { reason: string; n: number }[]
  total: number
  /** Новое в профиле: ступень, рекорд, системы, которые открылись сами. */
  opened: readonly string[]
  record: boolean
}

export interface GameEvents {
  /** Состояние, рука, прицел, профиль или режим изменились. Перерисуйся из полей Game. */
  change: void
  /** Событие журнала в свой момент. skipped: игрок пропустил показ, анимация не нужна, число нужно. */
  journal: { event: GameEvent; skipped: boolean }
  /** Команда недоступна. Текст лежит в REFUSALS. */
  refused: { reason: Refusal; command: Command }
  /** Действие игрока для обучения: имена лежат в GUIDE (until). */
  did: string
  /** Забег закончен, журнал доигран. */
  finished: RunResult
}

export interface Game {
  readonly core: Core
  /** null: забега нет, на экране музей. */
  readonly state: GameState | null
  readonly profile: Profile
  readonly hand: Hand | null
  readonly aim: Aim | null
  /** Журнал сейчас проигрывается. */
  readonly playing: boolean
  readonly layersOpen: boolean
  readonly canUndo: boolean

  /** Команда, которая выполнится по щелчку: рука и прицел вместе. */
  readonly command: Command | null
  /** Почему она недоступна. */
  readonly refusal: Refusal | null
  /** Что она изменит. null, если команды нет или она недоступна. */
  readonly forecast: Forecast | null
  /** Что принесёт каждое здание, если закончить поколение сейчас. */
  readonly city: readonly Breakdown[]
  /**
   * Слава, которую добавит катастрофа, если придёт этим вечером: сейчас и после команды. В последней эпохе это финал забега, он виден всю эпоху.
   * В остальных это последние слова зданий и находки: только в последнем поколении и только если есть что добавить. Иначе null.
   */
  readonly finale: { before: number; after: number } | null
  /** Что останется от каждого здания, если катастрофа придёт этим вечером: сейчас и после команды. Ключ это номер участка. */
  readonly fates: { before: Aftermath['fates']; after: Aftermath['fates'] } | null
  /** Легенды, до которых участку под мышью не хватает немного. */
  readonly hints: readonly LegendHint[]

  on<K extends keyof GameEvents>(kind: K, listener: (payload: GameEvents[K]) => void): () => void

  /** Взять здание или инструмент. То же самое второй раз кладёт его обратно. Обновление, наём и призыв катастрофы идут через send. */
  take(hand: Hand | null): void
  /** Сцена сообщает, куда показывает мышь. */
  point(aim: Aim | null): void
  /** Щелчок по холму. */
  click(aim: Aim): void
  /** Выполнить команду, проиграть журнал, сохранить. Во время показа сначала доигрывает прошлый журнал. */
  send(command: Command): Promise<boolean>
  undo(): void
  skip(): void
  openLayers(open: boolean): void
  /** Обучению: игрок сделал то, о чём ядро не знает (прочитал керн, раздвинул слои). */
  did(action: string): void

  start(config: Omit<RunConfig, 'seed' | 'features' | 'dooms' | 'finds' | 'exhibits'> & { seed?: string }): void
  /** Продолжить сохранённый забег. */
  resume(): boolean
  readonly hasSave: boolean
  /** Сдаться: забег закончится поражением. */
  abandon(): void
  /** Выйти в музей, забег остаётся сохранённым. */
  leave(): void

  canBuyExhibit(id: ExhibitId): 'yes' | 'owned' | 'poor' | 'closed'
  buyExhibit(id: ExhibitId): boolean
  resetProfile(): void
  /** Запомнить показанные шаги обучения. Пустой список: пройти обучение заново. */
  saveGuide(seen: readonly string[]): void
}

/** Предмет холма, рядом с которым стоит подсказка. layer это слой эпохи на срезе: рядом с ним стоят подписи итогов. */
export type Spot = Ref | { at: 'plot'; plot: number } | { at: 'side'; side: Side } | { at: 'layer'; era: Era }

export interface HillView {
  /** Показать состояние сразу, без анимации. null: спокойный холм для главного экрана. */
  reset(state: GameState | null): void
  /**
   * Проиграть журнал от прошлого состояния. onEvent вызывается точно в момент события, по нему живут счётчики и звук.
   * Обещание разрешается, когда сцена совпала с applied.state.
   */
  play(before: GameState, applied: Applied, onEvent: (event: GameEvent, skipped: boolean) => void): Promise<void>
  skip(): void
  /** Рука, прицел, прогноз или слои изменились. */
  update(game: Game): void
  /** Где предмет на экране, в пикселях окна. null: его не видно. */
  place(spot: Spot): Place | null
}

export type CreateHill = (canvas: HTMLCanvasElement, game: Game) => Promise<HillView>
export type CreateUi = (root: HTMLElement, game: Game, hill: HillView) => void
export type CreateAudio = (game: Game) => void
