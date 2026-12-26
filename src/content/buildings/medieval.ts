import type { BuildingDef } from '../../core/types.ts'

export const MEDIEVAL: readonly BuildingDef[] = [
  // Общие
  {
    id: 'castle', era: 3, tradition: null, occupation: 'crown', material: 'stone', name: 'Замок', power: 9,
    text: 'Получает +{0} к силе за каждое здание в ряду. Он и весь ряд [[укрепление|укреплены]].',
    effects: [{ do: 'power', n: 3, per: { of: 'row' } }, { do: 'fortify', n: 1 }, { to: 'row', do: 'fortify', n: 1 }],
    best: 'Ставь в тот ряд, где больше всего ценных зданий: им не страшны набеги и катастрофа.',
    ruin: { name: 'Подземелье замка', text: 'Здание сверху получает +{0} к силе за каждое здание в ряду.', effects: [{ do: 'power', n: 4, per: { of: 'row' } }] },
  },
  {
    id: 'windmill', era: 3, tradition: null, occupation: 'food', material: 'wood', name: 'Мельница', power: 4,
    text: 'Получает +{0} к силе за каждый свободный участок рядом.',
    effects: [{ do: 'power', n: 5, per: { stat: 'empty' } }],
    best: 'Ставь первой на просторе или на обрыве.',
    ruin: { name: 'Жернова', text: 'Соседи здания сверху получают +{0}% славы.', effects: [{ to: 'neighbors', do: 'bonus', n: 15 }] },
  },
  {
    id: 'alchemist', era: 3, tradition: null, occupation: 'lore', material: 'clay', name: 'Башня алхимика', power: 6,
    text: 'Получает +{0} к силе за каждый разный материал в столбце.',
    effects: [{ do: 'power', n: 4, per: { of: 'column', distinct: 'material' } }],
    best: 'Ставь на столбец, где под землёй всё разное.',
    ruin: {
      name: 'Реторты', text: 'Здание сверху получает +{0}% славы за каждый разный материал в столбце.',
      effects: [{ do: 'bonus', n: 6, per: { of: 'column', distinct: 'material' } }],
    },
  },
  // Жрецы
  {
    id: 'cathedral', era: 3, tradition: 'priests', occupation: 'faith', material: 'stone', name: 'Собор', power: 6,
    text: 'Получает +{0}% славы за каждое здание веры под ним.',
    effects: [{ do: 'bonus', n: 20, per: { of: 'ruins', is: { occupation: 'faith' } } }],
    best: 'Ставь третьим зданием веры в столбец: сразу сложится святое место.',
    ruin: {
      name: 'Крипта', text: 'Здание сверху получает +{0} к силе за каждое здание веры в столбце.',
      effects: [{ do: 'power', n: 2, per: { of: 'column', is: { occupation: 'faith' } } }],
    },
  },
  {
    id: 'monastery', era: 3, tradition: 'priests', occupation: 'lore', material: 'wood', name: 'Монастырь', power: 4,
    text: 'Без соседей приносит славу ещё раз.',
    effects: [{ if: [{ count: { of: 'neighbors' }, max: 0 }], do: 'repeat', n: 1 }],
    best: 'Ставь в стороне от города, лучше всего над охотничьей тропой.',
    ruin: {
      name: 'Подвал с рукописями', text: 'Здание сверху без соседей приносит славу ещё раз.',
      effects: [{ if: [{ count: { of: 'neighbors' }, max: 0 }], do: 'repeat', n: 1 }],
    },
  },
  // Кузнецы
  {
    id: 'forge', era: 3, tradition: 'smiths', occupation: 'craft', material: 'metal', name: 'Кузница', power: 12,
    text: 'Каждое поколение [[рост|растёт]] на {0}.',
    effects: [{ on: 'gen', do: 'grow', n: 1 }],
    best: 'Ставь в первые поколения эпохи: наковальня передаст половину роста потомкам.',
    ruin: {
      name: 'Наковальня', text: 'Здание сверху получает половину [[рост|роста]], накопленного кузницей.',
      effects: [{ do: 'power', n: 1, per: { stat: 'grown' }, each: 2, fixed: true }],
    },
  },
  {
    id: 'armory', era: 3, tradition: 'smiths', occupation: 'war', material: 'metal', name: 'Оружейная', power: 11,
    text: 'Получает +{0} к силе за каждое здание из металла рядом и под ней.',
    effects: [{ do: 'power', n: 4, per: { of: 'neighbors', is: { material: 'metal' } } }, { do: 'power', n: 4, per: { of: 'ruins', is: { material: 'metal' } } }],
    best: 'Ставь рядом с кузницей над старой литейной.',
    ruin: {
      name: 'Ржавые клинки', text: 'Здание сверху получает +{0} к силе за каждое здание из металла в столбце и рядом.',
      effects: [{ do: 'power', n: 4, per: { of: 'column', is: { material: 'metal' } } }, { do: 'power', n: 4, per: { of: 'neighbors', is: { material: 'metal' } } }],
    },
  },
  // Купцы
  {
    id: 'fair', era: 3, tradition: 'merchants', occupation: 'trade', material: 'wood', name: 'Ярмарка', power: 8,
    text: 'Каждое поколение приносит {0|монету|монеты|монет} за каждое разное занятие рядом.',
    effects: [{ on: 'gen', do: 'coins', n: 1, per: { of: 'neighbors', distinct: 'occupation' } }],
    best: 'Ставь между непохожими соседями, если впереди меняльная лавка или биржа.',
    ruin: {
      name: 'Потерянные кошельки', text: 'Здание торговли сверху каждое поколение приносит {0|монету|монеты|монет}.',
      effects: [{ if: [{ count: { of: 'top', is: { occupation: 'trade' } }, min: 1 }], on: 'gen', do: 'coins', n: 2 }],
    },
  },
  {
    id: 'moneyChanger', era: 3, tradition: 'merchants', occupation: 'trade', material: 'gold', name: 'Меняльная лавка', power: 3,
    text: 'Получает +{0} к силе за каждые {0.each|монету|монеты|монет}, но не больше +{0.max}.',
    effects: [{ do: 'power', n: 1, per: { stat: 'coins' }, each: 2, max: 20 }],
    best: 'Ставь, когда в кошельке больше двадцати монет.',
    ruin: {
      name: 'Сундук менялы', text: 'Здание сверху получает +{0}% славы за каждые {0.each|монету|монеты|монет}, но не больше +{0.max}%.',
      effects: [{ do: 'bonus', n: 8, per: { stat: 'coins' }, each: 5, max: 9 }],
    },
  },
  // Гробовщики
  {
    id: 'graveyard', era: 3, tradition: 'undertakers', occupation: 'faith', material: 'stone', name: 'Кладбище', power: 5, buries: true,
    text: '[[рост|Растёт]] на {0}, когда другое здание становится руиной.',
    effects: [{ on: 'burial', do: 'grow', n: 4 }],
    best: 'Ставь в начале эпохи, а потом погребай остальные здания одно за другим.',
    ruin: {
      name: 'Старые могилы', text: 'Здание сверху получает +{0} к силе за каждые {0.each|руину|руины|руин} на холме.',
      effects: [{ do: 'power', n: 1, per: { of: 'hill' }, each: 4 }],
    },
  },
  {
    id: 'ossuary', era: 3, tradition: 'undertakers', occupation: 'faith', material: 'bone', name: 'Костница', power: 5, buries: true,
    text: 'Получает +{0}% славы за каждое здание из кости под ней.',
    effects: [{ do: 'bonus', n: 10, per: { of: 'ruins', is: { material: 'bone' } } }],
    best: 'Ставь третьим зданием из кости в столбец: сразу сложится некрополь.',
    ruin: {
      name: 'Стена черепов', text: 'Здание сверху получает +{0}% славы за каждое здание из кости в столбце.',
      effects: [{ do: 'bonus', n: 8, per: { of: 'column', is: { material: 'bone' } } }],
    },
  },
]
