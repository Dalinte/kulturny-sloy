// Контракт ядра «Культурного слоя». Здесь только типы: правила словами лежат в docs/GDD.md, данные в src/content.
// Участок задаётся номером: ряд × ширина + место в ряду. Ряд 0 дальний, последний ряд ближний к зрителю.
// Обход холма всегда идёт по номерам: дальний ряд слева направо, потом следующий.

// ───────────────────────────── Метки ─────────────────────────────

export type Era = 1 | 2 | 3 | 4 | 5
export type Occupation = 'faith' | 'craft' | 'trade' | 'crown' | 'lore' | 'war' | 'food'
export type Material = 'wood' | 'clay' | 'stone' | 'metal' | 'bone' | 'gold'
/** Последние четыре приходят со второй волной. */
export type TraditionId = 'priests' | 'smiths' | 'merchants' | 'undertakers' | 'builders' | 'farmers' | 'warriors' | 'sages'
export type Rarity = 'common' | 'rare' | 'legendary'
export type Side = 'back' | 'right' | 'front' | 'left'
/** shore бывает только у Речного холма, crater появляется после метеорита. */
export type TerrainId = 'spring' | 'vein' | 'cave' | 'cliff' | 'bog' | 'shore' | 'crater'
export type DoomId = 'fire' | 'eruption' | 'flood' | 'invasion' | 'quake' | 'plague' | 'meteor'
/** Дело эпохи: дополнительный способ потратить труд. */
export type EraWork = 'wall' | 'station' | 'shaft'

// Коды содержимого это строки. Ссылки между таблицами проверяет tests/content.test.ts.
export type BuildingId = string
export type FindId = string
export type LegendId = string
export type HillId = string
export type ExhibitId = string

// ───────────────────────────── Кирпичики эффекта ─────────────────────────────
// Эффект читается как фраза: КОГДА (on), ЕСЛИ (if), НА КОГО (to, only), ЧТО ДЕЛАЕТ (do), СКОЛЬКО (n, per, each, max).
// У эффекта есть владелец: здание, руина, рельеф, легенда места или находка.
// Владелец на холме считает от своего участка. У находки участка нет: она считает от здания, на которое действует.

/** Когда срабатывает. Эффект без on действует постоянно и пересчитывается после каждой команды. */
export type Trigger =
  /** Утро: каждое завершение поколения, до подсчёта славы. */
  | 'gen'
  /** Здание владельца поставили из лотка или улучшили. Для находки: любое здание. Для легенды: здание её столбца. */
  | 'place'
  /** Над этой руиной поставили здание из лотка. */
  | 'above'
  /** Рядом с участком владельца поставили здание из лотка. Руине для этого нужно здание сверху. */
  | 'beside'
  /** Само здание владельца стало руиной: его погребли или пришла катастрофа. */
  | 'buried'
  /** Другое здание города стало руиной. Для находки: любое. */
  | 'burial'
  /** Эту руину раскопали. Для здания и находки: любую руину. */
  | 'dig'
  /** Конец забега. Срабатывает только у руин последней эпохи. */
  | 'finale'

/** На кого действует. */
export type Target =
  /**
   * Здание на участке владельца: для здания оно само, для руины то, что стоит сверху. Значение по умолчанию.
   * Для находки с on это здание, с которым связано событие.
   */
  | 'top'
  /** Соседи этого здания. */
  | 'neighbors'
  /** Остальные здания того же ряда. */
  | 'row'
  /** Все здания города, включая здание владельца. Для находки это обычная цель. */
  | 'city'
  /** Все руины столбца владельца. Для находки: все руины холма. */
  | 'ruins'
  /** Верхняя руина столбца. Для находки: верхняя руина каждого столбца. */
  | 'topRuin'

export interface Filter {
  occupation?: Occupation
  material?: Material
  tradition?: TraditionId
  /** Только предметы со звездой. */
  starred?: true
  /** Рост не меньше. */
  grown?: number
  /** true: только здания без соседей. */
  alone?: boolean
  /** Только здания на чистой земле: под ними нет руин. */
  bare?: true
  /** Совпадает с меткой здания, от которого идёт счёт. */
  same?: 'occupation' | 'material' | 'tradition'
}

/** Счётчик. Постоянные эффекты читают только метки и счётчики, а не чужую силу, поэтому порядок сложения не важен. */
export type Count =
  | {
      /**
       * top это здание столбца (1 или 0), ruins это руины столбца вместе с самим владельцем,
       * column это руины вместе со зданием сверху, hill это все руины холма, row не считает само здание.
       */
      of: 'top' | 'neighbors' | 'row' | 'city' | 'ruins' | 'column' | 'hill'
      is?: Filter
      /** Считать не предметы, а разные значения метки. */
      distinct?: 'occupation' | 'material' | 'era'
      /** Считать не предметы, а сумму их роста. */
      sum?: 'grown'
    }
  | {
      stat:
        /** Монеты у игрока. */
        | 'coins'
        /** Находки в витрине. */
        | 'finds'
        /** Руины, раскопанные за весь забег. */
        | 'dug'
        /** Номер эпохи. */
        | 'epoch'
        /** Сколько поколений осталось после текущего. В последнем поколении 0. */
        | 'left'
        /** Рост самого владельца: здания или руины, которая помнит рост здания. */
        | 'grown'
        /** Сила с таблички у здания на участке владельца, со звездой вдвое больше. */
        | 'base'
        /** Сколько эпох прошло с постройки руины. */
        | 'age'
        /** Свободные участки рядом. */
        | 'empty'
        /** Легенды места на всём холме. */
        | 'legends'
        /** Здания со станцией. */
        | 'stations'
        /** Построенные стены. */
        | 'walls'
        /** Сколько краёв холма у участка: 0, 1 или 2. */
        | 'edge'
        /** 1 в поколение набега, иначе 0. */
        | 'raid'
    }

export interface Check {
  count: Count
  min?: number
  max?: number
}

/** Что делает. */
export type Verb =
  // Постоянные. Ставятся без on.
  /** Прибавляет к силе. */
  | 'power'
  /** Прибавляет проценты славы: 25 это +25% славы. */
  | 'bonus'
  /** Здание приносит славу ещё n раз за поколение. */
  | 'repeat'
  /** Руины действуют ещё n раз. */
  | 'echo'
  /** Здание укреплено: не теряет звезду, не гибнет и не уплывает в катастрофе, приносит славу при набеге. */
  | 'fortify'
  /** Меняет правило забега на n. Какое, сказано в поле rule. */
  | 'rule'
  // Разовые. Нужен on.
  /** Здание растёт на n: сила остаётся до конца его жизни. */
  | 'grow'
  /** Приносит n славы сразу. */
  | 'glory'
  /** Приносит n монет, отрицательное число забирает. */
  | 'coins'
  /** Даёт n труда прямо сейчас. */
  | 'labor'
  /** Даёт звезду. Вторую звезду получить нельзя, n всегда 1. */
  | 'star'
  /** Даёт выбрать находку из n. */
  | 'find'
  /** Ставит станции без затрат труда. */
  | 'station'

/** Правила забега, которые можно менять числом. Начальные значения лежат в src/content/rules.ts. */
export type RuleKey =
  /** Труд за поколение. */
  | 'labor'
  /** Лотков в предложении. */
  | 'trays'
  /** Поколений в эпохе. */
  | 'generations'
  /** Мест в витрине сверх номера эпохи. */
  | 'slots'
  /** Бесплатных раскопов, переносов и обновлений за поколение. */
  | 'freeDigs'
  | 'freeMoves'
  | 'freeRefreshes'
  /** Прибавка к каждому росту. */
  | 'growth'
  /** Прибавка к выбору находок при раскопе. */
  | 'findChoice'
  /** 1: соседями считаются и участки по диагонали. */
  | 'diagonal'
  /** 1: любое здание можно ставить поверх другого. */
  | 'overbuild'
  /** Вероятность дара в лотке, в процентах. */
  | 'giftChance'
  /** Цели эпох, в процентах. */
  | 'goal'
  /** Монет за поколение, в котором остался труд. */
  | 'laborCoins'
  /** Монеты в начале забега. */
  | 'startCoins'
  /** Цены лавки, в процентах. */
  | 'prices'
  /** Предзнаменований на развилке. */
  | 'omens'
  /** Со скольких сторон идёт один набег. */
  | 'raidSides'

export interface Effect {
  on?: Trigger
  /** Все проверки должны выполниться. Считаются от владельца. */
  if?: readonly Check[]
  to?: Target
  /** Кто из целей получит действие. */
  only?: Filter
  do: Verb
  rule?: RuleKey
  n: number
  /** Итог: n × min(max, счётчик делить на each нацело). Без per итог равен n. */
  per?: Count
  each?: number
  max?: number
  /**
   * Звезда владельца удваивает n у глаголов power, bonus, grow, glory, coins.
   * true отменяет удвоение: такое число в описании написано словом.
   */
  fixed?: boolean
}

// ───────────────────────────── Содержимое ─────────────────────────────
// Тексты для игрока. {0} это n нулевого эффекта с учётом звезды и без знака, {1} первого и так далее.
// {0.each} это шаг счёта, {0.max} предел (n × max с учётом звезды), {0.grown} порог роста из only.
// {0|монету|монеты|монет} и {0.each|монету|монеты|монет} показывают число со словом в нужной форме.
// [[рост|растёт]] это термин из словаря: его раскрывает вторая подсказка.

export interface RuinDef {
  name: string
  text: string
  effects: readonly Effect[]
}

export interface BuildingDef {
  id: BuildingId
  era: Era
  /** null это общее здание: оно доступно любой паре традиций. */
  tradition: TraditionId | null
  occupation: Occupation
  material: Material
  name: string
  power: number
  text: string
  effects: readonly Effect[]
  /** Когда это здание лучший выбор. Показывает справочник. */
  best: string
  /** Погребение: здание можно ставить поверх любого другого. */
  buries?: true
  ruin: RuinDef
}

export interface FindDef {
  id: FindId
  name: string
  rarity: Rarity
  text: string
  effects: readonly Effect[]
  set?: string
  /** Какой экспонат музея открывает находку. Без поля доступна сразу. */
  from?: ExhibitId
}

export interface FindSetDef {
  id: string
  name: string
  text: string
  effects: readonly Effect[]
}

export interface LegendDef {
  id: LegendId
  name: string
  /** Что нужно собрать в столбце. */
  need: string
  text: string
  if: readonly Check[]
  effects: readonly Effect[]
}

export interface TerrainDef {
  id: TerrainId
  name: string
  text: string
  effects: readonly Effect[]
  /** Здание здесь ни с кем не соседствует, а все участки рядом считает свободными. */
  isolated?: true
}

/** Особые последствия катастрофы. Числа не нужны: правила каждого описаны в GDD. */
export type DoomTwist =
  /** На месте погибшего здания остаётся зола. */
  | 'ash'
  /** Новые руины из дерева и кости уплывают на участок вправо. */
  | 'drift'
  /** Край холма теряет звезду, половина монет пропадает, приходит чужая традиция. */
  | 'loot'
  /** Столбцы слева от трещины складываются на столбцы справа. */
  | 'fold'
  /** Дома остаются стоять проклятыми, слой в этой эпохе не образуется. */
  | 'curse'
  /** Столбец под ударом исчезает, на его месте кратер. */
  | 'crater'

export interface DoomDef {
  id: DoomId
  name: string
  /** Что случится, одной-двумя фразами. */
  text: string
  /** Чем она полезна. */
  upside: string
  /** 1: материал получает звезду, -1: теряет её, а без звезды здание гибнет. */
  stars: Partial<Record<Material, 1 | -1>>
  twist?: DoomTwist
  /** Не приходит в последнюю эпоху. */
  notLast?: true
  /** Раньше этой эпохи не приходит. */
  era?: Era
  from?: ExhibitId
}

export interface EraDef {
  era: Era
  name: string
  /** Дело эпохи и его описание. */
  work?: EraWork
  workName?: string
  workText?: string
}

export interface TraditionDef {
  id: TraditionId
  name: string
  /** Как она играет, одной фразой. */
  text: string
  from?: ExhibitId
}

export interface HillDef {
  id: HillId
  name: string
  text: string
  width: number
  height: number
  /** Сколько эпох в забеге: от Каменного века по порядку. */
  epochs: Era
  generations: number
  goals: readonly number[]
  /** Рельеф, который раскладывается случайно. */
  terrain: readonly TerrainId[]
  /** Ближний ряд целиком занимает этот рельеф. */
  front?: TerrainId
  /** Билеты за победу. */
  tickets: number
  from?: ExhibitId
}

export interface StepDef {
  step: number
  name: string
  text: string
  effects: readonly Effect[]
}

/**
 * Системы, которые открываются по одной: gifts, shop и omens после первых забегов, остальные экспонатами.
 * shop включает монеты и наём, restore и projects добавляют товары в лавку, capsule открывает капсулу времени.
 */
export type Feature = 'gifts' | 'shop' | 'omens' | 'restore' | 'projects' | 'capsule'

export interface ExhibitDef {
  id: ExhibitId
  hall: string
  name: string
  text: string
  price: number
  /** Экспонаты, без которых этот не купить. */
  after: readonly ExhibitId[]
  /** Что открывает. */
  opens?: {
    tradition?: TraditionId
    doom?: DoomId
    hill?: HillId
    finds?: readonly FindId[]
    feature?: Feature
  }
  /** Постоянные правила для всех следующих забегов. */
  effects?: readonly Effect[]
  /** Место на плане музея в клетках зала. */
  at: readonly [number, number]
}

// ───────────────────────────── Состояние забега ─────────────────────────────

export type Stream = 'terrain' | 'offer' | 'gift' | 'find' | 'shop' | 'omen' | 'doom' | 'raid'
export type RngState = [number, number, number, number]

/** Всё, что ядро должно знать о профиле и выборе игрока перед забегом. */
export interface RunConfig {
  seed: string
  hill: HillId
  /** 0 это обычная сложность. */
  step: number
  traditions: readonly [TraditionId, TraditionId]
  features: readonly Feature[]
  /** Открытые катастрофы и находки. */
  dooms: readonly DoomId[]
  finds: readonly FindId[]
  /** Купленные экспонаты с правилами. */
  exhibits: readonly ExhibitId[]
  /** Открытые традиции: из них приходят чужие проекты лавки. Без поля подходят все. */
  known?: readonly TraditionId[]
  /** Легенды, которые могут сложиться. Без поля все. Учебный забег не знает второй волны. */
  legends?: readonly LegendId[]
  /** Сценарий обучения: цели в процентах, катастрофы по эпохам и предложения первых поколений. */
  script?: { goal: number; dooms: readonly DoomId[]; offers: readonly (readonly BuildingId[])[] }
}

export interface Building {
  /** Номер предмета. Он переходит к руине, поэтому сцена находит свою модель. */
  uid: number
  id: BuildingId
  star: boolean
  grown: number
  /** Укреплено трудом игрока. Укрепление от соседей и рельефа считается отдельно: смотри Breakdown. */
  fortified: boolean
  /** В здании спрятана капсула времени: его руина получит звезду. */
  capsule: boolean
  station: boolean
  /** Дом пережил чуму: славы не приносит, но его действия продолжаются. Поверх можно строить что угодно. */
  cursed: boolean
}

export interface Ruin {
  uid: number
  id: BuildingId
  star: boolean
  /** Рост, который здание накопило при жизни. */
  grown: number
}

export interface Plot {
  terrain: TerrainId | null
  /** Зола после пожара: следующее здание здесь получает прибавку. Исчезает с новой катастрофой. */
  ash: boolean
  shaft: boolean
  /** Снизу вверх. В одной эпохе у столбца может быть несколько руин. */
  ruins: readonly Ruin[]
  building: Building | null
}

export type Gift = { kind: 'coins' | 'labor' | 'star' | 'find'; n: number }
export interface Tray { id: BuildingId; gift: Gift | null }
export interface Raid { generation: number; sides: readonly Side[] }

/** Ближайшая катастрофа со всеми подробностями: игрок видит их с начала эпохи. */
export interface DoomPlan {
  id: DoomId
  /** Метеорит: участок под ударом. */
  plot?: number
  /** Землетрясение: трещина справа от этого места в ряду. */
  crack?: number
}

export interface Omen { doom: DoomPlan; gift: Gift }

export type ShopItem =
  | { kind: 'find'; id: FindId; price: number; sold: boolean }
  /** Чужой проект: здание открытой чужой традиции попадёт в мешок следующей эпохи. */
  | { kind: 'project'; id: BuildingId; price: number; sold: boolean }
  /** Реставрация: руина получает звезду. Цена растёт с каждой покупкой. */
  | { kind: 'restore'; price: number }

export interface Shop {
  items: readonly ShopItem[]
  refreshPrice: number
  /** Сколько раз здесь обновляли прилавок и реставрировали: от этого растут цены. */
  refreshed: number
  restored: number
}

/** Находка ждёт выбора. Пока поле заполнено, доступна только команда takeFind. more: из скольких находок будет следующий выбор, 0 если его нет. */
export interface FindChoice { options: readonly FindId[]; from: 'dig' | 'gift' | 'omen' | 'effect'; more: number }

export type Phase = 'build' | 'omen' | 'shop' | 'won' | 'lost'

export interface EpochRecord {
  era: Era
  glory: number
  goal: number
  doom: DoomId
  built: number
  ruined: number
  lost: number
  /** Сколько славы эпохи добавили прежние города: руины под зданиями и легенды места. */
  heritage: number
}

export interface GameState {
  version: number
  config: RunConfig
  rng: Record<Stream, RngState>
  phase: Phase
  width: number
  height: number
  epochs: Era
  /** На развилке и в лавке это уже номер новой эпохи: витрина расширилась, руины постарели. Слава, цель и поколение ещё прошлые. */
  epoch: Era
  /** Счёт с единицы. */
  generation: number
  plots: readonly Plot[]
  /** Слава этой эпохи и цель. */
  glory: number
  goal: number
  history: readonly EpochRecord[]
  coins: number
  labor: number
  /** Использованные бесплатные действия этого поколения. */
  freeUsed: { digs: number; moves: number; refreshes: number }
  bag: readonly BuildingId[]
  trays: readonly Tray[]
  /** Здание этого поколения уже поставлено. */
  built: boolean
  doom: DoomPlan
  raids: readonly Raid[]
  walls: readonly Side[]
  finds: readonly FindId[]
  /** Находки, которые уже выпадали в этом забеге: второй раз не придут. */
  seenFinds: readonly FindId[]
  choice: FindChoice | null
  omens: readonly Omen[] | null
  /** Дар предзнаменования, который ждёт первого поколения новой эпохи. */
  omenGift: Gift | null
  shop: Shop | null
  /** Сколько раз игрок нанимал рабочих в этом поколении: от этого растёт цена. */
  hired: number
  /** Чужие здания для мешка следующей эпохи: из лавки и от нашествия. */
  foreign: readonly BuildingId[]
  /** Купленные чужие проекты: они уже есть в foreign и займут лотки в первом предложении. */
  projects: readonly BuildingId[]
  /** Капсула времени в этой эпохе уже спрятана. */
  capsuled: boolean
  dug: number
  /** Легенды места, которые собраны сейчас: ключ это номер участка. */
  legends: Readonly<Record<number, readonly LegendId[]>>
  nextUid: number
  stats: { built: number; upgraded: number; buried: number; moved: number; coins: number; legends: readonly LegendId[]; bestScore: number; /** Слава, которую добавили руины и легенды места. */ heritage: number }
}

// ───────────────────────────── Команды ─────────────────────────────

export type Command =
  | { type: 'build'; tray: number; plot: number }
  | { type: 'dig'; plot: number }
  /** index null: не брать ничего и получить монеты. replace: какую находку продать, если витрина полна. */
  | { type: 'takeFind'; index: number | null; replace?: number }
  | { type: 'sellFind'; slot: number }
  | { type: 'move'; from: number; to: number }
  | { type: 'refresh' }
  | { type: 'fortify'; plot: number }
  /** Спрятать капсулу времени: раз за эпоху, в последних двух поколениях. */
  | { type: 'capsule'; plot: number }
  /** Нанять рабочих: монеты превращаются в единицу труда. */
  | { type: 'hire' }
  | { type: 'wall'; side: Side }
  | { type: 'station'; plot: number }
  | { type: 'shaft'; plot: number }
  | { type: 'endGeneration' }
  /** Завершить поколение и сразу встретить катастрофу. Доступно, когда цель достигнута. */
  | { type: 'summon' }
  | { type: 'chooseOmen'; index: number }
  /** plot нужен только реставрации: звезду получит верхняя руина участка. */
  | { type: 'buy'; item: number; plot?: number }
  | { type: 'refreshShop' }
  | { type: 'leaveShop' }

/** Почему команда недоступна. Тексты для игрока лежат в src/content/texts.ts. */
export type Refusal =
  | 'wrongPhase' | 'chooseFindFirst' | 'alreadyBuilt' | 'plotTaken' | 'plotEmpty' | 'buildingAbove' | 'noRuin' | 'samePlace'
  | 'noLabor' | 'noCoins' | 'tooEarly' | 'alreadyDone' | 'hasStar' | 'locked' | 'showcaseFull' | 'goalNotReached' | 'sold' | 'badIndex' | 'wrongEra'

// ───────────────────────────── Журнал событий ─────────────────────────────

/** Откуда пришло действие или куда. Сцена рисует луч между двумя такими точками. */
export type Ref =
  | { at: 'building'; plot: number }
  | { at: 'ruin'; plot: number; layer: number }
  | { at: 'terrain'; plot: number }
  | { at: 'legend'; plot: number; id: LegendId }
  | { at: 'find'; slot: number }
  | { at: 'set'; id: string }
  | { at: 'wall'; side: Side }
  | { at: 'ash'; plot: number }
  | { at: 'curse'; plot: number }

/** Одна прибавка к силе или славе здания. */
export interface Part { from: Ref; verb: 'power' | 'bonus' | 'repeat'; n: number }

/** Полный расчёт одного здания. Из него складываются подсказка, керн и анимация счёта. */
export interface Breakdown {
  plot: number
  /** Сила с таблички, со звездой вдвое больше. */
  base: number
  grown: number
  parts: readonly Part[]
  power: number
  /** 100 + сумма процентов, не меньше 0. */
  percent: number
  /** Сколько раз здание приносит славу. */
  times: number
  /** Слава за один раз и за всё поколение. */
  once: number
  glory: number
  fortified: boolean
  /** Набег в конце этого поколения заберёт славу здания: glory уже 0. */
  robbed?: true
}

type Ev<T extends string, D = object> = { type: T; /** Секунды от начала журнала при скорости ×1. */ t: number } & D

export type GameEvent =
  // Стройка и труд
  | Ev<'built', { plot: number; building: Building; gift: Gift | null }>
  | Ev<'upgraded', { plot: number }>
  | Ev<'moved', { from: number; to: number }>
  | Ev<'fortified', { plot: number }>
  | Ev<'capsuled', { plot: number }>
  | Ev<'hired', { coins: number }>
  | Ev<'walled', { side: Side }>
  | Ev<'stationed', { plots: readonly number[] }>
  | Ev<'shafted', { plot: number }>
  | Ev<'laborSpent', { n: number; left: number }>
  | Ev<'laborGained', { n: number; total: number; from: Ref | null }>
  | Ev<'offered', { trays: readonly Tray[]; reason: 'generation' | 'refresh' }>
  // Руины и находки
  | Ev<'buried', { plot: number; ruin: Ruin; layer: number; reason: 'overbuilt' | 'doom' }>
  | Ev<'dug', { plot: number; ruin: Ruin }>
  | Ev<'findOffered', { options: readonly FindId[]; from: FindChoice['from'] }>
  | Ev<'findTaken', { id: FindId; slot: number }>
  | Ev<'findSold', { id: FindId; coins: number }>
  | Ev<'setCompleted', { id: string }>
  // Действия эффектов
  | Ev<'grew', { plot: number; n: number; grown: number; from: Ref }>
  | Ev<'starred', { target: Ref; from: Ref | null }>
  | Ev<'gloryGained', { n: number; total: number; from: Ref }>
  | Ev<'coinsChanged', { n: number; total: number; from: Ref | null; reason: 'effect' | 'labor' | 'gift' | 'epoch' | 'summon' | 'sale' | 'purchase' | 'hire' | 'loot' }>
  | Ev<'legendFormed', { plot: number; id: LegendId; first: boolean }>
  | Ev<'legendBroken', { plot: number; id: LegendId }>
  // Подсчёт славы
  | Ev<'generationEnded', { generation: number }>
  | Ev<'raided', { sides: readonly Side[]; robbed: readonly number[]; held: boolean }>
  | Ev<'scored', { plot: number; time: number; breakdown: Breakdown; n: number; total: number }>
  | Ev<'cityScored', { n: number; total: number }>
  | Ev<'generationStarted', { generation: number; left: number }>
  // Катастрофа
  | Ev<'doomStruck', { doom: DoomPlan; early: boolean }>
  | Ev<'buildingLost', { plot: number; uid: number; reason: 'doom' | 'swept' | 'crater' }>
  | Ev<'ruinLost', { plot: number; uid: number; reason: 'swept' | 'crater' }>
  | Ev<'drifted', { uid: number; from: number; to: number }>
  | Ev<'folded', { from: number; to: number; uids: readonly number[] }>
  | Ev<'ashed', { plot: number }>
  | Ev<'cratered', { plot: number }>
  | Ev<'cursed', { plots: readonly number[] }>
  | Ev<'foreignersCame', { tradition: TraditionId }>
  | Ev<'layerSettled', { era: Era }>
  | Ev<'finaleScored', { plot: number; layer: number; n: number; total: number }>
  // Забег
  | Ev<'epochEnded', { record: EpochRecord; passed: boolean; coins: number }>
  | Ev<'omensShown', { omens: readonly Omen[] }>
  | Ev<'shopOpened', { shop: Shop }>
  | Ev<'epochStarted', { epoch: Era; goal: number; doom: DoomPlan; raids: readonly Raid[] }>
  | Ev<'runEnded', { won: boolean; glory: number; tickets: number }>

export interface Applied {
  state: GameState
  events: readonly GameEvent[]
  /** Длина журнала в секундах при скорости ×1. */
  duration: number
}

// ───────────────────────────── Прогноз ─────────────────────────────

/** Что изменится от команды. Считает то же ядро, поэтому подсказка не врёт. */
export interface Forecast {
  /** Слава, которую город принесёт в конце этого поколения без команды и с ней: вместе с утром и набегом. Случайного в ней нет. */
  before: number
  after: number
  /** Мгновенная прибавка славы и монет от самой команды. */
  glory: number
  coins: number
  /** Здания, чья слава изменится. */
  changes: readonly { plot: number; before: number; after: number }[]
  legends: readonly { plot: number; id: LegendId; formed: boolean }[]
  /** Лучи от источников к зданию на участке команды. */
  parts: readonly Part[]
}

/** Судьба здания в катастрофе: погибнет без следа, станет руиной, станет руиной со звездой, останется проклятым домом. */
export type Fate = 'lost' | 'ruin' | 'star' | 'cursed'
export interface Aftermath {
  /** Слава, которую принесут последние слова зданий и финал забега. */
  glory: number
  /** Судьба каждого здания по номеру участка. */
  fates: Readonly<Record<number, Fate>>
}

/** Легенда, до которой не хватает немного: для подсказки в керне. */
export interface LegendHint { id: LegendId; have: number; need: number }

export interface Core {
  createRun(config: RunConfig): Applied
  /** null: команда разрешена. */
  check(state: GameState, command: Command): Refusal | null
  /** Недопустимая команда бросает ошибку: интерфейс сначала спрашивает check. */
  apply(state: GameState, command: Command): Applied
  forecast(state: GameState, command: Command): Forecast
  /** Что принесёт каждое здание, если закончить поколение сейчас: после утреннего роста и набега. */
  city(state: GameState): readonly Breakdown[]
  /** Что сделает катастрофа, если придёт в конце этого поколения. С командой: после неё. */
  aftermath(state: GameState, command?: Command): Aftermath
  hints(state: GameState, plot: number): readonly LegendHint[]
  /** Текущее значение правила со всеми поправками. */
  rule(state: GameState, key: RuleKey): number
  /** Цена действия трудом с учётом бесплатных: 0 или 1. */
  laborCost(state: GameState, action: 'dig' | 'move' | 'refresh' | 'fortify' | 'capsule' | EraWork): number
  /** Цена следующего найма в монетах. */
  hirePrice(state: GameState): number
  /** Мест в витрине сейчас. */
  slots(state: GameState): number
}

// ───────────────────────────── Профиль игрока ─────────────────────────────

export interface Profile {
  version: number
  tickets: number
  /** Купленные экспонаты. */
  exhibits: readonly ExhibitId[]
  /** Открытые записи справочника. */
  seen: { buildings: readonly BuildingId[]; ruins: readonly BuildingId[]; finds: readonly FindId[]; legends: readonly LegendId[]; dooms: readonly DoomId[] }
  runs: number
  /** Для каждого холма: пройденные ступени и лучшая слава. */
  hills: Readonly<Record<HillId, { won: boolean; step: number; best: number }>>
  /** Показанные шаги обучения. */
  guide: readonly string[]
}
