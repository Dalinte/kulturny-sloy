import type { BuildingDef } from '../../core/types.ts'

export const STONE: readonly BuildingDef[] = [
  // Общие
  {
    id: 'campfire', era: 1, tradition: null, occupation: 'food', material: 'wood', name: 'Костёр', power: 2,
    text: 'Соседи получают +{0} к силе.',
    effects: [{ to: 'neighbors', do: 'power', n: 1 }],
    best: 'Ставь в середину будущей стоянки, где у него будет четыре соседа.',
    ruin: { name: 'Старое кострище', text: 'Здание сверху получает +{0} к силе.', effects: [{ do: 'power', n: 3 }] },
  },
  {
    id: 'huntersCamp', era: 1, tradition: null, occupation: 'war', material: 'bone', name: 'Стан охотников', power: 3,
    text: 'Получает +{0} к силе за каждый свободный участок рядом.',
    effects: [{ do: 'power', n: 1, per: { stat: 'empty' } }],
    best: 'Ставь первым или в стороне от города, где вокруг пусто.',
    ruin: {
      name: 'Охотничья тропа', text: 'Здание сверху получает +{0}% славы, если у него нет соседей.',
      effects: [{ if: [{ count: { of: 'neighbors' }, max: 0 }], do: 'bonus', n: 30 }],
    },
  },
  {
    id: 'paintedCave', era: 1, tradition: null, occupation: 'lore', material: 'stone', name: 'Расписная пещера', power: 4,
    text: 'Получает +{0} к силе за каждое разное занятие соседей.',
    effects: [{ do: 'power', n: 2, per: { of: 'neighbors', distinct: 'occupation' } }],
    best: 'Ставь в столбец, который собираешься растить все эпохи: рисунки усиливает каждая новая руина.',
    ruin: {
      name: 'Наскальные рисунки', text: 'Здание сверху получает +{0}% славы за каждую руину в столбце.',
      effects: [{ do: 'bonus', n: 8, per: { of: 'ruins' } }],
    },
  },
  // Жрецы
  {
    id: 'totem', era: 1, tradition: 'priests', occupation: 'faith', material: 'wood', name: 'Тотем', power: 3,
    text: 'Получает +{0} к силе за каждого соседа.',
    effects: [{ do: 'power', n: 1, per: { of: 'neighbors' } }],
    best: 'Ставь там, где в Древности вырастет храм: идол усиливает только здания веры.',
    ruin: { name: 'Упавший идол', text: 'Здание веры сверху получает +{0} к силе.', effects: [{ only: { occupation: 'faith' }, do: 'power', n: 5 }] },
  },
  {
    id: 'stoneCircle', era: 1, tradition: 'priests', occupation: 'faith', material: 'stone', name: 'Круг камней', power: 3,
    text: 'В последнем поколении приносит славу ещё трижды.',
    effects: [{ if: [{ count: { stat: 'left' }, max: 0 }], do: 'repeat', n: 3 }],
    best: 'Ставь под священный столбец. Подойдёт и конец эпохи: круг успеет отработать своё за одно поколение.',
    ruin: {
      name: 'Кольцо валунов', text: 'Здание сверху получает +{0}% славы за каждое здание веры в столбце.',
      effects: [{ do: 'bonus', n: 10, per: { of: 'column', is: { occupation: 'faith' } } }],
    },
  },
  // Кузнецы
  {
    id: 'flintWorkshop', era: 1, tradition: 'smiths', occupation: 'craft', material: 'stone', name: 'Кремнёвая мастерская', power: 3,
    text: 'Каждое поколение [[рост|растёт]] на {0}.',
    effects: [{ on: 'gen', do: 'grow', n: 1 }],
    best: 'Ставь в первые поколения эпохи, чтобы она успела вырасти.',
    ruin: { name: 'Россыпь кремня', text: 'Здание сверху каждое поколение [[рост|растёт]] на {0}.', effects: [{ on: 'gen', do: 'grow', n: 1 }] },
  },
  {
    id: 'potteryPit', era: 1, tradition: 'smiths', occupation: 'craft', material: 'clay', name: 'Гончарная яма', power: 4,
    text: '[[рост|Растёт]] на {0}, когда рядом строят.',
    effects: [{ on: 'beside', do: 'grow', n: 3 }],
    best: 'Ставь рано в центр и застраивай участки вокруг. Пожар только укрепит её черепки.',
    ruin: { name: 'Гора черепков', text: 'Здание сверху [[рост|растёт]] на {0}, когда рядом строят.', effects: [{ on: 'beside', do: 'grow', n: 3 }] },
  },
  // Купцы
  {
    id: 'barterGlade', era: 1, tradition: 'merchants', occupation: 'trade', material: 'wood', name: 'Меновая поляна', power: 4,
    text: 'Каждое поколение приносит {0|монету|монеты|монет}, если рядом два разных занятия.',
    effects: [{ if: [{ count: { of: 'neighbors', distinct: 'occupation' }, min: 2 }], on: 'gen', do: 'coins', n: 2 }],
    best: 'Ставь между двумя непохожими соседями, когда копишь на лавку.',
    ruin: { name: 'Потерянный обоз', text: 'Построй сверху и получи {0|монету|монеты|монет}.', effects: [{ on: 'above', do: 'coins', n: 5 }] },
  },
  {
    id: 'shellHut', era: 1, tradition: 'merchants', occupation: 'trade', material: 'bone', name: 'Ракушечная хижина', power: 1,
    text: 'Получает +{0} к силе за каждые {0.each|монету|монеты|монет}, но не больше +{0.max}.',
    effects: [{ do: 'power', n: 1, per: { stat: 'coins' }, each: 4, max: 5 }],
    best: 'Ставь, когда собираешься копить, а не тратить.',
    ruin: {
      name: 'Горсть ракушек', text: 'Здание сверху получает +{0} к силе за каждые {0.each|монету|монеты|монет}, но не больше +{0.max}.',
      effects: [{ do: 'power', n: 1, per: { stat: 'coins' }, each: 3, max: 9 }],
    },
  },
  // Гробовщики
  {
    id: 'barrow', era: 1, tradition: 'undertakers', occupation: 'faith', material: 'bone', name: 'Курган', power: 2, buries: true,
    text: 'Получает +{0} к силе за каждую руину под ним.',
    effects: [{ do: 'power', n: 2, per: { of: 'ruins' } }],
    best: 'Ставь поверх здания, которое уже отработало своё: столбец станет глубже на эпоху раньше.',
    ruin: { name: 'Вскрытый курган', text: 'Здание сверху получает +{0} к силе за каждые {0.each|руину|руины|руин} в столбце.', effects: [{ do: 'power', n: 1, per: { of: 'ruins' }, each: 2 }] },
  },
  {
    id: 'mammothHouse', era: 1, tradition: 'undertakers', occupation: 'food', material: 'bone', name: 'Дом из мамонта', power: 3,
    text: 'Становясь руиной, приносит {0} славы.',
    effects: [{ on: 'buried', do: 'glory', n: 10 }],
    best: 'Ставь туда, где вырастет некрополь: бивни сильнее всего помогают зданиям из кости.',
    ruin: {
      name: 'Бивни мамонта', text: 'Здание сверху получает +{0} к силе, здание из кости ещё +{1}.',
      effects: [{ do: 'power', n: 2 }, { only: { material: 'bone' }, do: 'power', n: 4 }],
    },
  },
]
