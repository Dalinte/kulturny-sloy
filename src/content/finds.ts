import type { FindDef, FindSetDef } from '../core/types.ts'
import { second } from './wave.ts'

export const FINDS: readonly FindDef[] = [
  // Святыни
  { id: 'stoneVenus', set: 'relics', rarity: 'common', name: 'Каменная Венера', text: 'Здания веры получают +{0} к силе за каждую начатую эпоху.', effects: [{ to: 'city', only: { occupation: 'faith' }, do: 'power', n: 2, per: { stat: 'epoch' } }] },
  {
    id: 'chalice', set: 'relics', rarity: 'rare', name: 'Жертвенная чаша', from: 'fundRelics', text: 'Здание веры, построенное над зданием веры, сразу получает звезду.',
    effects: [{ on: 'place', if: [{ count: { of: 'top', is: { occupation: 'faith' } }, min: 1 }, { count: { of: 'ruins', is: { occupation: 'faith' } }, min: 1 }], do: 'star', n: 1 }],
  },
  { id: 'goldenMask', set: 'relics', rarity: 'rare', name: 'Золотая маска', from: 'fundRelics', text: 'Весь город получает +{0}% славы за каждую [[легенда места|легенду места]].', effects: [{ to: 'city', do: 'bonus', n: 4, per: { stat: 'legends' } }] },
  // Инструменты мастера
  { id: 'bellows', set: 'tools', rarity: 'common', name: 'Кузнечные мехи', text: 'Здания ремесла каждое поколение [[рост|растут]] на {0}.', effects: [{ on: 'gen', to: 'city', only: { occupation: 'craft' }, do: 'grow', n: 1 }] },
  { id: 'masterRule', set: 'tools', rarity: 'common', name: 'Локоть мастера', from: 'fundTools', text: 'Здания, которые выросли хотя бы на {0.grown}, получают +{0}% славы.', effects: [{ to: 'city', only: { grown: 6 }, do: 'bonus', n: 20 }] },
  { id: 'bronzeHammer', set: 'tools', rarity: 'rare', name: 'Бронзовый молот', from: 'fundTools', text: 'Каждый [[рост]] становится больше на {0}.', effects: [{ do: 'rule', rule: 'growth', n: 1 }] },
  // Казна
  { id: 'purse', set: 'treasury', rarity: 'common', name: 'Бездонный кошель', from: 'fundTreasury', text: 'Каждое поколение приносит {0|монету|монеты|монет}.', effects: [{ on: 'gen', do: 'coins', n: 1 }] },
  { id: 'guildSeal', set: 'treasury', rarity: 'common', name: 'Печать гильдии', from: 'fundTreasury', text: 'Здания торговли получают +{0} к силе за каждое разное занятие соседей.', effects: [{ to: 'city', only: { occupation: 'trade' }, do: 'power', n: 2, per: { of: 'neighbors', distinct: 'occupation' } }] },
  { id: 'scales', set: 'treasury', rarity: 'rare', name: 'Торговые весы', from: 'fundTreasury', text: 'Весь город получает +{0}% славы за каждые {0.each|монету|монеты|монет}, но не больше +{0.max}%.', effects: [{ to: 'city', do: 'bonus', n: 4, per: { stat: 'coins' }, each: 5, max: 8 }] },
  // Погребальные дары
  { id: 'ancestorSkull', set: 'graveGoods', rarity: 'common', name: 'Череп предка', text: 'Здания получают +{0} к силе за каждую руину под ними.', effects: [{ to: 'city', do: 'power', n: 1, per: { of: 'ruins' } }] },
  { id: 'graveBoat', set: 'graveGoods', rarity: 'common', name: 'Погребальная ладья', from: 'fundGraves', text: 'Здание, становясь руиной, приносит {0} славы за каждую начатую эпоху.', effects: [{ on: 'burial', do: 'glory', n: 4, per: { stat: 'epoch' } }] },
  { id: 'blackShroud', set: 'graveGoods', rarity: 'rare', name: 'Чёрный саван', from: 'fundGraves', text: 'Любое здание можно ставить поверх другого.', effects: [{ do: 'rule', rule: 'overbuild', n: 1 }] },
  ...second<FindDef>([
    // Инструмент зодчего
    { id: 'plumbLine', set: 'architect', rarity: 'common', name: 'Отвес зодчего', from: 'fundBuilders', text: 'Здания со звездой получают +{0} к силе за каждую начатую эпоху.', effects: [{ to: 'city', only: { starred: true }, do: 'power', n: 1, per: { stat: 'epoch' } }] },
    { id: 'goldenTrowel', set: 'architect', rarity: 'rare', name: 'Золотой мастерок', from: 'fundBuilders', text: 'Здание со звездой при постройке сразу [[рост|вырастает]] на {0}.', effects: [{ on: 'place', only: { starred: true }, do: 'grow', n: 6 }] },
    { id: 'templeModel', set: 'architect', rarity: 'rare', name: 'Макет храма', from: 'fundBuilders', text: 'Весь город получает +{0}% славы за каждую звезду в городе.', effects: [{ to: 'city', do: 'bonus', n: 6, per: { of: 'city', is: { starred: true } } }] },
    // Дары полей
    { id: 'sickle', set: 'harvest', rarity: 'common', name: 'Бронзовый серп', from: 'fundFarmers', text: 'Здания пищи каждое поколение [[рост|растут]] на {0}.', effects: [{ on: 'gen', to: 'city', only: { occupation: 'food' }, do: 'grow', n: 1 }] },
    { id: 'seedPot', set: 'harvest', rarity: 'common', name: 'Горшок с семенами', from: 'fundFarmers', text: 'Здания, под которыми нет руин, получают +{0} к силе за каждую начатую эпоху.', effects: [{ to: 'city', only: { bare: true }, do: 'power', n: 2, per: { stat: 'epoch' } }] },
    { id: 'harvestGoddess', set: 'harvest', rarity: 'rare', name: 'Богиня урожая', from: 'fundFarmers', text: 'Весь город получает +{0}% славы за каждое здание города.', effects: [{ to: 'city', do: 'bonus', n: 4, per: { of: 'city' } }] },
    // Трофеи
    { id: 'bronzeSword', set: 'trophies', rarity: 'common', name: 'Бронзовый меч', from: 'fundWarriors', text: 'Здания войны получают +{0} к силе за каждую начатую эпоху.', effects: [{ to: 'city', only: { occupation: 'war' }, do: 'power', n: 2, per: { stat: 'epoch' } }] },
    { id: 'legionEagle', set: 'trophies', rarity: 'rare', name: 'Орёл легиона', from: 'fundWarriors', text: 'Здания у края холма получают +{0}% славы.', effects: [{ if: [{ count: { stat: 'edge' }, min: 1 }], to: 'city', do: 'bonus', n: 30 }] },
    { id: 'warDrum', set: 'trophies', rarity: 'common', name: 'Боевой барабан', from: 'fundWarriors', text: 'Каждая постройка приносит {0} славы за каждую начатую эпоху.', effects: [{ on: 'place', do: 'glory', n: 6, per: { stat: 'epoch' } }] },
    // Кабинет учёного
    { id: 'inkwell', set: 'study', rarity: 'common', name: 'Чернильница писца', from: 'fundSages', text: 'Здания знания получают +{0} к силе за каждую [[находка|находку]] в витрине.', effects: [{ to: 'city', only: { occupation: 'lore' }, do: 'power', n: 2, per: { stat: 'finds' } }] },
    { id: 'astrolabe', set: 'study', rarity: 'common', name: 'Астролябия', from: 'fundSages', text: 'Первое обновление лотков в поколении не требует [[труд|труда]].', effects: [{ do: 'rule', rule: 'freeRefreshes', n: 1 }] },
    { id: 'writtenStone', set: 'study', rarity: 'rare', name: 'Камень с письменами', from: 'fundSages', text: 'Весь город получает +{0}% славы за каждую [[находка|находку]] в витрине.', effects: [{ to: 'city', do: 'bonus', n: 7, per: { stat: 'finds' } }] },
  ]),
  // Без набора
  { id: 'trowel', rarity: 'common', name: 'Лопатка археолога', text: 'Первый раскоп в поколении не требует [[труд|труда]].', effects: [{ do: 'rule', rule: 'freeDigs', n: 1 }] },
  { id: 'emptyFrame', rarity: 'common', name: 'Пустая рама', text: 'Здания без соседей получают +{0}% славы.', effects: [{ to: 'city', only: { alone: true }, do: 'bonus', n: 50 }] },
  { id: 'mosaic', rarity: 'common', name: 'Кусок мозаики', text: 'Здания получают +{0} к силе за каждое разное занятие соседей.', effects: [{ to: 'city', do: 'power', n: 1, per: { of: 'neighbors', distinct: 'occupation' } }] },
  { id: 'amber', rarity: 'common', name: 'Янтарь с мухой', text: 'Здания из дерева и глины всегда [[укрепление|укреплены]] и получают +{2} к силе.', effects: [{ to: 'city', only: { material: 'wood' }, do: 'fortify', n: 1 }, { to: 'city', only: { material: 'clay' }, do: 'fortify', n: 1 }, { to: 'city', only: { material: 'wood' }, do: 'power', n: 3 }, { to: 'city', only: { material: 'clay' }, do: 'power', n: 3 }] },
  { id: 'cornucopia', rarity: 'rare', name: 'Рог изобилия', text: 'Добавляет в предложение ещё один лоток.', effects: [{ do: 'rule', rule: 'trays', n: 1 }] },
  { id: 'oldMechanism', rarity: 'rare', name: 'Древний механизм', text: 'В последнем поколении весь город получает +{0}% славы.', effects: [{ if: [{ count: { stat: 'left' }, max: 0 }], to: 'city', do: 'bonus', n: 40 }] },
  { id: 'digLedger', rarity: 'rare', name: 'Опись раскопок', from: 'fundNotes', text: 'Весь город получает +{0} к силе за каждую раскопанную руину.', effects: [{ to: 'city', do: 'power', n: 2, per: { stat: 'dug' } }] },
  { id: 'laborMedal', rarity: 'legendary', name: 'Медаль за труд', from: 'fundNotes', text: 'Каждое поколение даёт ещё одну единицу [[труд|труда]].', effects: [{ do: 'rule', rule: 'labor', n: 1 }] },
  { id: 'smokingStone', rarity: 'rare', name: 'Дымящийся камень', from: 'fundCurios', text: 'Катастрофа приходит на поколение раньше, зато весь город [[укрепление|укреплён]] и получает +{2}% славы.', effects: [{ do: 'rule', rule: 'generations', n: -1 }, { to: 'city', do: 'fortify', n: 1 }, { to: 'city', do: 'bonus', n: 25 }] },
  { id: 'hourglass', rarity: 'legendary', name: 'Песочные часы', from: 'fundCurios', text: 'Эпоха длится на одно поколение дольше.', effects: [{ do: 'rule', rule: 'generations', n: 1 }] },
  { id: 'compass', rarity: 'legendary', name: 'Медный компас', from: 'fundCurios', text: 'Соседями считаются и здания по диагонали.', effects: [{ do: 'rule', rule: 'diagonal', n: 1 }] },
  { id: 'crackedMirror', rarity: 'legendary', name: 'Треснувшее зеркало', from: 'fundCurios', text: 'Верхняя руина каждого столбца действует ещё раз.', effects: [{ to: 'topRuin', do: 'echo', n: 1 }] },
]

/** Набор собран, когда все три его находки стоят в витрине. */
export const FIND_SETS: readonly FindSetDef[] = [
  { id: 'relics', name: 'Святыни', text: 'Здания веры получают +{0}% славы.', effects: [{ to: 'city', only: { occupation: 'faith' }, do: 'bonus', n: 60 }] },
  { id: 'tools', name: 'Инструменты мастера', text: 'Новое здание сразу [[рост|вырастает]] на {0}.', effects: [{ on: 'place', do: 'grow', n: 5 }] },
  { id: 'treasury', name: 'Казна', text: 'Лавка продаёт всё вдвое дешевле.', effects: [{ do: 'rule', rule: 'prices', n: -50 }] },
  { id: 'graveGoods', name: 'Погребальные дары', text: 'Весь город [[укрепление|укреплён]].', effects: [{ to: 'city', do: 'fortify', n: 1 }] },
  ...second<FindSetDef>([
    { id: 'architect', name: 'Инструмент зодчего', text: 'Здания со звездой получают +{0}% славы.', effects: [{ to: 'city', only: { starred: true }, do: 'bonus', n: 60 }] },
    { id: 'harvest', name: 'Дары полей', text: 'В последнем поколении весь город приносит славу ещё раз.', effects: [{ if: [{ count: { stat: 'left' }, max: 0 }], to: 'city', do: 'repeat', n: 1 }] },
    { id: 'trophies', name: 'Трофеи', text: 'Здания войны приносят славу ещё раз.', effects: [{ to: 'city', only: { occupation: 'war' }, do: 'repeat', n: 1 }] },
    { id: 'study', name: 'Кабинет учёного', text: 'Каждое поколение даёт ещё одну единицу [[труд|труда]].', effects: [{ do: 'rule', rule: 'labor', n: 1 }] },
  ]),
]
