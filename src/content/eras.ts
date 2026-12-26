import type { EraDef, Material, Occupation, TraditionDef } from '../core/types.ts'

export const ERAS: readonly EraDef[] = [
  { era: 1, name: 'Каменный век' },
  { era: 2, name: 'Древность' },
  { era: 3, name: 'Средневековье', work: 'wall', workName: 'Построить стену', workText: 'Стена закрывает одну сторону холма от набегов. Здания вдоль неё получают +3 к силе.' },
  { era: 4, name: 'Век пара', work: 'station', workName: 'Поставить станцию', workText: 'Все здания со станциями становятся соседями друг другу.' },
  { era: 5, name: 'Век атома', work: 'shaft', workName: 'Пробить шахту', workText: 'Руины под этим участком начинают действовать и на соседей.' },
]

export const OCCUPATIONS: Record<Occupation, { name: string }> = {
  faith: { name: 'вера' },
  craft: { name: 'ремесло' },
  trade: { name: 'торговля' },
  crown: { name: 'власть' },
  lore: { name: 'знание' },
  war: { name: 'война' },
  food: { name: 'пища' },
}

export const MATERIALS: Record<Material, { name: string }> = {
  wood: { name: 'дерево' },
  clay: { name: 'глина' },
  stone: { name: 'камень' },
  metal: { name: 'металл' },
  bone: { name: 'кость' },
  gold: { name: 'золото' },
}

export const TRADITIONS: readonly TraditionDef[] = [
  { id: 'priests', name: 'Жрецы', text: 'Ставят веру над верой и растят один священный столбец.' },
  { id: 'smiths', name: 'Кузнецы', text: 'Строят рано: их здания растут каждое поколение и передают рост соседям.' },
  { id: 'merchants', name: 'Купцы', text: 'Копят монеты и собирают вокруг себя разные занятия.', from: 'hallMerchants' },
  { id: 'undertakers', name: 'Гробовщики', text: 'Погребают свои здания и строят на свежих руинах, не дожидаясь катастрофы.', from: 'hallUndertakers' },
]
