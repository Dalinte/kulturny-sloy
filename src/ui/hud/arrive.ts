import type { GameState } from '../../core/types.ts'
import type { View } from '../view.ts'

// Учебный забег открывает стол по одному предмету: каждый выезжает вместе со своим уроком и остаётся.
// В обычном забеге и без подсказок всё стоит на месте сразу.

/** Что приходит по очереди. Первые шесть это предметы стола, остальные это части предметов. */
export type Piece = 'tools' | 'doom' | 'belt' | 'case' | 'core' | 'legends' | 'dig' | 'fortify' | 'work' | 'star' | 'signs'
export interface Lessons {
  /** Урок пройден или сейчас на экране. */
  taught(id: string): boolean
  passed(id: string): boolean
}

/** Когда предмет впервые нужен. Запасное условие про эпоху работает, если урок почему-то не пришёл. */
export const ARRIVES: Record<Piece, (s: GameState, v: View, l: Lessons) => boolean> = {
  // Отменять и ускорять пока нечего, пока не сыграно первое поколение.
  tools: (_, v) => v.epoch > 1 || v.generation > 1,
  // У каждого предмета есть срок: урок может опоздать, предмет нет.
  doom: (_, v, l) => v.epoch > 1 || v.generation > 2 || l.taught('goal'),
  belt: (_, v, l) => v.epoch > 1 || v.generation > 3 || l.taught('labor'),
  case: (s, v) => v.finds.length > 0 || (s.seenFinds.length > 0 && !s.choice),
  // В первой эпохе под землёй пусто.
  core: (_, v) => v.epoch > 1,
  legends: (s) => s.stats.legends.length > 0 || Object.values(s.legends).some((x) => x.length > 0),
  dig: (_, v, l) => v.epoch > 2 || (v.epoch === 2 && v.generation > 2) || l.taught('dig'),
  // Укреплять можно в последние два поколения: карман ждёт там с первой катастрофы, которую встречают руины.
  fortify: (_, v, l) => l.taught('fortify') || (v.epoch > 1 && v.generations - v.generation <= 1),
  work: (_, v) => v.epoch > 2,
  star: (_, v, l) => v.epoch > 1 || v.generation > 4 || l.taught('star'),
  // Что катастрофа сделает со звёздами: только после урока о звезде.
  signs: (_, v, l) => v.epoch > 1 || l.passed('star'),
}
export const PIECES = Object.keys(ARRIVES) as Piece[]
/** Предметы, которые выезжают из-за края стола. */
export const ON_DESK: Partial<Record<Piece, string>> = { tools: '.corner', doom: '.doom-stack', belt: '.belt', case: '.case', core: '.core', legends: '.core-legends' }
