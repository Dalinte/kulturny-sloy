import type { HillDef, StepDef } from '../core/types.ts'

// Цели выверены на бумаге (docs/BALANCE.md), дальше их уточняют боты.
export const HILLS: readonly HillDef[] = [
  {
    id: 'knoll', name: 'Пригорок', text: 'Маленький холм и три эпохи. Здесь учатся.',
    width: 4, height: 3, epochs: 3, generations: 6, goals: [80, 170, 600],
    terrain: ['spring', 'vein'], tickets: 3,
  },
  {
    id: 'river', name: 'Речной холм', text: 'Четыре эпохи. У воды хорошо живут торговля и пища.',
    width: 5, height: 4, epochs: 4, generations: 8, goals: [160, 450, 1250, 4300],
    terrain: ['spring', 'cave', 'cliff', 'bog'], front: 'shore', tickets: 6, from: 'hillRiver',
  },
  {
    id: 'ore', name: 'Рудная гора', text: 'Пять эпох и две жилы руды. Здесь складывается вся история.',
    width: 6, height: 4, epochs: 5, generations: 8, goals: [180, 500, 1400, 3800, 15000],
    terrain: ['vein', 'vein', 'spring', 'cave', 'cliff', 'bog'], tickets: 10, from: 'hillOre',
  },
]

/** Ступень включает все предыдущие. Открывается победой на прошлой ступени того же холма. */
export const STEPS: readonly StepDef[] = [
  { step: 1, name: 'Придирчивый смотритель', text: 'Цели эпох выше на {0}%.', effects: [{ do: 'rule', rule: 'goal', n: 15 }] },
  { step: 2, name: 'Скупые поставщики', text: 'Дары в лотках попадаются вдвое реже, неистраченный труд не приносит монет.', effects: [{ do: 'rule', rule: 'giftChance', n: -18 }, { do: 'rule', rule: 'laborCoins', n: -1 }] },
  { step: 3, name: 'Смутные времена', text: 'Набеги идут сразу с двух сторон, цены в лавке выше на {1}%.', effects: [{ do: 'rule', rule: 'raidSides', n: 1 }, { do: 'rule', rule: 'prices', n: 25 }] },
  { step: 4, name: 'Воля неба', text: 'Катастрофу больше нельзя выбрать.', effects: [{ do: 'rule', rule: 'omens', n: -1 }] },
  { step: 5, name: 'Суд истории', text: 'Цели эпох выше ещё на {0}%, витрина вмещает на одну [[находка|находку]] меньше.', effects: [{ do: 'rule', rule: 'goal', n: 25 }, { do: 'rule', rule: 'slots', n: -1 }] },
]
