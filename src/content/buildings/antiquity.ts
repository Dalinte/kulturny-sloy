import type { BuildingDef } from '../../core/types.ts'

export const ANTIQUITY: readonly BuildingDef[] = [
  // Общие
  {
    id: 'aqueduct', era: 2, tradition: null, occupation: 'food', material: 'stone', name: 'Акведук', power: 4,
    text: 'Остальные здания ряда получают +{0} к силе.',
    effects: [{ to: 'row', do: 'power', n: 3 }],
    best: 'Ставь, когда хорошие столбцы вытянулись в один ряд.',
    ruin: { name: 'Сухое русло', text: 'Соседи здания сверху получают +{0} к силе.', effects: [{ to: 'neighbors', do: 'power', n: 3 }] },
  },
  {
    id: 'arena', era: 2, tradition: null, occupation: 'war', material: 'stone', name: 'Арена', power: 4,
    text: 'Получает +{0} к силе за каждого соседа, а соседи теряют по {1}.',
    effects: [{ do: 'power', n: 4, per: { of: 'neighbors' } }, { to: 'neighbors', do: 'power', n: -1 }],
    best: 'Ставь среди слабых домов на самый усиленный столбец.',
    ruin: { name: 'Засыпанные трибуны', text: 'Здание сверху получает +{0} к силе за каждого соседа.', effects: [{ do: 'power', n: 2, per: { of: 'neighbors' } }] },
  },
  {
    id: 'tabletLibrary', era: 2, tradition: null, occupation: 'lore', material: 'clay', name: 'Дом табличек', power: 4,
    text: 'Каждое поколение даёт ещё одну единицу [[труд|труда]].',
    effects: [{ do: 'rule', rule: 'labor', n: 1 }],
    best: 'Ставь в начале эпохи, если хочешь много копать и переносить.',
    ruin: {
      name: 'Архив табличек', text: 'Здание сверху получает +{0}% славы за каждую [[находка|находку]] в витрине.',
      effects: [{ do: 'bonus', n: 8, per: { stat: 'finds' } }],
    },
  },
  // Жрецы
  {
    id: 'temple', era: 2, tradition: 'priests', occupation: 'faith', material: 'stone', name: 'Храм', power: 3,
    text: 'Приносит славу ещё раз, если под ним есть здание веры.',
    effects: [{ if: [{ count: { of: 'ruins', is: { occupation: 'faith' } }, min: 1 }], do: 'repeat', n: 1 }],
    best: 'Ставь над тотемом или кругом камней.',
    ruin: {
      name: 'Мраморные колонны', text: 'Здание сверху получает +{0}% славы, здание веры ещё +{1}%.',
      effects: [{ do: 'bonus', n: 10 }, { only: { occupation: 'faith' }, do: 'bonus', n: 15 }],
    },
  },
  {
    id: 'oracle', era: 2, tradition: 'priests', occupation: 'faith', material: 'gold', name: 'Оракул', power: 3,
    text: 'Добавляет в предложение ещё один лоток.',
    effects: [{ do: 'rule', rule: 'trays', n: 1 }],
    best: 'Ставь в начале эпохи, когда ищешь нужное здание.',
    ruin: {
      name: 'Разбитый треножник', text: 'Здание сверху получает +{0} к силе за каждое поколение до катастрофы.',
      effects: [{ do: 'power', n: 1, per: { stat: 'left' } }],
    },
  },
  // Кузнецы
  {
    id: 'mine', era: 2, tradition: 'smiths', occupation: 'craft', material: 'stone', name: 'Рудник', power: 2,
    text: 'Каждое поколение [[рост|растёт]] на {0} за каждую руину под ним.',
    effects: [{ on: 'gen', do: 'grow', n: 1, per: { of: 'ruins' } }],
    best: 'Ставь рано на самый глубокий столбец. Через две эпохи здесь встанет фабрика.',
    ruin: {
      name: 'Старая шахта', text: 'Здание сверху получает +{0} к силе, здание ремесла ещё +{1}.',
      effects: [{ do: 'power', n: 3 }, { only: { occupation: 'craft' }, do: 'power', n: 5 }],
    },
  },
  {
    id: 'foundry', era: 2, tradition: 'smiths', occupation: 'craft', material: 'metal', name: 'Литейная', power: 3,
    text: 'Соседи каждое поколение [[рост|растут]] на {0}.',
    effects: [{ on: 'gen', to: 'neighbors', do: 'grow', n: 1 }],
    best: 'Ставь первой в середину и окружай сильными зданиями.',
    ruin: {
      name: 'Остывшая печь', text: 'Здание ремесла сверху каждое поколение [[рост|растёт]] на {0}.',
      effects: [{ on: 'gen', only: { occupation: 'craft' }, do: 'grow', n: 2 }],
    },
  },
  // Купцы
  {
    id: 'market', era: 2, tradition: 'merchants', occupation: 'trade', material: 'stone', name: 'Рынок', power: 5,
    text: 'Получает +{0} к силе за каждое разное занятие соседей.',
    effects: [{ do: 'power', n: 3, per: { of: 'neighbors', distinct: 'occupation' } }],
    best: 'Ставь между четырьмя непохожими соседями.',
    ruin: {
      name: 'Торговые ряды', text: 'Здание сверху получает +{0} к силе за каждое разное занятие соседей.',
      effects: [{ do: 'power', n: 2, per: { of: 'neighbors', distinct: 'occupation' } }],
    },
  },
  {
    id: 'amphoraStore', era: 2, tradition: 'merchants', occupation: 'trade', material: 'clay', name: 'Склад амфор', power: 5,
    text: 'Приносит {0|монету|монеты|монет}, когда рядом строят.',
    effects: [{ on: 'beside', do: 'coins', n: 2 }],
    best: 'Ставь как вклад: чем дольше амфоры лежат в земле, тем больше монет даст раскоп.',
    ruin: {
      name: 'Запечатанные амфоры', text: 'Раскопай и получи {0|монету|монеты|монет} за каждую прошедшую эпоху.',
      effects: [{ on: 'dig', do: 'coins', n: 5, per: { stat: 'age' } }],
    },
  },
  // Гробовщики
  {
    id: 'pyramid', era: 2, tradition: 'undertakers', occupation: 'crown', material: 'stone', name: 'Пирамида', power: 5, buries: true,
    text: 'При постройке приносит {0} славы за каждую руину под ней.',
    effects: [{ on: 'place', do: 'glory', n: 6, per: { of: 'ruins' } }],
    best: 'Ставь в конце эпохи на глубокий столбец, когда не хватает славы до цели.',
    ruin: { name: 'Гробница фараона', text: 'Раскопай и выбери ещё одну [[находка|находку]] из двух.', effects: [{ on: 'dig', do: 'find', n: 2 }] },
  },
  {
    id: 'embalmer', era: 2, tradition: 'undertakers', occupation: 'lore', material: 'clay', name: 'Дом бальзамировщика', power: 3,
    text: 'Его соседи [[укрепление|укреплены]].',
    effects: [{ to: 'neighbors', do: 'fortify', n: 1 }],
    best: 'Ставь в центр, когда катастрофа грозит сразу нескольким соседям.',
    ruin: {
      name: 'Мумии', text: 'Здание сверху [[укрепление|укреплено]] и получает +{1} к силе.',
      effects: [{ do: 'fortify', n: 1 }, { do: 'power', n: 3 }],
    },
  },
]
