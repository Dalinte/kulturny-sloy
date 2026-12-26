import type { ExhibitDef } from '../core/types.ts'
import { second } from './wave.ts'

export const HALLS: readonly { id: string; name: string }[] = [
  { id: 'hills', name: 'Зал панорам' },
  { id: 'traditions', name: 'Зал традиций' },
  { id: 'dooms', name: 'Зал катастроф' },
  { id: 'funds', name: 'Фонды' },
  { id: 'workshop', name: 'Мастерская' },
]

// Маршрут экскурсии идёт по полю after. at это место на плане зала: столбец и ряд.
export const EXHIBITS: readonly ExhibitDef[] = [
  { id: 'hillRiver', hall: 'hills', name: 'Панорама реки', text: 'Открывает Речной холм: четыре эпохи и берег.', price: 3, after: [], opens: { hill: 'river' }, at: [0, 0] },
  { id: 'hillOre', hall: 'hills', name: 'Макет Рудной горы', text: 'Открывает Рудную гору: все пять эпох.', price: 10, after: ['hillRiver'], opens: { hill: 'ore' }, at: [1, 0] },
  ...second<ExhibitDef>([
    { id: 'hillPeat', hall: 'hills', name: 'Торфяной срез', text: 'Открывает Торфяной холм: четыре болота и пять эпох.', price: 12, after: ['hillOre'], opens: { hill: 'peat' }, at: [2, 0] },
    { id: 'hillRidge', hall: 'hills', name: 'Рельеф гребня', text: 'Открывает Скалистый гребень: четыре обрыва и пять эпох.', price: 14, after: ['hillPeat'], opens: { hill: 'ridge' }, at: [3, 0] },
  ]),

  { id: 'hallMerchants', hall: 'traditions', name: 'Караван купцов', text: 'Открывает традицию купцов.', price: 4, after: [], opens: { tradition: 'merchants' }, at: [0, 0] },
  { id: 'hallUndertakers', hall: 'traditions', name: 'Ладья гробовщиков', text: 'Открывает традицию гробовщиков.', price: 7, after: ['hallMerchants'], opens: { tradition: 'undertakers' }, at: [1, 0] },
  ...second<ExhibitDef>([
    { id: 'hallBuilders', hall: 'traditions', name: 'Леса строителей', text: 'Открывает традицию строителей.', price: 8, after: ['hallMerchants'], opens: { tradition: 'builders' }, at: [1, 1] },
    { id: 'hallFarmers', hall: 'traditions', name: 'Плуг землепашцев', text: 'Открывает традицию землепашцев.', price: 9, after: ['hallBuilders'], opens: { tradition: 'farmers' }, at: [2, 1] },
    { id: 'hallWarriors', hall: 'traditions', name: 'Доспех воинов', text: 'Открывает традицию воинов.', price: 9, after: ['hallUndertakers'], opens: { tradition: 'warriors' }, at: [2, 0] },
    { id: 'hallSages', hall: 'traditions', name: 'Глобус мудрецов', text: 'Открывает традицию мудрецов.', price: 10, after: ['hallWarriors'], opens: { tradition: 'sages' }, at: [3, 0] },
  ]),

  { id: 'doomFlood', hall: 'dooms', name: 'Отметка потопа', text: 'Открывает потоп: он складывает лёгкие руины в один столбец.', price: 3, after: [], opens: { doom: 'flood' }, at: [0, 0] },
  { id: 'doomQuake', hall: 'dooms', name: 'Сейсмограф', text: 'Открывает землетрясение: оно соединяет соседние столбцы.', price: 5, after: ['doomFlood'], opens: { doom: 'quake' }, at: [1, 0] },
  { id: 'doomInvasion', hall: 'dooms', name: 'Трофейное знамя', text: 'Открывает нашествие: оно приводит на холм чужую традицию.', price: 5, after: ['doomFlood'], opens: { doom: 'invasion' }, at: [1, 1] },
  { id: 'doomPlague', hall: 'dooms', name: 'Маска чумного доктора', text: 'Открывает чуму: она оставляет город стоять.', price: 7, after: ['doomInvasion'], opens: { doom: 'plague' }, at: [2, 1] },
  { id: 'doomMeteor', hall: 'dooms', name: 'Осколок метеорита', text: 'Открывает метеорит: он оставляет кратер со звёздным железом.', price: 8, after: ['doomQuake'], opens: { doom: 'meteor' }, at: [2, 0] },

  { id: 'fundRelics', hall: 'funds', name: 'Витрина святынь', text: 'Добавляет две находки для жрецов.', price: 4, after: [], opens: { finds: ['chalice', 'goldenMask'] }, at: [0, 0] },
  { id: 'fundTools', hall: 'funds', name: 'Витрина мастеров', text: 'Добавляет две находки для кузнецов.', price: 4, after: [], opens: { finds: ['masterRule', 'bronzeHammer'] }, at: [0, 1] },
  { id: 'fundTreasury', hall: 'funds', name: 'Монетный шкаф', text: 'Добавляет три находки для купцов.', price: 6, after: ['hallMerchants'], opens: { finds: ['purse', 'guildSeal', 'scales'] }, at: [1, 0] },
  { id: 'fundGraves', hall: 'funds', name: 'Погребальная камера', text: 'Добавляет две находки для гробовщиков.', price: 6, after: ['hallUndertakers'], opens: { finds: ['graveBoat', 'blackShroud'] }, at: [1, 1] },
  { id: 'fundNotes', hall: 'funds', name: 'Полевой дневник', text: 'Добавляет две находки для тех, кто много копает.', price: 6, after: ['fundTools'], opens: { finds: ['digLedger', 'laborMedal'] }, at: [2, 1] },
  { id: 'fundCurios', hall: 'funds', name: 'Кабинет диковин', text: 'Добавляет четыре редкие находки, которые меняют правила.', price: 10, after: ['fundRelics'], opens: { finds: ['smokingStone', 'hourglass', 'compass', 'crackedMirror'] }, at: [2, 0] },
  ...second<ExhibitDef>([
    { id: 'fundBuilders', hall: 'funds', name: 'Сундук зодчего', text: 'Добавляет три находки для строителей.', price: 7, after: ['hallBuilders'], opens: { finds: ['plumbLine', 'goldenTrowel', 'templeModel'] }, at: [3, 0] },
    { id: 'fundFarmers', hall: 'funds', name: 'Закрома', text: 'Добавляет три находки для землепашцев.', price: 7, after: ['hallFarmers'], opens: { finds: ['sickle', 'seedPot', 'harvestGoddess'] }, at: [3, 1] },
    { id: 'fundWarriors', hall: 'funds', name: 'Оружейный шкаф', text: 'Добавляет три находки для воинов.', price: 7, after: ['hallWarriors'], opens: { finds: ['bronzeSword', 'legionEagle', 'warDrum'] }, at: [4, 0] },
    { id: 'fundSages', hall: 'funds', name: 'Кабинет учёного', text: 'Добавляет три находки для мудрецов.', price: 7, after: ['hallSages'], opens: { finds: ['inkwell', 'astrolabe', 'writtenStone'] }, at: [4, 1] },
  ]),

  { id: 'restorer', hall: 'workshop', name: 'Стол реставратора', text: 'В лавке можно добавить руине звезду.', price: 5, after: [], opens: { feature: 'restore' }, at: [0, 0] },
  { id: 'projects', hall: 'workshop', name: 'Архив проектов', text: 'В лавке продаются здания чужих традиций.', price: 6, after: ['restorer', 'hallMerchants'], opens: { feature: 'projects' }, at: [1, 0] },
  { id: 'patron', hall: 'workshop', name: 'Портрет мецената', text: 'Забег начинается с пятью лишними монетами.', price: 6, after: ['restorer'], effects: [{ do: 'rule', rule: 'startCoins', n: 5 }], at: [1, 1] },
  { id: 'soothsayer', hall: 'workshop', name: 'Шар предсказателя', text: 'На развилке появляется третье предзнаменование.', price: 8, after: ['patron'], effects: [{ do: 'rule', rule: 'omens', n: 1 }], at: [2, 1] },
  { id: 'magnifier', hall: 'workshop', name: 'Лупа археолога', text: 'Каждый раскоп показывает на одну находку больше.', price: 9, after: ['projects'], effects: [{ do: 'rule', rule: 'findChoice', n: 1 }], at: [2, 0] },
  { id: 'storeroom', hall: 'workshop', name: 'Запасник', text: 'Витрина вмещает ещё одну находку.', price: 12, after: ['magnifier'], effects: [{ do: 'rule', rule: 'slots', n: 1 }], at: [3, 0] },
  { id: 'timeCapsule', hall: 'workshop', name: 'Капсула времени', text: 'Раз за эпоху, перед самой катастрофой, можно дать будущей руине звезду.', price: 7, after: ['restorer'], opens: { feature: 'capsule' }, at: [1, 2] },
  { id: 'porters', hall: 'workshop', name: 'Бригада носильщиков', text: 'Первый перенос здания в поколении не требует труда.', price: 9, after: ['soothsayer'], effects: [{ do: 'rule', rule: 'freeMoves', n: 1 }], at: [3, 1] },
]

/** Билеты: за первый законченный забег, за каждую пройденную эпоху, за первую встречу с легендой места и катастрофой, за новую ступень сложности. */
export const TICKETS = { firstRun: 3, epoch: 1, firstLegend: 1, firstDoom: 1, newStep: 5 }

/** Системы, которые открываются сами: столько забегов нужно закончить, победой или поражением. */
export const OPENS_AFTER_RUNS = { gifts: 1, shop: 1, omens: 2 }
