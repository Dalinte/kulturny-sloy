import type { HillDef, StepDef } from '../core/types.ts'
import { second } from './wave.ts'

// Цели выверены ботами: цифры и причины в docs/BALANCE.md.
export const HILLS: readonly HillDef[] = [
  {
    id: 'knoll', name: 'Пригорок', text: 'Маленький холм и три эпохи. Здесь учатся.',
    width: 4, height: 3, epochs: 3, generations: 6, goals: [90, 225, 780],
    terrain: ['spring', 'vein'], tickets: 3,
  },
  {
    id: 'river', name: 'Речной холм', text: 'Четыре эпохи. У воды хорошо живут торговля и пища.',
    width: 5, height: 4, epochs: 4, generations: 8, goals: [160, 500, 1650, 5200],
    terrain: ['spring', 'cave', 'cliff', 'bog'], front: 'shore', tickets: 6, from: 'hillRiver',
  },
  {
    id: 'ore', name: 'Рудная гора', text: 'Пять эпох и две жилы руды. Здесь складывается вся история.',
    width: 6, height: 4, epochs: 5, generations: 8, goals: [170, 540, 1900, 5000, 22500],
    terrain: ['vein', 'vein', 'spring', 'cave', 'cliff', 'bog'], tickets: 10, from: 'hillOre',
  },
  ...second<HillDef>([
    {
      id: 'peat', name: 'Торфяной холм', text: 'Пять эпох на болоте. Торф хранит руины так хорошо, что они действуют дважды.',
      width: 5, height: 4, epochs: 5, generations: 8, goals: [160, 520, 1850, 5700, 32000],
      terrain: ['bog', 'bog', 'bog', 'bog', 'spring', 'cave'], tickets: 11, from: 'hillPeat',
    },
    {
      id: 'ridge', name: 'Скалистый гребень', text: 'Пять эпох на узком гребне. Почти каждый участок стоит у края, а на обрывах живут без соседей.',
      width: 6, height: 3, epochs: 5, generations: 8, goals: [160, 500, 1600, 4600, 22000],
      terrain: ['cliff', 'cliff', 'cliff', 'cliff', 'vein', 'cave'], tickets: 12, from: 'hillRidge',
    },
  ]),
]

/** Ступень включает все предыдущие. Открывается победой на прошлой ступени того же холма. */
export const STEPS: readonly StepDef[] = [
  { step: 1, name: 'Придирчивый смотритель', text: 'Цели эпох выше на {0}%.', effects: [{ do: 'rule', rule: 'goal', n: 6 }] },
  { step: 2, name: 'Скупые поставщики', text: 'Цели выше ещё на {0}%. Дары попадаются вдвое реже, простой труд не приносит монет.', effects: [{ do: 'rule', rule: 'goal', n: 5 }, { do: 'rule', rule: 'giftChance', n: -18 }, { do: 'rule', rule: 'laborCoins', n: -1 }] },
  { step: 3, name: 'Смутные времена', text: 'Цели выше ещё на {0}%. Набеги идут сразу с двух сторон, цены в лавке выше на {2}%.', effects: [{ do: 'rule', rule: 'goal', n: 5 }, { do: 'rule', rule: 'raidSides', n: 1 }, { do: 'rule', rule: 'prices', n: 25 }] },
  { step: 4, name: 'Воля неба', text: 'Цели выше ещё на {0}%. На развилке одним предзнаменованием меньше.', effects: [{ do: 'rule', rule: 'goal', n: 5 }, { do: 'rule', rule: 'omens', n: -1 }] },
  { step: 5, name: 'Суд истории', text: 'Цели выше ещё на {0}%. Витрина вмещает на одну [[находка|находку]] меньше.', effects: [{ do: 'rule', rule: 'goal', n: 9 }, { do: 'rule', rule: 'slots', n: -1 }] },
]
