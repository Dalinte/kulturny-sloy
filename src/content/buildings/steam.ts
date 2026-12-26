import type { BuildingDef } from '../../core/types.ts'

export const STEAM: readonly BuildingDef[] = [
  // Общие
  {
    id: 'railStation', era: 4, tradition: null, occupation: 'trade', material: 'metal', name: 'Вокзал', power: 8,
    text: 'При постройке ставит [[станция|станции]] себе и соседям.',
    effects: [{ on: 'place', do: 'station', n: 1 }, { on: 'place', to: 'neighbors', do: 'station', n: 1 }],
    best: 'Ставь в середину эпохи в самую гущу: одна постройка заменит четыре единицы труда.',
    ruin: { name: 'Заросшие пути', text: 'Соседи здания сверху получают +{0} к силе.', effects: [{ to: 'neighbors', do: 'power', n: 8 }] },
  },
  {
    id: 'brewery', era: 4, tradition: null, occupation: 'food', material: 'metal', name: 'Пивоварня', power: 8,
    text: 'Соседи получают +{0}% славы.',
    effects: [{ to: 'neighbors', do: 'bonus', n: 30 }],
    best: 'Ставь рядом с самыми сильными зданиями или свяжи её с ними станцией.',
    ruin: { name: 'Медные котлы', text: 'Здание сверху получает +{0}% славы за каждого соседа.', effects: [{ do: 'bonus', n: 8, per: { of: 'neighbors' } }] },
  },
  {
    id: 'university', era: 4, tradition: null, occupation: 'lore', material: 'stone', name: 'Университет', power: 7,
    text: 'Получает +{0} к силе за каждую эпоху в столбце.',
    effects: [{ do: 'power', n: 4, per: { of: 'column', distinct: 'era' } }],
    best: 'Ставь на столбец, где уцелели руины всех прошлых эпох.',
    ruin: {
      name: 'Подвалы архива', text: 'Здание сверху получает +{0}% славы за каждую эпоху в столбце.',
      effects: [{ do: 'bonus', n: 6, per: { of: 'column', distinct: 'era' } }],
    },
  },
  // Жрецы
  {
    id: 'seanceSalon', era: 4, tradition: 'priests', occupation: 'faith', material: 'wood', name: 'Спиритический салон', power: 7,
    text: 'Руины под ним действуют ещё раз.',
    effects: [{ to: 'ruins', do: 'echo', n: 1 }],
    best: 'Ставь на самый глубокий столбец холма.',
    ruin: { name: 'Круглый стол', text: 'Здание сверху получает +{0} к силе за каждую руину в столбце.', effects: [{ do: 'power', n: 2, per: { of: 'ruins' } }] },
  },
  {
    id: 'bellFoundry', era: 4, tradition: 'priests', occupation: 'craft', material: 'metal', name: 'Колокольный завод', power: 16,
    text: 'Соседи получают +{0}% славы за каждое здание веры под ним.',
    effects: [{ to: 'neighbors', do: 'bonus', n: 35, per: { of: 'ruins', is: { occupation: 'faith' } } }],
    best: 'Ставь на священный столбец, если вокруг него стоят сильные здания.',
    ruin: {
      name: 'Треснувший колокол', text: 'Здание сверху в последнем поколении приносит славу ещё дважды.',
      effects: [{ if: [{ count: { stat: 'left' }, max: 0 }], do: 'repeat', n: 2 }],
    },
  },
  // Кузнецы
  {
    id: 'blastFurnace', era: 4, tradition: 'smiths', occupation: 'craft', material: 'metal', name: 'Домна', power: 18,
    text: 'Каждое поколение все здания ремесла в городе [[рост|растут]] на {0}.',
    effects: [{ on: 'gen', to: 'city', only: { occupation: 'craft' }, do: 'grow', n: 1 }],
    best: 'Ставь первой, если в эпохе будет три здания ремесла и больше.',
    ruin: {
      name: 'Отвалы шлака', text: 'Новое здание сверху сразу [[рост|вырастает]] на {0} за каждую руину в столбце, но не больше чем на {0.max}.',
      effects: [{ on: 'above', do: 'grow', n: 2, per: { of: 'ruins' }, max: 4 }],
    },
  },
  {
    id: 'factory', era: 4, tradition: 'smiths', occupation: 'craft', material: 'stone', name: 'Фабрика', power: 16,
    text: 'Приносит славу ещё раз, если выросла хотя бы на {0.grown}.',
    effects: [{ only: { grown: 14 }, do: 'repeat', n: 1 }],
    best: 'Ставь на россыпь кремня или остывшую печь: они вырастят её сами.',
    ruin: {
      name: 'Заводские подвалы', text: 'Здание сверху приносит славу ещё раз, если выросло хотя бы на {0.grown}.',
      effects: [{ only: { grown: 20 }, do: 'repeat', n: 1 }],
    },
  },
  // Купцы
  {
    id: 'exchange', era: 4, tradition: 'merchants', occupation: 'trade', material: 'gold', name: 'Биржа', power: 13,
    text: 'Каждое поколение приносит {0|монету|монеты|монет} за каждые {0.each|накопленную|накопленные|накопленных}, но не больше {0.max}.',
    effects: [{ on: 'gen', do: 'coins', n: 1, per: { stat: 'coins' }, each: 6, max: 3 }],
    best: 'Ставь в начале эпохи, когда накоплено хотя бы двенадцать монет.',
    ruin: {
      name: 'Сейф с акциями', text: 'Здание сверху получает +{0} к силе за каждые {0.each|монету|монеты|монет}, но не больше +{0.max}.',
      effects: [{ do: 'power', n: 2, per: { stat: 'coins' }, each: 4, max: 8 }],
    },
  },
  {
    id: 'arcade', era: 4, tradition: 'merchants', occupation: 'trade', material: 'metal', name: 'Пассаж', power: 12,
    text: 'Получает +{0}% славы за каждое разное занятие в городе.',
    effects: [{ do: 'bonus', n: 15, per: { of: 'city', distinct: 'occupation' } }],
    best: 'Ставь в пёстрый город, где есть почти все семь занятий.',
    ruin: {
      name: 'Подземные витрины', text: 'Здание сверху получает +{0}% славы за каждое разное занятие в столбце.',
      effects: [{ do: 'bonus', n: 7, per: { of: 'column', distinct: 'occupation' } }],
    },
  },
  // Гробовщики
  {
    id: 'funeralHome', era: 4, tradition: 'undertakers', occupation: 'trade', material: 'wood', name: 'Похоронное бюро', power: 11, buries: true,
    text: 'Приносит {0|монету|монеты|монет}, когда другое здание становится руиной.',
    effects: [{ on: 'burial', do: 'coins', n: 2 }],
    best: 'Ставь до катастрофы: каждый погибший дом принесёт монеты.',
    ruin: {
      name: 'Каталог гробов', text: 'Каждое поколение приносит {0|монету|монеты|монет} за каждые {0.each|руину|руины|руин} в столбце.',
      effects: [{ on: 'gen', do: 'coins', n: 1, per: { of: 'ruins' }, each: 2 }],
    },
  },
  {
    id: 'anatomyTheatre', era: 4, tradition: 'undertakers', occupation: 'lore', material: 'bone', name: 'Анатомический театр', power: 8,
    text: 'Соседи получают +{0} к силе за каждую руину под ним.',
    effects: [{ to: 'neighbors', do: 'power', n: 2, per: { of: 'ruins' } }],
    best: 'Ставь на глубокий столбец посреди города.',
    ruin: {
      name: 'Учебные скелеты', text: 'Здание сверху и его соседи получают +{0} к силе за каждое здание из кости в столбце.',
      effects: [
        { do: 'power', n: 2, per: { of: 'column', is: { material: 'bone' } } },
        { to: 'neighbors', do: 'power', n: 2, per: { of: 'column', is: { material: 'bone' } } },
      ],
    },
  },
]
