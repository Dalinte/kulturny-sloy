import './sample.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { city } from '../src/core/count.ts'
import { core } from '../src/core/index.ts'
import { open } from '../src/core/world.ts'
import type { GameState } from '../src/core/types.ts'
import { town } from './town.ts'

// Числа посчитаны руками по текстам зданий. Участок 8 в середине Рудной горы: соседи 2, 7, 9, 14, ряд 6–11.
type Plan = Omit<Parameters<typeof town>[0], 'at'>
type Row = [name: string, at: Record<number, string[]>, want: { power?: number; percent?: number; times?: number; fortified?: boolean }, more?: Plan, plot?: number]
const T = '^campfire' // Пища, дерево, сила 2, соседям +1.

const STANDING: Row[] = [
  // Каменный век
  ['Костёр даёт соседу +1', { 8: ['^totem'], 7: [T] }, { power: 3 + 1 + 1 }],
  ['Костёр со звездой даёт +2', { 8: ['^flintWorkshop'], 7: ['^campfire*'] }, { power: 1 + 2 }],
  ['Старое кострище', { 8: ['campfire', '^flintWorkshop'] }, { power: 1 + 3 }],
  ['Стан охотников считает свободные участки', { 8: ['^huntersCamp'], 7: ['^flintWorkshop'] }, { power: 3 + 3 }],
  ['Стан охотников в углу', { 0: ['^huntersCamp'] }, { power: 5 }, {}, 0],
  ['Охотничья тропа без соседей', { 8: ['huntersCamp', '^flintWorkshop'] }, { percent: 130 }],
  ['Охотничья тропа с соседом молчит', { 8: ['huntersCamp', '^flintWorkshop'], 7: ['^flintWorkshop'] }, { percent: 100 }],
  ['Расписная пещера считает разные занятия', { 8: ['^paintedCave'], 7: ['^totem'], 9: ['^stoneCircle'], 2: ['^flintWorkshop'] }, { power: 2 + 4 }],
  ['Наскальные рисунки считают руины', { 8: ['paintedCave', 'totem', '^flintWorkshop'] }, { percent: 116 }],
  ['Круг камней до конца эпохи', { 8: ['^stoneCircle'] }, { times: 1 }, { generation: 7 }],
  ['Круг камней в последнем поколении', { 8: ['^stoneCircle'] }, { times: 4 }, { generation: 8 }],
  ['Кольцо валунов считает веру вместе с собой и домом', { 8: ['stoneCircle', '^totem'] }, { percent: 116 }],
  ['Ракушечная хижина', { 8: ['^shellHut'] }, { power: 2 + 2 }, { coins: 11 }],
  ['Ракушечная хижина упирается в предел', { 8: ['^shellHut*'] }, { power: 4 + 10 }, { coins: 90 }],
  ['Горсть ракушек', { 8: ['shellHut', '^flintWorkshop'] }, { power: 1 + 3 }, { coins: 11 }],
  ['Курган', { 8: ['totem', 'campfire', '^barrow'] }, { power: 2 + 4 + 3 + 5 }],
  ['Вскрытый курган', { 8: ['barrow', 'totem', '^flintWorkshop'] }, { power: 1 + 2 }],
  ['Бивни мамонта для кости', { 8: ['mammothHouse', '^huntersCamp'] }, { power: 3 + 4 + 6 }],
  ['Бивни мамонта для остальных', { 8: ['mammothHouse*', '^flintWorkshop'] }, { power: 1 + 4 }],
  ['Упавший идол молчит под ремеслом', { 8: ['totem', '^flintWorkshop'] }, { power: 1 }],
  // Древность
  ['Акведук помогает ряду, но не соседу спереди', { 8: ['^flintWorkshop'], 11: ['^aqueduct'] }, { power: 4 }],
  ['Акведук не помогает другому ряду', { 8: ['^flintWorkshop'], 14: ['^aqueduct'] }, { power: 1 }],
  ['Сухое русло помогает соседям', { 8: ['^flintWorkshop'], 7: ['aqueduct', '^flintWorkshop'] }, { power: 4 }],
  ['Сухое русло не помогает дому сверху', { 8: ['aqueduct', '^flintWorkshop'] }, { power: 1 }],
  ['Арена забирает силу соседей', { 8: ['^arena'], 7: ['^totem'], 9: ['^totem'] }, { power: 4 + 8 }],
  ['Сосед арены', { 8: ['^totem'], 7: ['^arena'] }, { power: 3 + 1 - 1 }],
  ['Сила не бывает ниже нуля', { 8: ['^flintWorkshop'], 7: ['^arena*'] }, { power: 0 }],
  ['Засыпанные трибуны', { 8: ['arena', '^flintWorkshop'], 7: ['^flintWorkshop'], 2: ['^flintWorkshop'] }, { power: 5 }],
  ['Архив табличек считает находки', { 8: ['tabletLibrary', '^flintWorkshop'] }, { percent: 116 }, { finds: ['trowel', 'amber'] }],
  ['Храм над верой', { 8: ['totem', '^temple'] }, { times: 2, power: 4 + 5 }],
  ['Храм над ремеслом', { 8: ['flintWorkshop', '^temple'] }, { times: 1 }],
  ['Мраморные колонны для веры', { 8: ['temple', '^totem'] }, { percent: 125 }],
  ['Мраморные колонны для ремесла', { 8: ['temple', '^flintWorkshop'] }, { percent: 110 }],
  ['Разбитый треножник считает поколения', { 8: ['oracle', '^flintWorkshop'] }, { power: 1 + 5 }, { generation: 3 }],
  ['Старая шахта для ремесла', { 8: ['mine', '^flintWorkshop'] }, { power: 1 + 8 }],
  ['Старая шахта для веры', { 8: ['mine', '^stoneCircle'] }, { power: 3 + 3 }],
  ['Рынок', { 8: ['^market'], 7: ['^totem'], 9: ['^flintWorkshop'], 2: ['^flintWorkshop'] }, { power: 4 + 6 }],
  ['Торговые ряды', { 8: ['market', '^flintWorkshop'], 7: ['^totem'] }, { power: 1 + 2 }],
  ['Дом бальзамировщика укрепляет соседей', { 8: ['^flintWorkshop'], 7: ['^embalmer'] }, { fortified: true }],
  ['Дом бальзамировщика не укрепляет себя', { 8: ['^embalmer'] }, { fortified: false }],
  ['Мумии', { 8: ['embalmer', '^flintWorkshop'] }, { fortified: true, power: 4 }],
  // Средневековье
  ['Замок укрепляет ряд', { 8: ['^flintWorkshop'], 11: ['^castle'] }, { fortified: true }],
  ['Подземелье замка', { 8: ['castle', '^flintWorkshop'], 6: ['^flintWorkshop'], 11: ['^flintWorkshop'] }, { power: 9 }],
  ['Мельница', { 8: ['^windmill'], 7: ['^flintWorkshop'] }, { power: 4 + 12 }],
  ['Жернова', { 8: ['^flintWorkshop'], 9: ['windmill', '^flintWorkshop'] }, { percent: 115 }],
  ['Башня алхимика', { 8: ['totem', 'mine', '^alchemist'] }, { power: 6 + 9 + 3 }],
  ['Реторты', { 8: ['alchemist', '^campfire'] }, { percent: 112 }],
  ['Собор считает веру под собой', { 8: ['totem', '^cathedral'] }, { percent: 120, power: 11 }],
  ['Крипта', { 8: ['cathedral', '^totem'] }, { power: 3 + 4 }],
  ['Монастырь без соседей', { 8: ['^monastery'] }, { times: 2 }],
  ['Монастырь с соседом', { 8: ['^monastery'], 9: [T] }, { times: 1 }],
  ['Подвал с рукописями', { 8: ['monastery', '^flintWorkshop'] }, { times: 2 }],
  ['Наковальня отдаёт половину роста', { 8: ['forge+9', '^flintWorkshop'] }, { power: 1 + 4 }],
  ['Звезда не удваивает половину роста', { 8: ['forge*+9', '^flintWorkshop'] }, { power: 1 + 4 }],
  ['Оружейная', { 8: ['foundry', '^armory'], 7: ['^forge'] }, { power: 6 + 8 }],
  ['Ржавые клинки', { 8: ['armory', '^forge'], 7: ['^forge'] }, { power: 5 + 6 + 3 }],
  ['Меняльная лавка', { 8: ['^moneyChanger'] }, { power: 5 + 10 }, { coins: 21 }],
  ['Сундук менялы', { 8: ['moneyChanger', '^flintWorkshop'] }, { percent: 132 }, { coins: 21 }],
  ['Старые могилы считают весь холм', { 8: ['graveyard', '^flintWorkshop'], 0: ['totem', 'totem', 'totem'], 1: ['totem', 'totem', 'totem', 'totem'] }, { power: 1 + 2 }],
  ['Костница', { 8: ['shellHut', 'mammothHouse', '^ossuary'] }, { percent: 130 }],
  ['Стена черепов', { 8: ['ossuary', '^barrow'] }, { percent: 116 }],
  // Век пара
  ['Заросшие пути', { 8: ['^flintWorkshop'], 9: ['railStation', '^flintWorkshop'] }, { power: 9 }],
  ['Пивоварня', { 8: ['^flintWorkshop'], 9: ['^brewery'] }, { percent: 130 }],
  ['Медные котлы', { 8: ['brewery', '^flintWorkshop'], 9: ['^flintWorkshop'], 7: ['^flintWorkshop'] }, { percent: 116 }],
  ['Университет', { 8: ['totem', 'stoneCircle', 'campfire', '^university'] }, { power: 7 + 8 + 3 }],
  ['Подвалы архива', { 8: ['university', '^flintWorkshop'] }, { percent: 112 }],
  ['Спиритический салон повторяет руины', { 8: ['campfire', '^seanceSalon'] }, { power: 7 + 6 }],
  ['Круглый стол', { 8: ['seanceSalon', 'totem', '^flintWorkshop'] }, { power: 1 + 4 }],
  ['Колокольный завод', { 8: ['^flintWorkshop'], 9: ['totem', 'totem', '^bellFoundry'] }, { percent: 120 }],
  ['Треснувший колокол', { 8: ['bellFoundry', '^flintWorkshop'] }, { times: 3 }, { generation: 8 }],
  ['Фабрика выросла', { 8: ['^factory+10'] }, { times: 2, power: 18 }],
  ['Фабрика не доросла', { 8: ['^factory+9'] }, { times: 1 }],
  ['Заводские подвалы', { 8: ['factory', '^flintWorkshop+16'] }, { times: 2 }],
  ['Сейф с акциями', { 8: ['exchange', '^flintWorkshop'] }, { power: 1 + 4 }, { coins: 11 }],
  ['Пассаж', { 8: ['^arcade'], 0: [T], 1: ['^totem'], 5: ['^totem'] }, { percent: 145 }],
  ['Подземные витрины', { 8: ['arcade', 'totem', '^flintWorkshop'] }, { percent: 121 }],
  ['Анатомический театр', { 8: ['^flintWorkshop'], 9: ['totem', 'totem', '^anatomyTheatre'] }, { power: 1 + 4 }],
  ['Учебные скелеты у дома сверху', { 8: ['anatomyTheatre', 'huntersCamp', '^flintWorkshop'] }, { power: 1 + 4 }],
  ['Учебные скелеты у соседа', { 8: ['^flintWorkshop'], 9: ['anatomyTheatre', 'huntersCamp', '^flintWorkshop'] }, { power: 1 + 4 }],
  // Век атома
  ['Музей', { 8: ['^museum'] }, { percent: 130 }, { finds: ['trowel', 'amber'] }],
  ['Космодром', { 8: ['^spaceport'], 0: ['totem', 'totem', '^totem'] }, { percent: 112 }],
  ['Оранжерея', { 8: ['^flintWorkshop'], 9: ['^greenhouse'] }, { power: 1 + 18 }],
  ['Телебашня', { 8: ['^flintWorkshop'], 0: ['totem', '^tvTower'] }, { percent: 108 }],
  ['Мемориал', { 8: ['campfire*', 'arena*', 'totem', '^memorial'] }, { percent: 130 }],
  ['Завод роботов', { 8: ['^flintWorkshop+16'], 9: ['^robotPlant'] }, { times: 2 }],
  ['Завод роботов и слабый сосед', { 8: ['^flintWorkshop+15'], 9: ['^robotPlant'] }, { times: 1 }],
  ['Небоскрёб', { 8: ['^skyscraper'] }, { percent: 100 + 8 * 7 }, { coins: 30 }],
  ['Небоскрёб упирается в предел', { 8: ['^skyscraper'] }, { percent: 196 }, { coins: 500 }],
  ['Торговый центр', { 8: ['^flintWorkshop'], 9: ['^mall'], 10: ['^totem'] }, { percent: 130 }],
  ['Криохранилище', { 8: ['totem', 'arena', '^cryoVault'] }, { percent: 145 }],
  ['Бункер', { 8: ['totem', 'campfire', '^bunker'] }, { power: 11 + 6 + 3, fortified: true }],
  ['Сосед бункера', { 8: ['^flintWorkshop'], 9: ['^bunker'] }, { fortified: true }],
  // Рельеф
  ['Родник помогает соседям', { 8: ['^flintWorkshop'], 9: ['^flintWorkshop'] }, { percent: 120 }, { land: { 9: 'spring' } }],
  ['Пещера укрепляет', { 8: ['^flintWorkshop'] }, { fortified: true }, { land: { 8: 'cave' } }],
  ['Обрыв без соседей', { 8: ['^totem'], 7: ['^totem'] }, { power: 3, percent: 130 }, { land: { 8: 'cliff' } }],
  ['Обрыв считает все участки рядом свободными', { 8: ['^windmill'], 7: ['^totem'] }, { power: 4 + 16 }, { land: { 8: 'cliff' } }],
  ['Болото прячет силу и повторяет руины', { 8: ['campfire', '^flintWorkshop*+2'] }, { power: 0 + 2 + 6 }, { land: { 8: 'bog' } }],
  ['Берег для торговли', { 8: ['^market'] }, { percent: 130 }, { land: { 8: 'shore' } }],
  ['Берег для веры', { 8: ['^totem'] }, { percent: 100 }, { land: { 8: 'shore' } }],
  ['Кратер', { 8: ['^totem'] }, { percent: 140 }, { land: { 8: 'crater' } }],
  // Легенды
  ['Святое место', { 8: ['totem', 'totem', '^stoneCircle'] }, { percent: 136 }],
  ['Перекрёсток истории', { 8: ['totem', 'campfire', 'huntersCamp', 'flintWorkshop', '^paintedCave'], 7: ['^flintWorkshop'] }, { times: 2 }],
  ['Некрополь', { 8: ['huntersCamp', 'huntersCamp', '^huntersCamp'], 7: ['^flintWorkshop'] }, { power: 3 + 3 + 4 }],
  ['Вечный город помогает соседям', { 8: ['^flintWorkshop'], 7: ['campfire', 'arena', 'castle', '^brewery'] }, { percent: 100 + 30 + 15 }],
  ['Каменная твердыня', { 8: ['stoneCircle', 'stoneCircle', '^flintWorkshop'] }, { power: 7, fortified: true }],
  ['Нетронутая земля', { 8: ['^castle'] }, { percent: 150 }, { epoch: 3, dug: 3 }],
  ['Нетронутая земля ждёт третьей эпохи', { 8: ['^arena'] }, { percent: 100 }, { epoch: 2, dug: 3 }],
  ['Шедевр веков', { 8: ['campfire*', 'totem*', '^flintWorkshop*'] }, { percent: 124 }],
  // Находки
  ['Каменная Венера', { 8: ['^totem'] }, { power: 3 + 4 }, { epoch: 4, finds: ['stoneVenus'], config: { features: [] } }],
  ['Золотая маска', { 8: ['^flintWorkshop'], 0: ['totem', 'totem', '^totem'] }, { percent: 108 }, { finds: ['goldenMask'] }],
  ['Локоть мастера', { 8: ['^flintWorkshop+6'] }, { percent: 120 }, { finds: ['masterRule'] }],
  ['Печать гильдии', { 8: ['^barterGlade'], 7: ['^totem'], 9: ['^flintWorkshop'] }, { power: 4 + 4 }, { finds: ['guildSeal'] }],
  ['Торговые весы', { 8: ['^flintWorkshop'] }, { percent: 108 }, { finds: ['scales'], coins: 14 }],
  ['Торговые весы упираются в предел', { 8: ['^flintWorkshop'] }, { percent: 132 }, { finds: ['scales'], coins: 400 }],
  ['Череп предка', { 8: ['totem', 'totem', '^flintWorkshop'] }, { power: 3 }, { finds: ['ancestorSkull'] }],
  ['Пустая рама', { 8: ['^flintWorkshop'] }, { percent: 130 }, { finds: ['emptyFrame'] }],
  ['Кусок мозаики', { 8: ['^flintWorkshop'], 7: ['^totem'] }, { power: 2 }, { finds: ['mosaic'] }],
  ['Янтарь укрепляет дерево', { 8: ['^totem'] }, { fortified: true }, { finds: ['amber'] }],
  ['Янтарь не укрепляет камень', { 8: ['^flintWorkshop'] }, { fortified: false }, { finds: ['amber'] }],
  ['Древний механизм', { 8: ['^flintWorkshop'] }, { percent: 140 }, { finds: ['oldMechanism'], generation: 8 }],
  ['Опись раскопок', { 8: ['^flintWorkshop'] }, { power: 6 }, { finds: ['digLedger'], dug: 5 }],
  ['Дымящийся камень', { 8: ['^flintWorkshop'] }, { fortified: true }, { finds: ['smokingStone'] }],
  ['Медный компас', { 8: ['^totem'], 1: ['^flintWorkshop'], 15: ['^flintWorkshop'] }, { power: 5 }, { finds: ['compass'] }],
  ['Треснувшее зеркало повторяет только верхнюю руину', { 8: ['campfire', 'mine', '^stoneCircle'] }, { power: 3 + 3 + 6 }, { finds: ['crackedMirror'] }],
  ['Набор святынь', { 8: ['^totem'] }, { percent: 160 }, { finds: ['stoneVenus', 'chalice', 'goldenMask'] }],
  ['Набор погребальных даров', { 8: ['^flintWorkshop'] }, { fortified: true }, { finds: ['ancestorSkull', 'graveBoat', 'blackShroud'] }],
  // Счётчики второй волны на придуманных зданиях
  ['Край считается дважды на углу', { 0: ['^testEdge'] }, { power: 21 }, {}, 0],
  ['Край один посреди стороны', { 2: ['^testEdge'] }, { power: 11 }, {}, 2],
  ['В середине холма края нет', { 8: ['^testEdge'] }, { power: 1 }],
  ['Стены считаются по всему холму', { 8: ['^testWalls'] }, { power: 21 }, { walls: ['back', 'left'] }],
  ['В поколение набега', { 8: ['^testRaid'] }, { times: 3 }, { generation: 3, raids: [{ generation: 3, sides: ['back'] }] }],
  ['До набега', { 8: ['^testRaid'] }, { times: 1 }, { generation: 2, raids: [{ generation: 3, sides: ['back'] }] }],
  ['Чистая земля даёт прибавку', { 8: ['^flintWorkshop'], 0: ['^testBare'] }, { percent: 150 }],
  ['Над руиной земля не чистая', { 8: ['totem', '^flintWorkshop'], 0: ['^testBare'] }, { percent: 100 }],
  // Стены, станции, шахты, зола, чума
  ['Стена на углу считается дважды', { 0: ['^flintWorkshop'] }, { power: 7 }, { walls: ['back', 'left'] }, 0],
  ['Станции делают соседями', { 8: ['^totem!'], 23: ['^flintWorkshop!'] }, { power: 4 }],
  ['Шахта раздаёт руины соседям', { 8: ['^flintWorkshop'], 9: ['campfire', '^flintWorkshop'] }, { power: 4 }, { shafts: [9] }],
  ['Шахта сохраняет условие руины', { 8: ['^flintWorkshop'], 9: ['totem', '^stoneCircle'] }, { power: 1 }, { shafts: [9] }],
  ['Проклятый дом славы не приносит', { 8: ['^totem?'] }, { power: 3, times: 0 }],
  ['Проклятый дом помогает соседям', { 8: ['^flintWorkshop'], 7: ['^campfire?'] }, { power: 2 }],
]

for (const [name, at, want, more, plot = 8] of STANDING) test(name, () => {
  const row = city(open(town({ at, ...more }), false)).find((r) => r.plot === plot)!
  for (const [key, value] of Object.entries(want)) assert.equal(row[key as 'power'], value, `${key}: ${JSON.stringify(row)}`)
})

/** Что меняет одно утро: рост дома на участке 8 и монеты. */
const MORNING: [name: string, at: Record<number, string[]>, want: { grown?: number; coins?: number }, more?: Plan][] = [
  ['Кремнёвая мастерская', { 8: ['^flintWorkshop*'] }, { grown: 2 }],
  ['Россыпь кремня', { 8: ['flintWorkshop', '^totem'] }, { grown: 1 }],
  ['Рудник', { 8: ['totem', 'totem', '^mine'] }, { grown: 2 }],
  ['Литейная', { 8: ['^totem'], 7: ['^foundry'] }, { grown: 1 }],
  ['Остывшая печь под ремеслом', { 8: ['foundry', '^potteryPit'] }, { grown: 2 }],
  ['Остывшая печь под верой', { 8: ['foundry', '^totem'] }, { grown: 0 }],
  ['Кузница', { 8: ['^forge'] }, { grown: 2 }],
  ['Домна', { 8: ['^potteryPit'], 0: ['^blastFurnace'] }, { grown: 2 }],
  ['Атомная станция', { 8: ['^totem'], 7: ['^atomPlant'] }, { grown: 3 }],
  ['Жила руды', { 8: ['^totem'] }, { grown: 1 }, { land: { 8: 'vein' } }],
  ['Рудник веков', { 8: ['potteryPit', 'potteryPit', '^potteryPit'] }, { grown: 3 }],
  ['Кузнечные мехи', { 8: ['^potteryPit'] }, { grown: 1 }, { finds: ['bellows'] }],
  ['Бронзовый молот', { 8: ['^flintWorkshop'] }, { grown: 2 }, { finds: ['bronzeHammer'] }],
  ['Салон повторяет рост от руины', { 8: ['flintWorkshop', '^seanceSalon'] }, { grown: 2 }],
  ['Меновая поляна', { 8: ['^barterGlade'], 7: ['^totem'], 9: ['^flintWorkshop'] }, { coins: 21 }],
  ['Меновая поляна с одним занятием', { 8: ['^barterGlade'], 7: ['^totem'] }, { coins: 20 }],
  ['Ярмарка', { 8: ['^fair'], 7: ['^totem'], 9: ['^flintWorkshop'], 2: ['^huntersCamp'] }, { coins: 21 }],
  ['Потерянные кошельки под торговлей', { 8: ['fair', '^market'] }, { coins: 22 }],
  ['Потерянные кошельки под верой', { 8: ['fair', '^totem'] }, { coins: 20 }],
  ['Биржа', { 8: ['^exchange'] }, { coins: 23 }],
  ['Каталог гробов', { 8: ['funeralHome', 'totem', '^totem'] }, { coins: 21 }],
  ['Золотое дно', { 8: ['market', 'market', '^market'] }, { coins: 23 }],
  ['Бездонный кошель', { 8: ['^totem'] }, { coins: 21 }, { finds: ['purse'] }],
]
for (const [name, at, want, more] of MORNING) test(`Утро: ${name}`, () => {
  const s = core.apply(town({ at, coins: 20, labor: 0, ...more }), { type: 'endGeneration' }).state
  if (want.grown !== undefined) assert.equal(s.plots[8]!.building!.grown, want.grown)
  if (want.coins !== undefined) assert.equal(s.coins, want.coins)
})

/** Постройка: что даёт здание id на участке 8. */
const PLACE: [name: string, id: string, at: Record<number, string[]>, want: (s: GameState) => unknown, more?: Plan][] = [
  ['Гончарная яма растёт, когда рядом строят', 'totem', { 7: ['^potteryPit'] }, (s) => s.plots[7]!.building!.grown === 3],
  ['Гора черепков растит дом сверху', 'totem', { 7: ['potteryPit', '^totem'] }, (s) => s.plots[7]!.building!.grown === 3],
  ['Руина без дома сверху молчит', 'totem', { 7: ['potteryPit'] }, (s) => s.plots[7]!.building === null],
  ['Потерянный обоз даёт монеты', 'totem', { 8: ['barterGlade'] }, (s) => s.coins === 5],
  ['Склад амфор даёт монеты', 'totem', { 7: ['^amphoraStore*'] }, (s) => s.coins === 4],
  ['Пирамида приносит славу', 'pyramid', { 8: ['totem', 'totem'] }, (s) => s.glory === 12],
  ['Кладбище растёт от погребения', 'pyramid', { 8: ['^totem'], 0: ['^graveyard'] }, (s) => s.plots[0]!.building!.grown === 4 && s.glory === 6],
  ['Похоронное бюро берёт монеты', 'pyramid', { 8: ['^totem'], 0: ['^funeralHome'] }, (s) => s.coins === 2],
  ['Дом из мамонта прощается', 'barrow', { 8: ['^mammothHouse*'] }, (s) => s.glory === 20],
  ['Погребальная ладья', 'barrow', { 8: ['^totem'] }, (s) => s.glory === 8, { finds: ['graveBoat'], epoch: 2 }],
  ['Вокзал ставит станции', 'railStation', { 7: ['^totem'], 0: ['^totem'] }, (s) => s.plots[7]!.building!.station && s.plots[8]!.building!.station && !s.plots[0]!.building!.station],
  ['Отвалы шлака', 'totem', { 8: ['blastFurnace', 'totem'] }, (s) => s.plots[8]!.building!.grown === 6],
  ['Родовое гнездо даёт звезду', 'totem', { 8: ['totem', 'totem'] }, (s) => s.plots[8]!.building!.star],
  ['Общие здания гнезда не вьют', 'campfire', { 8: ['campfire', 'campfire'] }, (s) => !s.plots[8]!.building!.star],
  ['Жертвенная чаша', 'totem', { 8: ['totem'] }, (s) => s.plots[8]!.building!.star, { finds: ['chalice'] }],
  ['Набор мастера', 'totem', {}, (s) => s.plots[8]!.building!.grown === 6, { finds: ['bellows', 'masterRule', 'bronzeHammer'] }],
  ['Чёрный саван', 'totem', { 8: ['^campfire'] }, (s) => s.plots[8]!.ruins.length === 1, { finds: ['blackShroud'] }],
]
for (const [name, id, at, ok, more] of PLACE) test(`Постройка: ${name}`, () => {
  const s = core.apply(town({ at, trays: [{ id, gift: null }], ...more }), { type: 'build', tray: 0, plot: 8 }).state
  assert.ok(ok(s), JSON.stringify([s.plots[8], s.plots[7], s.plots[0], s.coins, s.glory]))
})
