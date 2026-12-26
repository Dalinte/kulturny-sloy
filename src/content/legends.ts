import type { LegendDef } from '../core/types.ts'

// Легенда собрана, пока столбец вместе со зданием сверху выполняет условие. Действует на это здание.
export const LEGENDS: readonly LegendDef[] = [
  {
    id: 'holyPlace', name: 'Святое место', need: 'Три веры в столбце',
    text: 'Здание получает +{0}% славы за каждую веру в столбце, но не больше +{0.max}%.',
    if: [{ count: { of: 'column', is: { occupation: 'faith' } }, min: 3 }],
    effects: [{ do: 'bonus', n: 12, per: { of: 'column', is: { occupation: 'faith' } }, max: 5 }],
  },
  {
    id: 'crossroads', name: 'Перекрёсток истории', need: 'Пять разных занятий в столбце',
    text: 'Здание приносит славу ещё раз.',
    if: [{ count: { of: 'column', distinct: 'occupation' }, min: 5 }],
    effects: [{ do: 'repeat', n: 1 }],
  },
  {
    id: 'oldMine', name: 'Рудник веков', need: 'Три ремесла в столбце',
    text: 'Здание каждое поколение [[рост|растёт]] на {0}.',
    if: [{ count: { of: 'column', is: { occupation: 'craft' } }, min: 3 }],
    effects: [{ on: 'gen', do: 'grow', n: 3 }],
  },
  {
    id: 'goldenGround', name: 'Золотое дно', need: 'Три торговли в столбце',
    text: 'Каждое поколение приносит {0|монету|монеты|монет}.',
    if: [{ count: { of: 'column', is: { occupation: 'trade' } }, min: 3 }],
    effects: [{ on: 'gen', do: 'coins', n: 3 }],
  },
  {
    id: 'necropolis', name: 'Некрополь', need: 'Три кости в столбце',
    text: 'Здание получает +{0} к силе за каждую руину под ним.',
    if: [{ count: { of: 'column', is: { material: 'bone' } }, min: 3 }],
    effects: [{ do: 'power', n: 2, per: { of: 'ruins' } }],
  },
  {
    id: 'eternalCity', name: 'Вечный город', need: 'Четыре разные эпохи в столбце',
    text: 'Соседи здания получают +{0}% славы.',
    if: [{ count: { of: 'column', distinct: 'era' }, min: 4 }],
    effects: [{ to: 'neighbors', do: 'bonus', n: 15 }],
  },
  {
    id: 'familyNest', name: 'Родовое гнездо', need: 'Три здания одной традиции в столбце',
    text: 'Новое здание сверху сразу получает звезду.',
    if: [{ count: { of: 'column', is: { same: 'tradition' } }, min: 3 }],
    effects: [{ on: 'place', do: 'star', n: 1 }],
  },
  {
    id: 'bedrock', name: 'Каменная твердыня', need: 'Три камня в столбце',
    text: 'Здание [[укрепление|укреплено]] и получает +{1} к силе.',
    if: [{ count: { of: 'column', is: { material: 'stone' } }, min: 3 }],
    effects: [{ do: 'fortify', n: 1 }, { do: 'power', n: 6 }],
  },
  {
    id: 'virginSoil', name: 'Нетронутая земля', need: 'Третья эпоха или позже, под зданием нет руин',
    text: 'Здание получает +{0}% славы и ещё +{1}% за каждую раскопанную руину.',
    if: [{ count: { stat: 'epoch' }, min: 3 }, { count: { of: 'ruins' }, max: 0 }],
    effects: [{ do: 'bonus', n: 20 }, { do: 'bonus', n: 12, per: { stat: 'dug' } }],
  },
  {
    id: 'starColumn', name: 'Шедевр веков', need: 'Три звезды в столбце',
    text: 'Здание получает +{0}% славы за каждую звезду в столбце.',
    if: [{ count: { of: 'column', is: { starred: true } }, min: 3 }],
    effects: [{ do: 'bonus', n: 8, per: { of: 'column', is: { starred: true } } }],
  },
]
