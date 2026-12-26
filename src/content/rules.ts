import type { Gift, Rarity, RuleKey } from '../core/types.ts'

/** Начальные значения правил. Их меняют находки, здания, экспонаты и ступени сложности. generations задаёт холм. */
export const RULES: Record<Exclude<RuleKey, 'generations'>, number> = {
  labor: 2,
  trays: 3,
  slots: 0,
  freeDigs: 0,
  freeMoves: 0,
  freeRefreshes: 0,
  growth: 0,
  findChoice: 0,
  diagonal: 0,
  overbuild: 0,
  giftChance: 35,
  goal: 100,
  /** Монеты за поколение, в котором остался труд. */
  laborCoins: 1,
  startCoins: 3,
  prices: 100,
  omens: 2,
  raidSides: 1,
}

/** Сколько одинаковых зданий лежит в мешке эпохи. */
export const BAG = { tradition: 4, common: 3, foreign: 3 }

/** Стена даёт силу каждому зданию вдоль своей стороны. */
export const WALL_POWER = 3
/** Набег приходит в каждом третьем поколении Средневековья. */
export const RAID_EVERY = 3
/** Больше стольких раз за поколение здание славу не приносит: без предела повторы на болоте давали миллионы. */
export const TIMES_MAX = 6
/** Прибавка на золе, в процентах славы. */
export const ASH_BONUS = 30
/** Укреплять здания трудом можно, когда до катастрофы осталось не больше стольких поколений после текущего. */
export const FORTIFY_LEFT = 1

export const PRICES = {
  find: { common: 6, rare: 9, legendary: 13 } satisfies Record<Rarity, number>,
  sell: { common: 2, rare: 3, legendary: 5 } satisfies Record<Rarity, number>,
  project: 3,
  restore: 4,
  restoreStep: 2,
  refresh: 2,
  refreshStep: 1,
}

/** Сколько находок лежит на прилавке. */
export const SHOP_FINDS = 3

/** Вес редкости, когда выпадает находка. */
export const FIND_WEIGHT: Record<Rarity, number> = { common: 60, rare: 30, legendary: 10 }
/** Раскоп даёт выбор из стольких находок, сколько эпох прошло, но не больше этого числа. */
export const DIG_CHOICE_MAX = 3
/** Монеты за раскоп, когда все находки уже выпали. */
export const DIG_EMPTY_COINS = 3

/** Монеты за эпоху: основа и по одной за каждые OVER_STEP процентов сверх цели. */
export const EPOCH_COINS = { base: 4, overStep: 20, overMax: 5 }
/** Наём: столько монет стоит первая единица труда за поколение, каждая следующая дороже на HIRE.step. */
export const HIRE = { price: 3, step: 1 }
/** Монеты за каждое поколение, которое пропустил игрок, когда сам призвал катастрофу. */
export const SUMMON_COINS = 3

/**
 * Темп журнала в секундах при скорости ×1. Ядро ставит событиям время t: следующее событие начинается через этот шаг.
 * Когда в поколении больше двадцати событий, шаги effect, score и repeat ускоряются вдвое.
 */
export const PACE = { build: 0.45, effect: 0.16, score: 0.24, repeat: 0.14, city: 0.6, raid: 1.0, doom: 2.4, bury: 0.14, settle: 1.4, finale: 0.3 }

export const TRAY_GIFTS: readonly { gift: Gift; weight: number }[] = [
  { gift: { kind: 'coins', n: 2 }, weight: 5 },
  { gift: { kind: 'labor', n: 1 }, weight: 4 },
  { gift: { kind: 'star', n: 1 }, weight: 2 },
]

export const OMEN_GIFTS: readonly { gift: Gift; weight: number }[] = [
  { gift: { kind: 'coins', n: 6 }, weight: 4 },
  { gift: { kind: 'labor', n: 3 }, weight: 3 },
  { gift: { kind: 'star', n: 1 }, weight: 3 },
  { gift: { kind: 'find', n: 2 }, weight: 3 },
]
