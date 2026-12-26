import type { BuildingDef } from '../../core/types.ts'

// Это последняя эпоха: её руины срабатывают в финале, когда забег заканчивается.
export const ATOM: readonly BuildingDef[] = [
  // Общие
  {
    id: 'museum', era: 5, tradition: null, occupation: 'lore', material: 'stone', name: 'Музей', power: 13,
    text: 'Получает +{0}% славы за каждую [[находка|находку]] в витрине.',
    effects: [{ do: 'bonus', n: 20, per: { stat: 'finds' } }],
    best: 'Ставь, когда витрина полна.',
    ruin: { name: 'Обломки витрин', text: 'В [[финал|финале]] приносят {0} славы за каждую [[находка|находку]].', effects: [{ on: 'finale', do: 'glory', n: 25, per: { stat: 'finds' } }] },
  },
  {
    id: 'spaceport', era: 5, tradition: null, occupation: 'crown', material: 'metal', name: 'Космодром', power: 10,
    text: 'Получает +{0}% славы за каждую [[легенда места|легенду места]] на холме.',
    effects: [{ do: 'bonus', n: 11, per: { stat: 'legends' } }],
    best: 'Ставь, когда на холме собрано три легенды и больше.',
    ruin: {
      name: 'Стартовый стол', text: 'В [[финал|финале]] приносит {0} славы за каждую [[легенда места|легенду места]].',
      effects: [{ on: 'finale', do: 'glory', n: 25, per: { stat: 'legends' } }],
    },
  },
  {
    id: 'greenhouse', era: 5, tradition: null, occupation: 'food', material: 'wood', name: 'Оранжерея', power: 10,
    text: 'Соседи получают +{0} к силе за каждый свободный участок рядом с ней.',
    effects: [{ to: 'neighbors', do: 'power', n: 7, per: { stat: 'empty' } }],
    best: 'Ставь между двумя сильными зданиями, а два других участка оставь пустыми.',
    ruin: {
      name: 'Одичавший сад', text: 'В [[финал|финале]] приносит {0} славы за каждое здание пищи под землёй.',
      effects: [{ on: 'finale', do: 'glory', n: 18, per: { of: 'hill', is: { occupation: 'food' } } }],
    },
  },
  // Жрецы
  {
    id: 'tvTower', era: 5, tradition: 'priests', occupation: 'faith', material: 'metal', name: 'Телебашня', power: 11,
    text: 'Весь город получает +{0}% славы за каждое здание веры в её столбце.',
    effects: [{ to: 'city', do: 'bonus', n: 4, per: { of: 'column', is: { occupation: 'faith' } } }],
    best: 'Ставь на священный столбец в начале эпохи.',
    ruin: {
      name: 'Упавшая антенна', text: 'В [[финал|финале]] приносит {0} славы за каждое здание веры под землёй.',
      effects: [{ on: 'finale', do: 'glory', n: 12, per: { of: 'hill', is: { occupation: 'faith' } } }],
    },
  },
  {
    id: 'memorial', era: 5, tradition: 'priests', occupation: 'faith', material: 'stone', name: 'Мемориал', power: 12,
    text: 'Получает +{0}% славы за каждую звезду под ним.',
    effects: [{ do: 'bonus', n: 20, per: { of: 'ruins', is: { starred: true } } }],
    best: 'Ставь на столбец, где почти у каждой руины есть звезда.',
    ruin: {
      name: 'Плиты с именами', text: 'В [[финал|финале]] приносят {0} славы за каждую звезду в столбце.',
      effects: [{ on: 'finale', do: 'glory', n: 40, per: { of: 'ruins', is: { starred: true } } }],
    },
  },
  // Кузнецы
  {
    id: 'atomPlant', era: 5, tradition: 'smiths', occupation: 'craft', material: 'metal', name: 'Атомная станция', power: 20,
    text: 'Соседи каждое поколение [[рост|растут]] на {0}.',
    effects: [{ on: 'gen', to: 'neighbors', do: 'grow', n: 2 }],
    best: 'Ставь первой в середину: за эпоху соседи вырастут на двадцать.',
    ruin: {
      name: 'Саркофаг', text: 'В [[финал|финале]] приносит славу за весь [[рост]] на холме: по {0} за единицу.',
      effects: [{ on: 'finale', do: 'glory', n: 1, per: { of: 'hill', sum: 'grown' } }],
    },
  },
  {
    id: 'robotPlant', era: 5, tradition: 'smiths', occupation: 'craft', material: 'metal', name: 'Завод роботов', power: 18,
    text: 'Соседи, которые выросли хотя бы на {0.grown}, приносят славу ещё раз.',
    effects: [{ to: 'neighbors', only: { grown: 24 }, do: 'repeat', n: 1 }],
    best: 'Ставь рядом со зданиями на россыпи кремня и остывшей печи.',
    ruin: {
      name: 'Склад деталей', text: 'В [[финал|финале]] приносит {0} славы за каждое здание из металла под землёй.',
      effects: [{ on: 'finale', do: 'glory', n: 14, per: { of: 'hill', is: { material: 'metal' } } }],
    },
  },
  // Купцы
  {
    id: 'skyscraper', era: 5, tradition: 'merchants', occupation: 'trade', material: 'gold', name: 'Небоскрёб', power: 12,
    text: 'Получает +{0}% славы за каждые {0.each|монету|монеты|монет}, но не больше +{0.max}%.',
    effects: [{ do: 'bonus', n: 8, per: { stat: 'coins' }, each: 4, max: 25 }],
    best: 'Ставь, когда накоплено больше тридцати монет. Они ему нужны до самого конца.',
    ruin: {
      name: 'Банковское хранилище', text: 'В [[финал|финале]] приносит {0} славы за каждую монету.',
      effects: [{ on: 'finale', do: 'glory', n: 8, per: { stat: 'coins' } }],
    },
  },
  {
    id: 'mall', era: 5, tradition: 'merchants', occupation: 'trade', material: 'stone', name: 'Торговый центр', power: 13,
    text: 'Соседи получают +{0}% славы за каждое разное занятие вокруг него.',
    effects: [{ to: 'neighbors', do: 'bonus', n: 20, per: { of: 'neighbors', distinct: 'occupation' } }],
    best: 'Ставь между четырьмя непохожими сильными соседями.',
    ruin: {
      name: 'Пустая парковка', text: 'В [[финал|финале]] приносит {0} славы за каждое разное занятие под землёй.',
      effects: [{ on: 'finale', do: 'glory', n: 22, per: { of: 'hill', distinct: 'occupation' } }],
    },
  },
  // Гробовщики
  {
    id: 'cryoVault', era: 5, tradition: 'undertakers', occupation: 'lore', material: 'metal', name: 'Криохранилище', power: 11, buries: true,
    text: 'Получает +{0}% славы за каждую эпоху в столбце.',
    effects: [{ do: 'bonus', n: 25, per: { of: 'column', distinct: 'era' } }],
    best: 'Ставь на столбец, где есть руины всех эпох. Верхнюю можно добавить самому.',
    ruin: {
      name: 'Разбитые капсулы', text: 'В [[финал|финале]] приносят {0} славы за каждую руину в столбце.',
      effects: [{ on: 'finale', do: 'glory', n: 20, per: { of: 'ruins' } }],
    },
  },
  {
    id: 'bunker', era: 5, tradition: 'undertakers', occupation: 'war', material: 'stone', name: 'Бункер', power: 11, buries: true,
    text: 'Получает +{0} к силе за каждую руину под ним. Он и его соседи [[укрепление|укреплены]].',
    effects: [{ do: 'power', n: 3, per: { of: 'ruins' } }, { do: 'fortify', n: 1 }, { to: 'neighbors', do: 'fortify', n: 1 }],
    best: 'Ставь в центр в последних поколениях: укреплённые соседи доживут до финала.',
    ruin: {
      name: 'Задраенный люк', text: 'В [[финал|финале]] приносит {0} славы за каждое здание из кости под землёй.',
      effects: [{ on: 'finale', do: 'glory', n: 15, per: { of: 'hill', is: { material: 'bone' } } }],
    },
  },
]
